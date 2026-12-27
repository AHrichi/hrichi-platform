import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ClaimedNotice } from '../functions/notices/deliver';
import { noticeText } from '../functions/notices/messages';
import {
  FORMER,
  openParkDb,
  OPERATOR,
  OWNER,
  type ParkDb,
  type Session,
  SUPERVISOR,
} from './park-db';

/** One nudge to the whole team (ADR-0068). */
let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

/** Every role has pages in the app, so the whole team can be reached. */
async function openToAll(s: Session): Promise<void> {
  await s.asAdmin();
  await s.rows(
    `insert into public.role_permission
     values ('operator', 'build.record'), ('supervisor', 'build.record')
     on conflict do nothing`,
  );
}
const nudgeTeam = (
  s: Session,
  kind: string | null,
  words: string | null = null,
) =>
  s.value<{ round: string; told: number }>('select public.nudge_team($1, $2)', [
    kind,
    words,
  ]);
const refused = (
  s: Session,
  kind: string | null,
  words: string | null = null,
) => s.error('select public.nudge_team($1, $2)', [kind, words]);
const nudges = (s: Session) =>
  s.rows<{
    id: string;
    kind: string;
    words: string | null;
    target: string;
    answer: string | null;
    round: string | null;
  }>('select * from public.my_nudges()');
const turnOn = (s: Session, phone: string) =>
  s.value('select public.save_push_device($1, $2, $3, $4, $5, $6)', [
    `https://fcm.googleapis.com/fcm/send/${phone}`,
    'B'.repeat(87),
    'a'.repeat(22),
    ['nudges'],
    'fr',
    'Chrome, Android',
  ]);
async function later(s: Session, by: string): Promise<void> {
  await s.asAdmin();
  await s.rows(`update private.nudge set at = at - interval '${by}'`);
}

describe('nudging the whole team', () => {
  it('reaches everyone else who can open the app, once each', () =>
    park.scenario(async (s) => {
      await openToAll(s);
      await s.as(OWNER);
      const { round, told } = await nudgeTeam(s, 'come');
      expect(told).toBe(2);
      const sent = await nudges(s);
      // Not to oneself, nor to someone who left.
      expect(sent.map((n) => n.target).sort()).toEqual([SUPERVISOR, OPERATOR]);
      expect(sent.every((n) => n.round === round && n.kind === 'come')).toBe(
        true,
      );
      await s.as(OPERATOR);
      const mine = await nudges(s);
      expect(mine).toMatchObject([{ target: OPERATOR, round }]);
      // Each answers for themself; who sent it sees who did.
      expect(
        await s.value('select public.answer_nudge($1, $2)', [
          mine[0].id,
          'coming',
        ]),
      ).toBe(true);
      await s.as(OWNER);
      expect(
        new Map((await nudges(s)).map((n) => [n.target, n.answer])),
      ).toEqual(
        new Map([
          [OPERATOR, 'coming'],
          [SUPERVISOR, null],
        ]),
      );
    }));

  it('leaves out who can’t open the app, and says when that is everyone', () =>
    park.scenario(async (s) => {
      // Neither role has pages in it to start with.
      await s.as(OWNER);
      expect(await refused(s, 'come')).toContain('no-such-teammate');
      await s.asAdmin();
      await s.rows(
        `insert into public.role_permission values ('operator', 'build.manage')`,
      );
      await s.as(OWNER);
      expect((await nudgeTeam(s, 'come')).told).toBe(1);
      expect((await nudges(s)).map((n) => n.target)).toEqual([OPERATOR]);
    }));

  it('rings each phone that hears nudges, with one delivery asked for', () =>
    park.scenario(async (s) => {
      await openToAll(s);
      await s.asService();
      await s.value(
        `select public.push_keys('https://x.supabase.co/functions/v1/notices', 'pub', 'priv')`,
      );
      for (const [who, phone] of [
        [OPERATOR, 'operator'],
        [SUPERVISOR, 'supervisor'],
        [OWNER, 'owner'],
      ] as const) {
        await s.as(who);
        await turnOn(s, phone);
      }
      const words = await s.value<string>(
        'select public.add_nudge_words($1, true)',
        ['🚨 Emergency meeting'],
      );
      await nudgeTeam(s, null, words);
      await s.asAdmin();
      expect(await s.value('select count(*)::int from net.sent')).toBe(1);
      const token = await s.value<string>(
        'select token from private.push_setup',
      );
      await s.asService();
      const notices = await s.value<ClaimedNotice[]>(
        'select public.claim_notices($1)',
        [token],
      );
      expect(
        notices.map((n) => n.devices.map((d) => d.endpoint.split('/').at(-1))),
      ).toEqual(expect.arrayContaining([['operator'], ['supervisor']]));
      expect(notices).toHaveLength(2);
      expect(notices[0].facts).toMatchObject({
        kind: 'own',
        words: '🚨 Emergency meeting',
        from: 'Owner',
        who: OWNER,
        everyone: true,
      });
    }));

  it('is kept when the notifications can’t be sent', () =>
    park.scenario(async (s) => {
      await openToAll(s);
      await s.asService();
      await s.value(
        `select public.push_keys('https://x.supabase.co/functions/v1/notices', 'pub', 'priv')`,
      );
      await s.as(OPERATOR);
      await turnOn(s, 'operator');
      await s.asAdmin();
      await s.rows('drop schema net cascade');
      await s.as(OWNER);
      expect((await nudgeTeam(s, 'come')).told).toBe(2);
      expect(await nudges(s)).toHaveLength(2);
    }));

  it('goes at once to someone just nudged, then once a minute', () =>
    park.scenario(async (s) => {
      await openToAll(s);
      await s.as(OWNER);
      await s.value('select public.nudge_teammate($1, $2)', [OPERATOR, 'call']);
      expect((await nudgeTeam(s, 'come')).told).toBe(2);
      expect(await refused(s, 'hello')).toContain('too-soon');
      // Someone else may: they have a minute of their own.
      await s.as(OPERATOR);
      expect((await nudgeTeam(s, 'ok')).told).toBe(2);
      await later(s, '61 seconds');
      await s.as(OWNER);
      expect((await nudgeTeam(s, 'hello')).told).toBe(2);
    }));

  it('counts as one of the forty an hour, both ways', () =>
    park.scenario(async (s) => {
      await openToAll(s);
      await s.as(OWNER);
      await nudgeTeam(s, 'come');
      await s.asAdmin();
      const more = (n: number) =>
        s.rows(
          `insert into private.nudge (sender, target, kind, at)
           select $1, $2, 'hello', now() - interval '10 minutes'
           from generate_series(1, ${n})`,
          [OWNER, SUPERVISOR],
        );
      await more(38);
      await later(s, '2 minutes');
      // Forty rows and one, but thirty-nine times.
      await s.as(OWNER);
      await s.value('select public.nudge_teammate($1, $2)', [OPERATOR, 'call']);
      expect(await refused(s, 'come')).toContain('too-many');
      expect(
        await s.error('select public.nudge_teammate($1, $2)', [
          SUPERVISOR,
          'call',
        ]),
      ).toContain('too-many');
    }));

  it('says one thing: one of the five, or words this person may use', () =>
    park.scenario(async (s) => {
      await openToAll(s);
      await s.as(OPERATOR);
      const own = await s.value<string>(
        'select public.add_nudge_words($1, false)',
        ['Lunch'],
      );
      await s.as(OWNER);
      expect(await refused(s, null, own)).toContain('no-such-words');
      expect(await refused(s, null)).toContain('bad-nudge');
      expect(await refused(s, 'come', own)).toContain('bad-nudge');
      expect(await refused(s, 'come here now!')).toContain('check constraint');
      expect(await refused(s, 'own')).toContain('nudge_words_check');
      expect(await nudges(s)).toEqual([]);
      await s.as(OPERATOR);
      await nudgeTeam(s, null, own);
      expect((await nudges(s)).map((n) => n.words)).toEqual(['Lunch', 'Lunch']);
    }));

  it('is for the team only', () =>
    park.scenario(async (s) => {
      await openToAll(s);
      await s.as(FORMER);
      expect(await refused(s, 'come')).toContain('not-allowed');
      await s.as(null);
      expect(await refused(s, 'come')).toContain('permission denied');
      await s.as(OWNER);
      expect(
        await s.error(`select private.nudges_this_hour('${OPERATOR}')`),
      ).toContain('permission denied');
    }));
});

it('a day of team nudges doesn’t push out one from a colleague', () =>
  park.scenario(async (s) => {
    await openToAll(s);
    await s.as(OPERATOR);
    await s.value('select public.nudge_teammate($1, $2)', [OWNER, 'call']);
    await s.asAdmin();
    // Forty-nine to the whole team since: ninety-eight rows.
    await s.rows(
      `insert into private.nudge (sender, target, kind, at, round)
       select $1, t.id, 'come', now() + make_interval(secs => r.n), r.round
       from (select n, gen_random_uuid() as round
             from generate_series(1, 49) n) r
       cross join (values ($2::uuid), ($3::uuid)) t (id)`,
      [OWNER, OPERATOR, SUPERVISOR],
    );
    await s.as(OWNER);
    const all = await nudges(s);
    expect(all).toHaveLength(99);
    expect(all.at(-1)).toMatchObject({ kind: 'call', target: OWNER });
  }));

it.each([
  ['fr', 'Sami B. à toute l’équipe', '💬 Lunch'],
  ['en', 'Sami B. to the whole team', '💬 Lunch'],
  ['ar', 'من Sami B. إلى الفريق كلّه', '💬 Lunch'],
] as const)('says on a locked phone who it is for: %s', (lang, title, body) => {
  const facts = { kind: 'own', words: 'Lunch', from: 'Sami B.', who: 'S-1' };
  expect(
    noticeText('nudges', { ...facts, everyone: true }, lang),
  ).toMatchObject({ title, body, url: '/today/teammates?who=S-1' });
});

// Supabase's API roles run with `safeupdate`; PGlite doesn't have it.
it('deletes nothing without a where', () => {
  const sql = readFileSync(
    join(import.meta.dirname, '../migrations/20270104120000_nudge_team.sql'),
    'utf8',
  ).replace(/--.*$/gm, '');
  const writes = sql
    .split(';')
    .map((x) => /\b(?:update \w+\.\w+ |delete from)[\s\S]*/i.exec(x)?.[0])
    .filter((w) => w !== undefined);
  expect(writes).toHaveLength(2);
  for (const w of writes) expect(w, w).toMatch(/\bwhere\b/i);
});
