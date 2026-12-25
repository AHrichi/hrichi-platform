import type { StudyFlashcard } from '../models/flashcard.model';
import {
  nextDueAt,
  planStudySession,
  rateStudyCard,
  ratingIntervals,
  SESSION_LIMIT,
} from './card-schedule';

const DAY = 86_400_000;
// Local noon, so "today" is the same day in every time zone.
const now = new Date(2026, 11, 25, 12);
const later = (days: number) => new Date(now.getTime() + days * DAY);

const card = (
  id: string,
  sectionId = 's1',
  extra: Partial<StudyFlashcard> = {},
): StudyFlashcard => ({
  id,
  sectionId,
  tier: 'beginner',
  front: `${id}?`,
  back: 'Yes.',
  category: 'Scope',
  sourceCitation: '',
  masteryCount: 0,
  ...extra,
});
const ids = (cards: readonly StudyFlashcard[]) => cards.map(({ id }) => id);

describe('Rating a card', () => {
  it('spaces it further the better it was recalled', () => {
    const { again, hard, good, easy } = ratingIntervals(card('a'), now);
    expect(again).toBe(0);
    expect(hard).toBeGreaterThanOrEqual(1);
    expect(good).toBeGreaterThanOrEqual(hard);
    expect(easy).toBeGreaterThan(good);
  });

  it('comes back when the buttons said it would', () => {
    for (const rating of ['hard', 'good', 'easy'] as const) {
      const days = ratingIntervals(card('a'), now)[rating];
      const { schedule } = rateStudyCard(card('a'), rating, now);
      expect(Date.parse(schedule?.dueAt ?? '')).toBe(later(days).getTime());
    }
  });

  it('counts "Good": the gap grows and it ends up mastered', () => {
    let current = card('a');
    let at = now;
    const gaps: number[] = [];
    for (let i = 0; i < 5; i++) {
      current = rateStudyCard(current, 'good', at);
      const due = new Date(current.schedule?.dueAt ?? '');
      gaps.push((due.getTime() - at.getTime()) / DAY);
      at = due;
    }
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    expect(new Set(gaps).size).toBe(gaps.length);
    expect(current.masteryCount).toBeGreaterThanOrEqual(3);
  });

  it('keeps a forgotten card due until it is recalled, then soon after', () => {
    const learnt = rateStudyCard(card('a'), 'easy', now);
    const at = new Date(learnt.schedule?.dueAt ?? '');
    const forgotten = rateStudyCard(learnt, 'again', at);
    expect(forgotten.schedule).toMatchObject({
      dueAt: at.toISOString(),
      lapses: 1,
    });
    expect(forgotten.masteryCount).toBe(0);
    const recalled = rateStudyCard(forgotten, 'good', at);
    const gap = Date.parse(recalled.schedule?.dueAt ?? '') - at.getTime();
    expect(gap).toBeGreaterThanOrEqual(DAY);
    expect(gap).toBeLessThan(
      Date.parse(learnt.schedule?.dueAt ?? '') - now.getTime(),
    );
  });

  it('builds on what an older card already had', () => {
    const mastered = card('a', 's1', {
      masteryCount: 4,
      lastStudiedAt: later(-50).toISOString(),
    });
    expect(planStudySession([mastered], now)).toMatchObject({
      dueCount: 1,
      newCount: 0,
    });
    expect(
      rateStudyCard(mastered, 'good', now).masteryCount,
    ).toBeGreaterThanOrEqual(4);
  });
});

describe("Today's session", () => {
  const due = (id: string, sectionId: string, days: number) => {
    const rated = rateStudyCard(card(id, sectionId), 'good', later(-30));
    return {
      ...rated,
      schedule: {
        ...(rated.schedule as NonNullable<typeof rated.schedule>),
        dueAt: later(days).toISOString(),
      },
    };
  };

  it('takes the most overdue first, mixes sections, then adds new cards', () => {
    const plan = planStudySession(
      [
        card('n1', 's1'),
        card('n2', 's1'),
        card('n3', 's2'),
        due('a1', 's1', -9),
        due('a2', 's1', -8),
        due('b1', 's2', -1),
        due('later', 's2', 3),
      ],
      now,
    );
    expect(ids(plan.cards)).toEqual(['a1', 'b1', 'a2', 'n1', 'n3', 'n2']);
    expect(plan).toMatchObject({ dueCount: 3, newCount: 3 });
  });

  it('includes what is due later the same day, not tomorrow', () => {
    const plan = planStudySession(
      [due('tonight', 's1', 0.3), due('tomorrow', 's1', 1)],
      now,
    );
    expect(ids(plan.cards)).toEqual(['tonight']);
  });

  it('stops new cards at the daily number, counting those started today', () => {
    const cards = Array.from({ length: 10 }, (_, i) => card(`c${i}`));
    expect(planStudySession(cards, now, 4).cards).toHaveLength(4);
    const started = cards.map((c, i) =>
      i < 3 ? rateStudyCard(c, 'good', now) : c,
    );
    expect(ids(planStudySession(started, now, 4).cards)).toEqual(['c3']);
  });

  it('keeps one sitting to a size that can be finished', () => {
    const cards = Array.from({ length: 90 }, (_, i) => due(`d${i}`, 's1', -2));
    const plan = planStudySession([...cards, card('new')], now);
    expect(plan.cards).toHaveLength(SESSION_LIMIT);
    expect(plan.dueCount).toBe(90);
  });

  it('says when the next card comes back', () => {
    const cards = [due('x', 's1', 4), due('y', 's1', 2), card('new')];
    expect(nextDueAt(cards, now)).toEqual(later(2));
    expect(nextDueAt([card('new')], now)).toBeNull();
  });
});
