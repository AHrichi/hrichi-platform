import { FLUENT_CHAPTERS } from './materials.data';
import {
  type Card,
  GRADES,
  type Grade,
  isDue,
  MAX_INTERVAL,
  chapterCard,
  dueCards,
  intervalFor,
  newCard,
  nextDue,
  nextIntervals,
  normalizeCard,
  rateCard,
  retrievability,
  reviewStats,
  revisitCard,
} from './review';
import { applyParts, changedParts, studyParts } from './sync';
import { blankState, normalizeLog, normalizeState } from './state';

const DAY = '2026-12-10';

function card(id: string, skill = 1, q = `Question ${id}`): Card {
  return newCard({ id, skill, q, a: 'An answer' }, DAY, 1) as Card;
}

describe('the FSRS schedule', () => {
  it('aims at 90% recall: the interval equals the stability', () => {
    expect(retrievability(10, 10)).toBeCloseTo(0.9, 6);
    expect(intervalFor(10)).toBeCloseTo(10, 6);
    expect(retrievability(0, 10)).toBe(1);
    expect(retrievability(30, 10)).toBeLessThan(0.9);
    expect(retrievability(3, 0)).toBe(0);
  });

  it("schedules a new card from FSRS-5's first stabilities", () => {
    const c = card('a');
    expect(c.due).toBe('2026-12-11');
    expect(nextIntervals(c, '2026-12-11')).toEqual({ 1: 1, 2: 2, 3: 3, 4: 16 });
    const good = rateCard(c, 3, '2026-12-11');
    expect(good).toMatchObject({ n: 1, l: 0, last: '2026-12-11' });
    expect(good.due).toBe('2026-12-14');
    expect(good.st).toBeCloseTo(3.173, 3);
    expect(good.df).toBeGreaterThan(1);
    expect(good.df).toBeLessThan(10);
  });

  it('spaces the reviews further each time a card is remembered', () => {
    let c = card('a');
    let day = c.due;
    const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      const before = Date.parse(day);
      c = rateCard(c, 3, day);
      gaps.push((Date.parse(c.due) - before) / 86_400_000);
      day = c.due;
    }
    expect(gaps[0]).toBe(3);
    for (let i = 1; i < gaps.length; i++)
      expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });

  it('keeps Again < Hard < Good < Easy, and Again brings it back tomorrow', () => {
    const reviewed = rateCard(
      rateCard(card('a'), 3, '2026-12-11'),
      3,
      '2026-12-14',
    );
    const next = nextIntervals(reviewed, reviewed.due);
    expect(next[1]).toBe(1);
    expect(next[2]).toBeGreaterThan(next[1]);
    expect(next[3]).toBeGreaterThan(next[2]);
    expect(next[4]).toBeGreaterThan(next[3]);
    const forgot = rateCard(reviewed, 1, reviewed.due);
    expect(forgot.l).toBe(1);
    expect(forgot.st).toBeLessThan(reviewed.st);
    expect(forgot.df).toBeGreaterThan(reviewed.df);
  });

  it('never schedules past a year', () => {
    let c = card('a');
    for (let i = 0; i < 12; i++) c = rateCard(c, 4, c.due);
    const gap = (Date.parse(c.due) - Date.parse(c.last)) / 86_400_000;
    expect(gap).toBeLessThanOrEqual(365);
  });

  it('counts "I know it" answers that turned out wrong', () => {
    let c = rateCard(card('a'), 3, '2026-12-11', true);
    c = rateCard(c, 1, c.due, true);
    c = rateCard(c, 3, c.due, false);
    expect(c).toMatchObject({ ok: 2, bad: 1, n: 3, l: 1 });
  });
});

describe('the review queue', () => {
  it('interleaves skills, the longest overdue first', () => {
    const cards = [
      { ...card('a1', 1), due: '2026-12-08' },
      { ...card('a2', 1), due: '2026-12-09' },
      { ...card('a3', 1), due: '2026-12-10' },
      { ...card('b1', 2), due: '2026-12-09' },
      { ...card('c1', 3), due: '2026-12-10' },
      { ...card('later', 3), due: '2026-12-12' },
    ];
    expect(dueCards(cards, DAY).map((c) => c.id)).toEqual([
      'a1',
      'b1',
      'c1',
      'a2',
      'a3',
    ]);
    expect(nextDue(cards, DAY)).toEqual({ day: '2026-12-12', count: 1 });
    expect(nextDue([], DAY)).toBeNull();
  });

  it('adds up what was remembered and how well the learner judged it', () => {
    let c = rateCard(card('a'), 3, '2026-12-11', true);
    c = rateCard(c, 1, c.due, true);
    const stats = reviewStats([c, card('b')], '2026-12-11');
    expect(stats).toMatchObject({
      cards: 2,
      due: 1,
      reviews: 2,
      remembered: 0.5,
      sure: 2,
      rightWhenSure: 0.5,
    });
    expect(reviewStats([], DAY)).toMatchObject({
      remembered: null,
      rightWhenSure: null,
    });
  });
});

describe('cards', () => {
  it('needs a question and a skill of the plan', () => {
    expect(newCard({ id: 'x', skill: 1, q: '  ', a: 'a' }, DAY)).toBeNull();
    expect(newCard({ id: 'x', skill: 99, q: 'q', a: 'a' }, DAY)).toBeNull();
    const c = newCard(
      { id: 'x', skill: 1, q: ` ${'q'.repeat(400)} `, a: 'a', m: 'bad id!' },
      DAY,
    ) as Card;
    expect(c.q).toHaveLength(300);
    expect(c.m).toBe('');
    expect(c.st).toBe(0);
  });

  it('leaves a revisit card when a skill is done, one per skill', () => {
    const c = revisitCard(blankState(), 1, DAY);
    expect(c.id).toBe('rv1');
    expect(c.s).toBe(1);
    expect(c.q).toContain('Python for backend');
    expect(c.a).toContain('Write a typed function and its tests');
    expect(c.due).toBe('2026-12-11');
  });

  it('leaves a card for a Fluent Python chapter read', () => {
    const chapter = FLUENT_CHAPTERS.find((ch) => ch.skill > 0);
    if (!chapter) throw new Error('no chapter');
    const c = chapterCard(chapter, DAY) as Card;
    expect(c.id).toBe(`fp${chapter.n}`);
    expect(c.m).toBe('fluent');
    expect(c.q).toContain(chapter.title);
  });

  it("drops what doesn't fit and keeps the counts consistent", () => {
    expect(normalizeCard(null)).toBeNull();
    expect(normalizeCard({ id: 'x', s: 1, q: 'q', due: 'soon' })).toBeNull();
    expect(normalizeCard({ id: 'x', s: 0, q: 'q', due: DAY })).toBeNull();
    const c = normalizeCard({
      id: 'x',
      s: 1,
      q: 'q',
      due: DAY,
      st: 4,
      df: 42,
      n: 2,
      l: 9,
      ok: 1,
      bad: 5,
      m: '<x>',
      last: 'yesterday',
    });
    expect(c).toMatchObject({
      df: 10,
      n: 2,
      l: 2,
      ok: 1,
      bad: 1,
      m: '',
      last: '',
    });
  });
});

describe('cards and recall in the tracker', () => {
  it('restores old backups with no cards, and drops bad ones', () => {
    expect(normalizeState({ logs: [] }).cards).toEqual([]);
    const state = normalizeState({
      cards: [card('a'), { id: 'b' }, card('a')],
    });
    expect(state.cards.map((c) => c.id)).toEqual(['a']);
  });

  it('keeps a recall only when one was written', () => {
    const base = { id: 'l', d: DAY, s: 1, h: 1, n: '', at: 1 };
    expect(normalizeLog(base)).not.toHaveProperty('r');
    expect(normalizeLog({ ...base, r: '   ' })).not.toHaveProperty('r');
    expect(normalizeLog({ ...base, r: ' Tuples are records ' })?.r).toBe(
      'Tuples are records',
    );
    expect(normalizeLog({ ...base, r: 'x'.repeat(2000) })?.r).toHaveLength(
      1000,
    );
  });

  it('syncs a card, its review and its deletion', () => {
    const before = blankState();
    const after = structuredClone(before);
    after.cards.push(card('a'));
    expect(
      changedParts(before, after).map((c) => `${c.kind}:${c.key}`),
    ).toEqual(['card:a']);
    const other = applyParts(blankState(), studyParts(after));
    expect(other.cards).toEqual(after.cards);

    const reviewed = structuredClone(after);
    reviewed.cards[0] = rateCard(reviewed.cards[0], 3, '2026-12-11');
    const [change] = changedParts(after, reviewed);
    const synced = applyParts(other, [change]);
    expect(synced.cards[0].n).toBe(1);

    const gone = applyParts(synced, [
      { kind: 'card', key: 'a', deleted: true },
    ]);
    expect(gone.cards).toEqual([]);
    const bad = applyParts(synced, [
      { kind: 'card', key: 'a', data: { s: 99, q: 'q', due: DAY } },
    ]);
    expect(bad.cards).toEqual([]);
  });
});

const gapDays = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000;

describe('the schedule on the calendar', () => {
  it('counts whole calendar days over month ends, leap days and the new year', () => {
    expect(
      newCard({ id: 'a', skill: 1, q: 'q', a: '' }, '2026-12-31')?.due,
    ).toBe('2027-01-01');
    expect(
      newCard({ id: 'a', skill: 1, q: 'q', a: '' }, '2028-02-28')?.due,
    ).toBe('2028-02-29');
    expect(
      newCard({ id: 'a', skill: 1, q: 'q', a: '' }, '2027-02-28')?.due,
    ).toBe('2027-03-01');
    const c = newCard(
      { id: 'a', skill: 1, q: 'q', a: '' },
      '2028-02-27',
    ) as Card;
    const good = rateCard(c, 3, '2028-02-28');
    expect(good.due).toBe('2028-03-02'); // 3 days, through 29 February
    const late = rateCard(good, 3, '2028-03-31');
    expect(gapDays(late.last, late.due)).toBe(
      nextIntervals(good, '2028-03-31')[3],
    );
  });

  it('is due on its day and not before', () => {
    const c = { ...card('a'), due: '2027-03-01' };
    expect(isDue(c, '2027-02-28')).toBe(false);
    expect(isDue(c, '2027-03-01')).toBe(true);
    expect(isDue(c, '2027-03-02')).toBe(true);
    expect(dueCards([c], '2027-02-28')).toEqual([]);
    expect(reviewStats([c], '2027-03-01').due).toBe(1);
  });

  it('brings Again back tomorrow, whatever the stability', () => {
    let c = card('a');
    for (let i = 0; i < 5; i++) c = rateCard(c, 4, c.due);
    const forgot = rateCard(c, 1, c.due);
    expect(gapDays(forgot.last, forgot.due)).toBe(1);
    expect(forgot.st).toBeLessThan(c.st);
  });

  it('remembers a card recalled late better than one recalled on time', () => {
    const reviewed = rateCard(card('a'), 3, '2026-12-11'); // due 14 Dec
    const onTime = rateCard(reviewed, 3, reviewed.due);
    const late = rateCard(reviewed, 3, '2026-12-24');
    expect(late.st).toBeGreaterThan(onTime.st);
  });

  it('changes stability only a little when reviewed again the same day', () => {
    const reviewed = rateCard(card('a'), 3, '2026-12-11');
    const again = rateCard(reviewed, 3, '2026-12-11');
    expect(again.st).toBeGreaterThan(reviewed.st);
    expect(again.st).toBeLessThan(reviewed.st * 2);
    expect(rateCard(reviewed, 1, '2026-12-11').st).toBeLessThan(reviewed.st);
    expect(again.n).toBe(2);
  });

  it('keeps Again < Hard < Good < Easy within a year, even at the cap', () => {
    const strong: Card = {
      ...card('a'),
      st: 5000,
      df: 1,
      n: 20,
      last: '2027-01-01',
      due: '2027-06-01',
    };
    const next = nextIntervals(strong, '2027-06-01');
    for (const g of GRADES) expect(next[g]).toBeLessThanOrEqual(MAX_INTERVAL);
    expect(next[1]).toBe(1);
    expect(next[2]).toBeLessThan(next[3]);
    expect(next[3]).toBeLessThan(next[4]);
    expect(next[4]).toBe(MAX_INTERVAL);
    const good = rateCard(strong, 3, '2027-06-01');
    expect(gapDays(good.last, good.due)).toBeLessThanOrEqual(MAX_INTERVAL);
  });

  it('keeps stability and difficulty in range after many answers', () => {
    let c = card('a');
    const grades: Grade[] = [1, 1, 2, 4, 1, 3, 4, 4, 1, 2, 3, 1];
    for (const g of grades) {
      c = rateCard(c, g, c.due);
      expect(c.st).toBeGreaterThanOrEqual(0.1);
      expect(c.df).toBeGreaterThanOrEqual(1);
      expect(c.df).toBeLessThanOrEqual(10);
    }
    expect(c).toMatchObject({ n: grades.length, l: 5 });
  });

  it('orders ties by skill, then by when the card was made', () => {
    const cards = [
      { ...card('b2', 2), due: DAY, at: 2 },
      { ...card('a', 1), due: DAY, at: 5 },
      { ...card('b1', 2), due: DAY, at: 1 },
    ];
    expect(dueCards(cards, DAY).map((c) => c.id)).toEqual(['a', 'b1', 'b2']);
    expect(
      nextDue(
        [
          { ...card('x'), due: '2027-01-02' },
          { ...card('y'), due: '2027-01-02' },
        ],
        DAY,
      ),
    ).toEqual({ day: '2027-01-02', count: 2 });
  });
});

describe('normalizing cards', () => {
  it('refuses arrays, bad ids and blank questions', () => {
    expect(normalizeCard([])).toBeNull();
    expect(normalizeCard({ id: '', s: 1, q: 'q', due: DAY })).toBeNull();
    expect(
      normalizeCard({ id: 'x'.repeat(65), s: 1, q: 'q', due: DAY }),
    ).toBeNull();
    expect(normalizeCard({ id: 'x', s: 1, q: '   ', due: DAY })).toBeNull();
    expect(
      normalizeCard({ id: 'x', s: 1, q: 'q', due: '2027-02-29' }),
    ).toBeNull();
  });

  it('gives a never-reviewed card no difficulty, and a reviewed one a default', () => {
    expect(normalizeCard({ id: 'x', s: 1, q: 'q', due: DAY, df: 7 })?.df).toBe(
      0,
    );
    expect(normalizeCard({ id: 'x', s: 1, q: 'q', due: DAY, st: 3 })?.df).toBe(
      5,
    );
    expect(
      normalizeCard({ id: 'x', s: 1, q: 'q', due: DAY, st: Number.NaN })?.st,
    ).toBe(0);
  });

  it('survives a round trip unchanged', () => {
    const c = rateCard(
      rateCard(card('a'), 3, '2026-12-11', true),
      2,
      '2026-12-14',
    );
    expect(normalizeCard(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });
});
