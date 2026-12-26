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

/** Nudges in one's own words, and the team's (ADR-0067). */
let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

const add = (s: Session, words: string, everyone = false) =>
  s.value<string>('select public.add_nudge_words($1, $2)', [words, everyone]);
const addFails = (s: Session, words: string, everyone = false) =>
  s.error('select public.add_nudge_words($1, $2)', [words, everyone]);
const remove = (s: Session, id: string) =>
  s.value<boolean>('select public.remove_nudge_words($1)', [id]);
const list = (s: Session) =>
  s.rows<{ words: string; everyone: boolean; removable: boolean }>(
    'select words, everyone, removable from public.my_nudge_words()',
  );
const say = (s: Session, target: string, words: string) =>
  s.value<{ id: string; hears: boolean }>(
    'select public.nudge_with_words($1, $2)',
    [target, words],
  );

describe('a list of one’s own', () => {
  it('is seen and used by who wrote it, and nobody else', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      const id = await add(s, '  Come to\n the   park ');
      expect(await list(s)).toEqual([
        { words: 'Come to the park', everyone: false, removable: true },
      ]);
      await s.as(OWNER);
      expect(await list(s)).toEqual([]);
      expect(await remove(s, id)).toBe(false);
      expect(
        await s.error('select public.nudge_with_words($1, $2)', [
          SUPERVISOR,
          id,
        ]),
      ).toContain('no-such-words');
      await s.as(OPERATOR);
      expect(await remove(s, id)).toBe(true);
      expect(await remove(s, id)).toBe(false);
      expect(await list(s)).toEqual([]);
    }));

  it('is shared with the team by who manages the staff, and only by them', () =>
    park.scenario(async (s) => {
      await s.as(SUPERVISOR);
      expect(await addFails(s, 'Emergency meeting', true)).toContain(
        'not-allowed',
      );
      await s.as(OWNER);
      const id = await add(s, '🚨 Emergency meeting', true);
      await s.as(OPERATOR);
      expect(await list(s)).toEqual([
        { words: '🚨 Emergency meeting', everyone: true, removable: false },
      ]);
      expect(await remove(s, id)).toBe(false);
      expect((await say(s, SUPERVISOR, id)).hears).toBe(false);
      await s.as(OWNER);
      expect(await remove(s, id)).toBe(true);
    }));

  it('holds the same words once, and says who they are for now', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      const id = await add(s, 'Lunch is ready');
      expect(await add(s, 'lunch is READY', true)).toBe(id);
      expect(await list(s)).toEqual([
        { words: 'lunch is READY', everyone: true, removable: true },
      ]);
    }));

  it('takes 1 to 80 characters, and twenty a person', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      for (const wrong of ['', ' \n ', 'x'.repeat(81)]) {
        expect(await addFails(s, wrong), wrong).toContain('bad-words');
      }
      for (let i = 0; i < 20; i++) await add(s, `Words ${i}`);
      expect(await addFails(s, 'One more')).toContain('too-many');
      // Words that are there already still change.
      await add(s, 'WORDS 3');
      expect(await list(s)).toHaveLength(20);
    }));

  it('is out of reach of anyone not on the team', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      const id = await add(s, 'For all', true);
      expect(await s.error('select * from private.nudge_words')).toContain(
        'permission denied',
      );
      await s.as(FORMER);
      expect(await list(s)).toEqual([]);
      expect(await addFails(s, 'Hello')).toContain('not-allowed');
      expect(
        await s.error('select public.remove_nudge_words($1)', [id]),
      ).toContain('not-allowed');
      expect(
        await s.error('select public.nudge_with_words($1, $2)', [OWNER, id]),
      ).toContain('not-allowed');
      await s.as(null);
      for (const call of [
        'public.my_nudge_words()',
        `public.add_nudge_words('Hello', false)`,
        `public.remove_nudge_words('${id}')`,
        `public.nudge_with_words('${OWNER}', '${id}')`,
        'public.my_nudges()',
      ]) {
        expect(await s.error(`select ${call}`), call).toContain(
          'permission denied',
        );
      }
      await s.as(OWNER);
      expect(
        await s.error(
          `select private.send_nudge('${OPERATOR}', 'own', 'anything')`,
        ),
      ).toContain('permission denied');
    }));
});

describe('a nudge in one’s own words', () => {
  it('reaches their phone and the app, and keeps what it said', () =>
    park.scenario(async (s) => {
      await s.asService();
      await s.value(
        `select public.push_keys('https://x.supabase.co/functions/v1/notices', 'pub', 'priv')`,
      );
      await s.as(OPERATOR);
      await s.value('select public.save_push_device($1, $2, $3, $4, $5, $6)', [
        'https://fcm.googleapis.com/fcm/send/phone',
        'B'.repeat(87),
        'a'.repeat(22),
        ['nudges'],
        'ar',
        'Chrome, Android',
      ]);
      await s.as(OWNER);
      const words = await add(s, 'Come to the park');
      const made = await say(s, OPERATOR, words);
      expect(made.hears).toBe(true);
      await remove(s, words);

      await s.asAdmin();
      const token = await s.value<string>(
        'select token from private.push_setup',
      );
      await s.asService();
      const [notice] = await s.value<ClaimedNotice[]>(
        'select public.claim_notices($1)',
        [token],
      );
      expect(notice.facts).toEqual({
        kind: 'own',
        words: 'Come to the park',
        from: 'Owner',
        who: OWNER,
        nudge: made.id,
      });
      await s.as(OPERATOR);
      expect(
        await s.rows('select kind, words, answer from public.my_nudges()'),
      ).toEqual([{ kind: 'own', words: 'Come to the park', answer: null }]);
      expect(
        await s.value('select public.answer_nudge($1, $2)', [
          made.id,
          'coming',
        ]),
      ).toBe(true);
    }));

  it('counts with the others: one every 30 seconds to someone', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      const words = await add(s, 'Come to the park');
      await s.value('select public.nudge_teammate($1, $2)', [
        OPERATOR,
        'hello',
      ]);
      expect(
        await s.error('select public.nudge_with_words($1, $2)', [
          OPERATOR,
          words,
        ]),
      ).toContain('too-soon');
    }));

  it('comes from a list: “own” alone says nothing, and is refused', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      expect(
        await s.error('select public.nudge_teammate($1, $2)', [
          OPERATOR,
          'own',
        ]),
      ).toContain('nudge_words_check');
    }));

  it('is read as it was written, on a locked phone', () => {
    const facts = { kind: 'own', from: 'Sami B.', who: 'S-1' };
    const body = (words: string) =>
      noticeText('nudges', { ...facts, words }, 'fr').body;
    expect(body('Venez au parc')).toBe('💬 Venez au parc');
    expect(body('🚨 Réunion d’urgence')).toBe('🚨 Réunion d’urgence');
    expect(body('')).toBe('👋 Coucou !');
    expect(noticeText('nudges', { ...facts, words: 'x' }, 'en').title).toBe(
      'Sami B. nudged you',
    );
  });
});

// Supabase's API roles run with `safeupdate`; PGlite doesn't have it.
it('updates and deletes nothing without a where', () => {
  const sql = readFileSync(
    join(import.meta.dirname, '../migrations/20270103120000_own_nudges.sql'),
    'utf8',
  ).replace(/--.*$/gm, '');
  const writes = sql
    .split(';')
    .map((x) => /\b(?:update \w+\.\w+ |delete from)[\s\S]*/i.exec(x)?.[0])
    .filter((w) => w !== undefined);
  expect(writes).toHaveLength(3);
  for (const w of writes) expect(w, w).toMatch(/\bwhere\b/i);
});
