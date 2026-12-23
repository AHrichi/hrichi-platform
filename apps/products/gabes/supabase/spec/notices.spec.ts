import { createDecipheriv, createECDH, hkdfSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type ClaimedNotice, deliver } from '../functions/notices/deliver';
import {
  momentText,
  noticePayload,
  noticeText,
  testText,
} from '../functions/notices/messages';
import {
  encryptPayload,
  fromBase64Url,
  generateVapidKeys,
  type PushResult,
  sendPush,
} from '../functions/notices/web-push';
import {
  FORMER,
  openParkDb,
  OPERATOR,
  OWNER,
  type ParkDb,
  PROOF,
  type Session,
  SUPERVISOR,
} from './park-db';

/** Notices on the team's phones (ADR-0049), from the form to the message. */
const KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
const PHONE = 'https://fcm.googleapis.com/fcm/send/phone-1';
const LAPTOP = 'https://updates.push.services.mozilla.com/wpush/v2/laptop';
const SHOW = 'f8000000-0000-4000-8000-000000000001';

let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

const turnOn = (
  s: Session,
  endpoint: string,
  topics = ['requests', 'cinema', 'open-day'],
  lang = 'fr',
) =>
  s.value<string>('select public.save_push_device($1, $2, $3, $4, $5, $6)', [
    endpoint,
    KEYS.p256dh,
    KEYS.auth,
    topics,
    lang,
    'Chrome, Android',
  ]);

/** What the function does on first use, so the database can nudge it. */
async function setUp(s: Session): Promise<void> {
  await s.asService();
  await s.value(
    `select public.push_keys('https://x.supabase.co/functions/v1/notices', 'pub', 'priv')`,
  );
}

const ask = (s: Session, day = '(current_date + 3)') =>
  s.value<string>(
    `select public.request_reservation(jsonb_build_object(
       'kind', 'family', 'day', ${day}, 'slot', 'evening', 'people', 6,
       'name', 'Amira', 'phone', '+21620123456', 'lang', 'fr'), ${PROOF})`,
  );

const token = (s: Session) =>
  s.value<string>('select token from private.push_setup');

describe('who can turn notices on', () => {
  it('takes a device from people who answer bookings, and nobody else', () =>
    park.scenario(async (s) => {
      for (const who of [OWNER, SUPERVISOR]) {
        await s.as(who);
        expect(await turnOn(s, `${PHONE}-${who}`)).toMatch(/^[0-9a-f-]{36}$/);
      }
      for (const who of [OPERATOR, FORMER, null]) {
        await s.as(who);
        expect(
          await s.error(
            `select public.save_push_device('${PHONE}', '${KEYS.p256dh}', '${KEYS.auth}', '{requests}', 'fr', '')`,
          ),
        ).toMatch(/not-allowed|permission denied/);
      }
    }));

  it('only takes a browser’s own push service as the address', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      for (const bad of [
        'https://example.test/hook',
        'http://fcm.googleapis.com/x',
        'https://fcm.googleapis.com.example.test/x',
        'https://evil-push.apple.com.test/x',
      ]) {
        expect(
          await s.error(
            `select public.save_push_device('${bad}', '${KEYS.p256dh}', '${KEYS.auth}', '{requests}', 'fr', '')`,
          ),
          bad,
        ).toContain('push_device');
      }
      await turnOn(s, 'https://web.push.apple.com/QABC');
      await turnOn(s, 'https://wns2-par02p.notify.windows.com/w/?token=x');
    }));

  it('shows people their own devices, without the sending keys', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      await turnOn(s, PHONE);
      await s.as(SUPERVISOR);
      await turnOn(s, LAPTOP);
      const mine = await s.rows<{ endpoint: string }>(
        'select endpoint, topics, label from public.push_device',
      );
      expect(mine.map((d) => d.endpoint)).toEqual([LAPTOP]);
      expect(await s.error('select auth from public.push_device')).toContain(
        'permission denied',
      );
      // Turning it off, and never someone else's.
      expect(
        await s.count(`delete from public.push_device where endpoint = $1`, [
          PHONE,
        ]),
      ).toBe(0);
      expect(
        await s.count(`delete from public.push_device where endpoint = $1`, [
          LAPTOP,
        ]),
      ).toBe(1);
    }));

  it('a shared phone follows the person who turned it on last', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      await turnOn(s, PHONE);
      await s.as(SUPERVISOR);
      await turnOn(s, PHONE, ['cinema'], 'ar');
      await s.asAdmin();
      expect(
        await s.rows('select user_id, topics, lang from public.push_device'),
      ).toEqual([{ user_id: SUPERVISOR, topics: ['cinema'], lang: 'ar' }]);
    }));

  it('keeps ten devices a person, the newest', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      for (let i = 0; i < 12; i++) await turnOn(s, `${PHONE}-${i}`);
      expect(
        await s.value('select count(*)::int from public.push_device'),
      ).toBe(10);
    }));
});

describe('a visitor asks or books', () => {
  it('nudges the function once stored, and hands it the facts', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OWNER);
      await turnOn(s, PHONE);
      await s.as(null);
      await ask(s);
      await s.asAdmin();
      const sent = await s.rows<{ url: string; headers: object; body: object }>(
        'select url, headers, body from net.sent',
      );
      const secret = await token(s);
      expect(sent).toEqual([
        {
          url: 'https://x.supabase.co/functions/v1/notices',
          headers: {
            'Content-Type': 'application/json',
            'x-notice-token': secret,
          },
          body: {},
        },
      ]);
      await s.asService();
      const [notice, ...more] = await s.value<ClaimedNotice[]>(
        'select public.claim_notices($1)',
        [secret],
      );
      expect(more).toEqual([]);
      expect(notice).toMatchObject({
        topic: 'requests',
        facts: { kind: 'family', slot: 'evening', people: 6 },
        devices: [{ endpoint: PHONE, lang: 'fr' }],
      });
      // Nothing personal leaves with it.
      expect(JSON.stringify(notice)).not.toMatch(/Amira|20123456/);
      // Claimed: a second nudge doesn't send it twice.
      expect(
        await s.value('select public.claim_notices($1)', [secret]),
      ).toEqual([]);
      await s.rows('select public.finish_notices($1, $2, $3)', [
        [notice.id],
        [notice.devices[0].id],
        [],
      ]);
      await s.asAdmin();
      expect(
        await s.value('select count(*)::int from private.push_notice'),
      ).toBe(0);
      expect(
        await s.value('select sent_at is not null from public.push_device'),
      ).toBe(true);
    }));

  it('tells about movie seats booked online, not chair tickets printed here', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OWNER);
      await turnOn(s, PHONE);
      await s.asAdmin();
      await s.rows(`
        insert into public.screening
          (id, title, starts_at, capacity, licence_ref, published)
        values ('${SHOW}', 'Sa7bak Rajel', now() + interval '5 days', 40,
          'LIC-1', true)`);
      await s.rows(`
        insert into public.cinema_booking
          (code, screening_id, seats, people, name, phone, lang, source)
        values
          ('ABCDEFGH', '${SHOW}', '{deck:A1,deck:A2}', 2, 'Amira', '+21620123456', 'fr', 'online'),
          ('ABCDEFGJ', '${SHOW}', '{deck:B1}', 1, 'Guichet', null, 'fr', 'printed')`);
      const notices = await s.rows<{ topic: string; facts: object }>(
        'select topic, facts from private.push_notice',
      );
      expect(notices).toHaveLength(1);
      expect(notices[0]).toMatchObject({
        topic: 'cinema',
        facts: { title: 'Sa7bak Rajel', people: 2, seats: 2 },
      });
    }));

  it('sends only to devices that want it, whose person may still see it', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OWNER);
      await turnOn(s, PHONE, ['cinema']);
      await s.as(SUPERVISOR);
      await turnOn(s, LAPTOP);
      await s.as(null);
      await ask(s);
      await s.asAdmin();
      const secret = await token(s);
      // The supervisor is let go between the booking and the sending.
      await s.rows(
        `update public.staff set active = false where user_id = '${SUPERVISOR}'`,
      );
      await s.asService();
      const [notice] = await s.value<ClaimedNotice[]>(
        'select public.claim_notices($1)',
        [secret],
      );
      expect(notice.devices).toEqual([]);
    }));

  it('writes nothing down while no device listens', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(null);
      expect(await ask(s)).toMatch(/^[A-Z2-9]{8}$/);
      await s.asAdmin();
      expect(
        await s.value('select count(*)::int from private.push_notice'),
      ).toBe(0);
      expect(await s.value('select count(*)::int from net.sent')).toBe(0);
    }));

  it('stores the booking even when the nudge fails', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(OWNER);
      await turnOn(s, PHONE);
      await s.asAdmin();
      await s.rows('drop schema net cascade');
      await s.as(null);
      const ref = await ask(s);
      await s.asAdmin();
      expect(
        await s.value(
          'select people from public.reservation_request where ref = $1',
          [ref],
        ),
      ).toBe(6);
    }));

  it('drops a notice after 12 hours or three tries', () =>
    park.scenario(async (s) => {
      await s.asAdmin();
      await s.rows(`
        insert into private.push_notice (topic, facts, created_at, claimed_at, tries)
        values ('requests', '{"n": 1}', now() - interval '13 hours', null, 0),
               ('requests', '{"n": 2}', now(), now() - interval '5 minutes', 3),
               ('requests', '{"n": 3}', now(), now() - interval '5 minutes', 1),
               ('requests', '{"n": 4}', now(), now() - interval '5 seconds', 1)`);
      const secret = await token(s);
      await s.asService();
      const claimed = await s.value<ClaimedNotice[]>(
        'select public.claim_notices($1)',
        [secret],
      );
      expect(claimed.map((n) => n.facts['n'])).toEqual([3]);
    }));
});

describe('what only the function may do', () => {
  it('keeps the keys, the queue and the token from everyone else', () =>
    park.scenario(async (s) => {
      for (const who of [OWNER, null]) {
        await s.as(who);
        for (const call of [
          `public.push_keys('https://x', 'a', 'b')`,
          `public.claim_notices('x')`,
          `public.finish_notices('{}', '{}', '{}')`,
        ]) {
          expect(await s.error(`select ${call}`), call).toContain(
            'permission denied',
          );
        }
        expect(await s.error('select token from private.push_setup')).toContain(
          'permission denied',
        );
      }
      await s.asService();
      expect(await s.error(`select public.claim_notices('guess')`)).toContain(
        'not-allowed',
      );
    }));

  // Supabase's API roles run with `safeupdate`, which PGlite doesn't have:
  // an update or delete with no WHERE fails there with 21000, and only there.
  it('updates and deletes nothing without a where', () => {
    const sql = readFileSync(
      join(
        import.meta.dirname,
        '../migrations/20261227120000_push_notices.sql',
      ),
      'utf8',
    ).replace(/--.*$/gm, '');
    const writes = sql
      .split(/;|\bas mine\b/)
      .map((s) => /\b(?:update \w+\.\w+|delete from)\b[\s\S]*/i.exec(s)?.[0])
      .filter((w) => w !== undefined);
    expect(writes.length).toBeGreaterThan(4);
    for (const w of writes) expect(w, w).toMatch(/\bwhere\b/i);
  });

  it('gives two first callers the same keys', () =>
    park.scenario(async (s) => {
      await s.asService();
      const first = await s.value(
        `select public.push_keys('https://x/a', 'pub1', 'priv1')`,
      );
      const second = await s.value(
        `select public.push_keys('https://x/a', 'pub2', 'priv2')`,
      );
      expect(first).toEqual({ publicKey: 'pub1', privateKey: 'priv1' });
      expect(second).toEqual(first);
    }));
});

describe('the message', () => {
  it('says what, how many and when, in the device’s language', () => {
    const facts = {
      kind: 'school',
      day: '2026-12-26',
      slot: 'morning',
      people: 24,
    };
    expect(noticeText('requests', facts, 'fr')).toEqual({
      title: 'Nouvelle demande de réservation',
      body: 'École ou colonie · 24 personnes · sam. 26 décembre, matin',
      url: '/requests?view=requests',
    });
    expect(noticeText('requests', facts, 'en').body).toBe(
      'School or camp · 24 people · Sat 26 December, morning',
    );
    expect(noticeText('requests', facts, 'ar').body).toMatch(
      /24 شخصًا · .*ديسمبر، صباحًا$/,
    );
    // "Any time" isn't worth a word on a locked screen.
    expect(noticeText('requests', { ...facts, slot: 'any' }, 'en').body).toBe(
      'School or camp · 24 people · Sat 26 December',
    );
  });

  it('gives a movie night in the park’s clock', () => {
    expect(momentText('en', '2026-12-30T19:30:00+00:00')).toMatch(/20:30$/);
    expect(
      noticeText(
        'cinema',
        {
          title: 'Sa7bak Rajel',
          people: 2,
          startsAt: '2026-12-30T19:30:00+00:00',
        },
        'fr',
      ),
    ).toEqual({
      title: 'Nouvelle réservation cinéma',
      body: 'Sa7bak Rajel · 2 personnes · mer. 30 décembre, 20:30',
      url: '/requests?view=bookings',
    });
  });

  it('names a course in the device’s language, and opens its date', () => {
    const facts = {
      title: { fr: 'Démo', en: '', ar: 'تجربة' },
      people: 3,
      day: '2026-12-26',
      session: 'S-1',
    };
    expect(noticeText('courses', facts, 'fr')).toEqual({
      title: 'Nouvelle demande de formation',
      body: 'Démo · 3 personnes · sam. 26 décembre',
      url: '/courses/S-1',
    });
    // No English name: the French one.
    expect(noticeText('courses', facts, 'en').body).toMatch(/^Démo · /);
    expect(noticeText('courses', facts, 'ar').body).toMatch(/^تجربة · /);
    // Asked without a date: the list of who waits for one.
    const { title, people } = facts;
    expect(noticeText('courses', { title, people }, 'fr')).toEqual({
      title: 'Nouvelle demande de formation',
      body: 'Démo · 3 personnes',
      url: '/courses',
    });
  });

  it('counts people the Arabic way', () => {
    const body = (people: number) =>
      noticeText('open-day', { people }, 'ar').body;
    expect([1, 2, 5, 11, 103, 100].map(body)).toEqual([
      'شخص واحد',
      'شخصان',
      '5 أشخاص',
      '11 شخصًا',
      '103 أشخاص',
      '100 شخصًا',
    ]);
  });

  it('is what the app’s service worker shows, and a tap opens the page', () => {
    const { notification: n } = JSON.parse(
      noticePayload(testText('ar'), 'test', 'ar'),
    );
    expect(n).toMatchObject({
      dir: 'rtl',
      tag: 'test',
      data: {
        onActionClick: {
          default: {
            operation: 'navigateLastFocusedOrOpen',
            url: '/notifications',
          },
        },
      },
    });
  });
});

describe('sending', () => {
  const notice = (id: number, ...devices: string[]): ClaimedNotice => ({
    id,
    topic: 'requests',
    facts: { kind: 'family', people: 3, day: '2026-12-26' },
    devices: devices.map((d) => ({
      id: d,
      endpoint: `https://fcm.googleapis.com/${d}`,
      ...KEYS,
      lang: 'fr' as const,
    })),
  });

  it('forgets gone devices, and keeps a notice a busy service refused', async () => {
    const answers: Record<string, PushResult | Error> = {
      ok: { ok: true },
      gone: { ok: false, gone: true, status: 410 },
      busy: { ok: false, gone: false, status: 503 },
      refused: { ok: false, gone: false, status: 403 },
      down: new Error('network'),
    };
    const calls: string[] = [];
    const result = await deliver(
      [
        notice(1, 'ok', 'gone'),
        notice(2, 'gone', 'busy'),
        notice(3, 'refused'),
        notice(4, 'down'),
        notice(5),
      ],
      async (target) => {
        const who = target.endpoint.split('/').pop() as string;
        calls.push(who);
        const answer = answers[who];
        if (answer instanceof Error) throw answer;
        return answer;
      },
    );
    expect(result.done).toEqual([1, 3, 5]);
    expect(result.reached).toEqual(['ok']);
    expect(result.gone).toEqual(['gone']);
    expect(calls).toContain('refused');
  });

  it('encrypts so that only the phone can read it (RFC 8291)', async () => {
    const phone = createECDH('prime256v1');
    phone.generateKeys();
    const auth = Buffer.alloc(16, 7);
    const target = {
      endpoint: PHONE,
      keys: {
        p256dh: phone.getPublicKey().toString('base64url'),
        auth: auth.toString('base64url'),
      },
    };
    const body = Buffer.from(
      await encryptPayload(target, 'مرحبا, 6 personnes'),
    );
    const salt = body.subarray(0, 16);
    const server = body.subarray(21, 21 + 65);
    const sealed = body.subarray(86);
    const ikm = hkdfSync(
      'sha256',
      phone.computeSecret(server),
      auth,
      Buffer.concat([
        Buffer.from('WebPush: info\0'),
        phone.getPublicKey(),
        server,
      ]),
      32,
    );
    const derive = (info: string, length: number) =>
      Buffer.from(
        hkdfSync('sha256', Buffer.from(ikm), salt, Buffer.from(info), length),
      );
    const open = createDecipheriv(
      'aes-128-gcm',
      derive('Content-Encoding: aes128gcm\0', 16),
      derive('Content-Encoding: nonce\0', 12),
    );
    open.setAuthTag(sealed.subarray(-16));
    const plain = Buffer.concat([
      open.update(sealed.subarray(0, -16)),
      open.final(),
    ]);
    expect(plain.at(-1)).toBe(2);
    expect(plain.subarray(0, -1).toString()).toBe('مرحبا, 6 personnes');
  });

  it('signs for the push service and asks for a prompt delivery', async () => {
    const phone = createECDH('prime256v1');
    phone.generateKeys();
    const keys = {
      ...(await generateVapidKeys()),
      subject: 'https://app.example.test',
    };
    let seen: RequestInit | undefined;
    const now = new Date('2026-12-22T12:00:00Z');
    await sendPush(
      {
        endpoint: PHONE,
        keys: {
          p256dh: phone.getPublicKey().toString('base64url'),
          auth: KEYS.auth,
        },
      },
      'x',
      keys,
      { now, urgent: true },
      async (_url, init) => {
        seen = init;
        return new Response(null, { status: 201 });
      },
    );
    const headers = seen?.headers as Record<string, string>;
    expect(headers['urgency']).toBe('high');
    const [, jwt, k] =
      /^vapid t=([^,]+), k=(.+)$/.exec(headers['authorization']) ?? [];
    expect(k).toBe(keys.publicKey);
    const claims = JSON.parse(
      Buffer.from(fromBase64Url(jwt.split('.')[1])).toString(),
    );
    expect(claims).toMatchObject({
      aud: 'https://fcm.googleapis.com',
      sub: 'https://app.example.test',
    });
  });
});
