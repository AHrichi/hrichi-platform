import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ClaimedNotice } from '../functions/notices/deliver';
import { noticePayload, noticeText } from '../functions/notices/messages';
import {
  FORMER,
  openParkDb,
  OPERATOR,
  OWNER,
  type ParkDb,
  type Session,
  SUPERVISOR,
} from './park-db';

/** Nudges between teammates, and places on the map (ADR-0066). */
let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

const KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
const PHONE = 'https://fcm.googleapis.com/fcm/send/phone';
const TOWER = { lat: 33.88, lon: 10.1 };

const turnOn = (s: Session, endpoint: string, topics: string[], lang = 'fr') =>
  s.value<string>('select public.save_push_device($1, $2, $3, $4, $5, $6)', [
    endpoint,
    KEYS.p256dh,
    KEYS.auth,
    topics,
    lang,
    'Chrome, Android',
  ]);

const nudge = (s: Session, target: string, kind = 'come') =>
  s.value<{ id: string; at: string; hears: boolean }>(
    'select public.nudge_teammate($1, $2)',
    [target, kind],
  );

const share = (s: Session, minutes = 60) =>
  s.value<Date | null>('select public.share_my_place($1)', [minutes]);

const here = (s: Session, at = TOWER, accuracy = 8) =>
  s.value<Date | null>('select public.here_is_my_place($1, $2, $3)', [
    at.lat,
    at.lon,
    accuracy,
  ]);

interface Mate {
  id: string;
  full_name: string;
  role_id: string;
  opens: boolean;
  hears: boolean;
  sees: boolean;
  seen_at: Date | null;
  lat: number | null;
  lon: number | null;
  until: Date | null;
}
const team = async (s: Session) =>
  new Map(
    (await s.rows<Mate>('select * from public.teammates()')).map((m) => [
      m.id,
      m,
    ]),
  );

async function claim(s: Session): Promise<ClaimedNotice[]> {
  await s.asAdmin();
  const token = await s.value<string>('select token from private.push_setup');
  await s.asService();
  return s.value<ClaimedNotice[]>('select public.claim_notices($1)', [token]);
}

/** So the database has somewhere to send its own nudge. */
async function setUp(s: Session): Promise<void> {
  await s.asService();
  await s.value(
    `select public.push_keys('https://x.supabase.co/functions/v1/notices', 'pub', 'priv')`,
  );
}

describe('nudging a teammate', () => {
  it('rings the phones of that person only, with who it is from', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OPERATOR);
      await turnOn(s, `${PHONE}-operator`, ['nudges'], 'ar');
      await s.as(SUPERVISOR);
      await turnOn(s, `${PHONE}-supervisor`, ['requests', 'nudges']);
      await s.as(OWNER);
      const made = await nudge(s, OPERATOR);
      expect(made.hears).toBe(true);
      const waiting = await claim(s);
      expect(waiting).toHaveLength(1);
      expect(waiting[0]).toMatchObject({
        topic: 'nudges',
        facts: { kind: 'come', from: 'Owner', who: OWNER, nudge: made.id },
        devices: [{ endpoint: `${PHONE}-operator`, lang: 'ar' }],
      });
      await s.asAdmin();
      expect(await s.value('select count(*)::int from net.sent')).toBe(1);
    }));

  it('is there in the app when their notifications are off, and says so', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OPERATOR);
      expect((await nudge(s, OWNER, 'hello')).hears).toBe(false);
      await s.as(OWNER);
      expect(
        await s.rows(
          'select kind, sender_name, answer from public.my_nudges()',
        ),
      ).toEqual([{ kind: 'hello', sender_name: 'Operator', answer: null }]);
      expect(await claim(s)).toEqual([]);
      // Between two people: a third sees nothing of it.
      await s.as(SUPERVISOR);
      expect(await s.rows('select * from public.my_nudges()')).toEqual([]);
    }));

  it('is kept when the notification can’t be sent', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OPERATOR);
      await turnOn(s, PHONE, ['nudges']);
      await s.asAdmin();
      await s.rows('drop schema net cascade');
      await s.as(OWNER);
      await nudge(s, OPERATOR);
      expect(await s.rows('select * from public.my_nudges()')).toHaveLength(1);
    }));

  it('is answered once, by the person nudged, and the answer goes back', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OWNER);
      await turnOn(s, PHONE, ['nudges'], 'en');
      const { id } = await nudge(s, OPERATOR, 'where');
      const answer = (word: string) =>
        s.value<boolean>('select public.answer_nudge($1, $2)', [id, word]);
      // Not by who sent it, nor by someone else.
      expect(await answer('ok')).toBe(false);
      await s.as(SUPERVISOR);
      expect(await answer('ok')).toBe(false);
      await s.as(OPERATOR);
      expect(
        await s.error('select public.answer_nudge($1, $2)', [id, 'nope']),
      ).toContain('check constraint');
      expect(await answer('coming')).toBe(true);
      expect(await answer('later')).toBe(false);
      const [notice] = await claim(s);
      expect(notice).toMatchObject({
        facts: { answer: 'coming', from: 'Operator', who: OPERATOR },
        devices: [{ endpoint: PHONE }],
      });
      await s.as(OWNER);
      expect(await s.rows('select answer from public.my_nudges()')).toEqual([
        { answer: 'coming' },
      ]);
    }));

  it('stops at one every 30 seconds to someone, and 40 an hour', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      await nudge(s, OPERATOR);
      const again = (target: string) =>
        s.error(`select public.nudge_teammate('${target}', 'call')`);
      expect(await again(OPERATOR)).toContain('too-soon');
      await nudge(s, SUPERVISOR);
      await s.asAdmin();
      await s.rows(
        `insert into private.nudge (sender, target, kind, at)
         select $1, $2, 'hello', now() - interval '10 minutes'
         from generate_series(1, 38)`,
        [OWNER, SUPERVISOR],
      );
      await s.rows(`update private.nudge set at = now() - interval '1 minute'
        where at > now() - interval '1 minute'`);
      await s.as(OWNER);
      expect(await again(OPERATOR)).toContain('too-many');
    }));

  it('is for people on the team, about each other', () =>
    park.scenario(async (s) => {
      const say = (target: string, kind = 'call') =>
        s.error(`select public.nudge_teammate('${target}', '${kind}')`);
      await s.as(OWNER);
      expect(await say(OWNER)).toContain('no-such-teammate');
      expect(await say(FORMER)).toContain('no-such-teammate');
      expect(await say(OPERATOR, 'come here now!')).toContain(
        'check constraint',
      );
      for (const who of [FORMER, null]) {
        await s.as(who);
        expect(await say(OWNER)).toMatch(/not-allowed|permission denied/);
      }
    }));

  it('is dropped after an hour unsent, and forgotten after a week', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OPERATOR);
      await turnOn(s, PHONE, ['nudges']);
      await s.as(OWNER);
      await nudge(s, OPERATOR);
      await s.asAdmin();
      await s.rows(
        `update private.push_notice set created_at = now() - interval '61 minutes'`,
      );
      await s.rows(`update private.nudge set at = now() - interval '8 days'`);
      expect(await claim(s)).toEqual([]);
      await s.as(OWNER);
      await nudge(s, OPERATOR);
      await s.asAdmin();
      expect(await s.value('select count(*)::int from private.nudge')).toBe(1);
    }));
});

describe('who hears nudges', () => {
  it('anyone on the team may turn them on; bookings stay a right', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      await turnOn(s, PHONE, ['nudges']);
      expect(
        await s.error(
          `select public.save_push_device('${PHONE}', '${KEYS.p256dh}', '${KEYS.auth}', '{requests}', 'fr', '')`,
        ),
      ).toContain('not-allowed');
      await s.as(FORMER);
      expect(
        await s.error(
          `select public.save_push_device('${PHONE}', '${KEYS.p256dh}', '${KEYS.auth}', '{nudges}', 'fr', '')`,
        ),
      ).toContain('not-allowed');
    }));

  it('someone let go hears nothing more, even what was waiting', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OPERATOR);
      await turnOn(s, PHONE, ['nudges']);
      await s.as(OWNER);
      await nudge(s, OPERATOR);
      await s.asAdmin();
      await s.rows(
        `update public.staff set active = false where user_id = '${OPERATOR}'`,
      );
      expect((await claim(s)).map((n) => n.devices)).toEqual([[]]);
    }));
});

describe('sharing a place', () => {
  it('starts with the person, shows to who may see it, and is one row', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      // Not shared: a position sent all the same goes nowhere.
      expect(await here(s)).toBeNull();
      const until = await share(s, 60);
      expect(until?.getTime()).toBeGreaterThan(Date.now() + 55 * 60_000);
      expect(await here(s)).not.toBeNull();
      expect(await here(s, { lat: 33.881, lon: 10.1 }, 5)).not.toBeNull();
      expect((await team(s)).get(OPERATOR)?.lat).toBeCloseTo(33.881);
      for (const who of [OWNER, SUPERVISOR]) {
        await s.as(who);
        expect((await team(s)).get(OPERATOR)?.lat).toBeCloseTo(33.881);
      }
      await s.asAdmin();
      expect(
        await s.value('select count(*)::int from private.staff_place'),
      ).toBe(1);
      // Nothing of it in the log of actions.
      expect(
        await s.value(
          `select count(*)::int from public.audit_log where table_name like '%place%'`,
        ),
      ).toBe(0);
    }));

  it('isn’t shown without the right, nor when someone was last on', () =>
    park.scenario(async (s) => {
      for (const who of [OWNER, SUPERVISOR]) {
        await s.as(who);
        await s.rows(`select public.i_am_here('Chrome')`);
        await share(s);
        await here(s);
      }
      await s.as(OPERATOR);
      const seen = await team(s);
      expect([...seen.keys()].sort()).toEqual([OWNER, SUPERVISOR, OPERATOR]);
      for (const who of [OWNER, SUPERVISOR]) {
        expect(seen.get(who)).toMatchObject({
          lat: null,
          lon: null,
          until: null,
          seen_at: null,
          sees: true,
        });
      }
      expect(seen.get(OPERATOR)?.sees).toBe(false);
      // The owner opens the app; an operator's role has no pages in it yet.
      expect(seen.get(OWNER)?.opens).toBe(true);
      expect(seen.get(OPERATOR)?.opens).toBe(false);
      // The owner gives operators the right: now they see.
      await s.as(OWNER);
      await s.rows(
        `insert into public.role_permission values ('operator', 'team.locate')`,
      );
      await s.as(OPERATOR);
      const after = (await team(s)).get(OWNER);
      expect(after?.lat).toBeCloseTo(TOWER.lat);
      expect(after?.seen_at).not.toBeNull();
    }));

  it('is deleted on Stop, and another phone still sending is told', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      await share(s);
      await here(s);
      await s.rows('select public.stop_sharing_my_place()');
      expect(await here(s)).toBeNull();
      expect((await team(s)).get(OPERATOR)?.lat).toBeNull();
      await s.asAdmin();
      expect(
        await s.value('select count(*)::int from private.staff_place'),
      ).toBe(0);
    }));

  it('ends by itself, and any open app then deletes it', () =>
    park.scenario(async (s) => {
      const late = async () => {
        await s.as(OPERATOR);
        await share(s);
        await here(s);
        await s.asAdmin();
        await s.rows(
          `update private.staff_place set until = now() - interval '1 second'`,
        );
      };
      const kept = async () => {
        await s.asAdmin();
        return s.value('select count(*)::int from private.staff_place');
      };
      await late();
      await s.as(OPERATOR);
      expect(await here(s)).toBeNull();
      await s.as(SUPERVISOR);
      await s.rows(`select public.i_am_here('Chrome')`);
      expect(await kept()).toBe(0);
      await late();
      await s.as(OWNER);
      expect((await team(s)).get(OPERATOR)?.lat).toBeNull();
      expect(await kept()).toBe(0);
    }));

  it('goes with whoever leaves the team', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      await share(s);
      await here(s);
      await s.as(OWNER);
      await s.rows(
        `update public.staff set active = false where user_id = '${OPERATOR}'`,
      );
      expect((await team(s)).has(OPERATOR)).toBe(false);
      await s.asAdmin();
      expect(
        await s.value('select count(*)::int from private.staff_place'),
      ).toBe(0);
      await s.as(OPERATOR);
      expect(await s.error('select public.share_my_place(60)')).toContain(
        'not-allowed',
      );
    }));

  it('takes a real place, for 12 hours at most', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      for (const minutes of ['0', '721', 'null']) {
        expect(
          await s.error(`select public.share_my_place(${minutes})`),
        ).toContain('bad-time');
      }
      await share(s);
      for (const bad of ['91, 10, 5', '33, 181, 5', '33, 10, -1']) {
        expect(
          await s.error(`select public.here_is_my_place(${bad})`),
          bad,
        ).toContain('check constraint');
      }
    }));

  it('is out of reach but through these functions', () =>
    park.scenario(async (s) => {
      for (const who of [OWNER, OPERATOR, null]) {
        await s.as(who);
        for (const table of ['staff_place', 'nudge']) {
          expect(
            await s.error(`select * from private.${table}`),
            table,
          ).toContain('permission denied');
        }
      }
      for (const call of [
        'public.teammates()',
        'public.my_nudges()',
        'public.share_my_place(60)',
        'public.stop_sharing_my_place()',
        'public.here_is_my_place(33, 10, 5)',
      ]) {
        expect(await s.error(`select ${call}`), call).toContain(
          'permission denied',
        );
      }
      await s.as(FORMER);
      expect(await s.error('select * from public.teammates()')).toContain(
        'not-allowed',
      );
    }));

  // Supabase's API roles run with `safeupdate`; PGlite doesn't have it.
  it('updates and deletes nothing without a where', () => {
    const sql = readFileSync(
      join(import.meta.dirname, '../migrations/20270102120100_teammates.sql'),
      'utf8',
    ).replace(/--.*$/gm, '');
    const writes = sql
      .split(/;|\bas mine\b/)
      .map((x) => /\b(?:update \w+\.\w+ |delete from)[\s\S]*/i.exec(x)?.[0])
      .filter((w) => w !== undefined);
    expect(writes.length).toBeGreaterThan(6);
    for (const w of writes) expect(w, w).toMatch(/\bwhere\b/i);
  });
});

describe('a nudge on a locked phone', () => {
  const facts = { kind: 'where', from: 'Sami B.', who: 'S-1', nudge: 'N-1' };

  it('says who and what, in the phone’s language, and opens them', () => {
    expect(noticeText('nudges', facts, 'fr')).toEqual({
      title: 'Sami B. vous fait signe',
      body: '📍 Où êtes-vous ? Partagez votre position.',
      url: '/today/teammates?who=S-1',
    });
    expect(noticeText('nudges', facts, 'en').title).toBe('Sami B. nudged you');
    expect(noticeText('nudges', facts, 'ar').title).toBe('تنبيه من Sami B.');
    const words = (['hello', 'call', 'come', 'where', 'ok'] as const).map(
      (kind) => noticeText('nudges', { ...facts, kind }, 'ar').body,
    );
    expect(new Set(words).size).toBe(5);
  });

  it('brings the answer back', () => {
    expect(
      noticeText('nudges', { from: 'Rim', who: 'R-1', answer: 'coming' }, 'fr'),
    ).toEqual({
      title: 'Rim a répondu',
      body: '🏃 J’arrive',
      url: '/today/teammates?who=R-1',
    });
  });

  it('buzzes twice; a booking doesn’t', () => {
    const read = (topic: 'nudges' | 'requests') =>
      JSON.parse(
        noticePayload(noticeText(topic, facts, 'en'), 't', 'en', topic),
      ).notification;
    expect(read('nudges').vibrate).toEqual([200, 100, 200]);
    expect(read('requests').vibrate).toBeUndefined();
  });
});
