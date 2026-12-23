import { isIsoDay, isoDay, parseDay } from './dates';
import type { Chapter } from './materials.data';
import { MILESTONES, skill as skillOf, SKILLS } from './plan.data';

/**
 * Review cards and their schedule (ADR-0038). Testing yourself and spacing
 * the tests out are the two study techniques with the strongest evidence
 * (Dunlosky et al. 2013), so the tracker keeps questions the learner wrote
 * and asks them again just before they would be forgotten.
 *
 * The schedule is FSRS-5, the open scheduler Anki uses, with its default
 * weights: each card has a stability (the days until recall drops to 90%)
 * and a difficulty (1 to 10), and each answer updates both.
 */

/** How well the learner answered: Again, Hard, Good, Easy. */
export type Grade = 1 | 2 | 3 | 4;
export const GRADES: readonly Grade[] = [1, 2, 3, 4];
export const GRADE_NAMES: Readonly<Record<Grade, string>> = {
  1: 'Again',
  2: 'Hard',
  3: 'Good',
  4: 'Easy',
};

export interface Card {
  id: string;
  /** The skill's number. */
  s: number;
  /** The question, in the learner's words. */
  q: string;
  /** The answer, to check against. */
  a: string;
  /** The material it came from, or ''. */
  m: string;
  /** When it was made (ms). */
  at: number;
  /** The day it is next due. */
  due: string;
  /** Stability in days; 0 while it was never reviewed. */
  st: number;
  /** Difficulty, 1 to 10; 0 while it was never reviewed. */
  df: number;
  /** Times reviewed. */
  n: number;
  /** Times answered Again. */
  l: number;
  /** The day it was last reviewed, or ''. */
  last: string;
  /** Times the learner said "I know it" before the answer. */
  ok: number;
  /** Times they said so and then answered Again. */
  bad: number;
}

/** Sync keeps 5,000 records a space, shared with logs, tasks and history. */
export const MAX_CARDS = 1500;
export const QUESTION_MAX = 300;
export const ANSWER_MAX = 1000;
/** No card waits longer than this between reviews. */
export const MAX_INTERVAL = 365;

/** FSRS-5's default weights. */
export const FSRS_W: readonly number[] = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655,
  0.6621,
];
const DECAY = -0.5;
/** Chosen so that recall is 90% after `stability` days. */
const FACTOR = 0.9 ** (1 / DECAY) - 1;
/** The recall a review is aimed at. */
export const RETENTION = 0.9;

const w = FSRS_W;
const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));

/** The chance of recalling a card `days` after its last review. */
export function retrievability(days: number, stability: number): number {
  if (stability <= 0) return 0;
  return (1 + (FACTOR * Math.max(0, days)) / stability) ** DECAY;
}

/** The days until recall falls to `retention`. */
export function intervalFor(stability: number, retention = RETENTION): number {
  return (stability / FACTOR) * (retention ** (1 / DECAY) - 1);
}

const initStability = (g: Grade) => Math.max(w[g - 1], 0.1);
const initDifficulty = (g: Grade) =>
  clamp(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10);

function nextDifficulty(d: number, g: Grade): number {
  const delta = -w[6] * (g - 3);
  const damped = d + (delta * (10 - d)) / 9;
  return clamp(w[7] * initDifficulty(4) + (1 - w[7]) * damped, 1, 10);
}

function recallStability(d: number, s: number, r: number, g: Grade): number {
  const hard = g === 2 ? w[15] : 1;
  const easy = g === 4 ? w[16] : 1;
  return (
    s *
    (1 +
      Math.exp(w[8]) *
        (11 - d) *
        s ** -w[9] *
        (Math.exp((1 - r) * w[10]) - 1) *
        hard *
        easy)
  );
}

function forgetStability(d: number, s: number, r: number): number {
  const next =
    w[11] * d ** -w[12] * ((s + 1) ** w[13] - 1) * Math.exp((1 - r) * w[14]);
  return Math.min(next, s);
}

/** Reviewed again the same day: FSRS-5's short-term update. */
const sameDayStability = (s: number, g: Grade) =>
  s * Math.exp(w[17] * (g - 3 + w[18]));

interface Memory {
  st: number;
  df: number;
}

/** The memory after answering `g`, `days` after the last review. */
function memoryAfter(card: Card, g: Grade, days: number): Memory {
  if (card.st <= 0) return { st: initStability(g), df: initDifficulty(g) };
  const df = nextDifficulty(card.df, g);
  if (days < 1) return { st: Math.max(0.1, sameDayStability(card.st, g)), df };
  const r = retrievability(days, card.st);
  const st =
    g === 1
      ? forgetStability(card.df, card.st, r)
      : recallStability(card.df, card.st, r, g);
  return { st: Math.max(0.1, st), df };
}

function daysSince(card: Card, today: string): number {
  return card.last ? parseDay(today) - parseDay(card.last) : 0;
}

/**
 * The days to the next review for each answer, as whole days. Again comes
 * back tomorrow; Hard, Good and Easy are each at least a day longer than
 * the one before, so the buttons always mean what they say, and none is
 * longer than MAX_INTERVAL.
 */
export function nextIntervals(
  card: Card,
  today: string,
): Record<Grade, number> {
  const days = daysSince(card, today);
  const raw = (g: Grade) =>
    clamp(
      Math.round(intervalFor(memoryAfter(card, g, days).st)),
      1,
      MAX_INTERVAL,
    );
  const again = 1;
  let hard = Math.max(raw(2), again + 1);
  let good = Math.max(raw(3), hard + 1);
  const easy = Math.min(Math.max(raw(4), good + 1), MAX_INTERVAL);
  // Near the cap, step down from it so the order still holds within a year.
  good = Math.min(good, easy - 1);
  hard = Math.min(hard, good - 1);
  return { 1: again, 2: hard, 3: good, 4: easy };
}

/**
 * The card after an answer on `today`. `sure` is what the learner said
 * before seeing the answer, when asked: it measures how well they judge
 * what they know.
 */
export function rateCard(
  card: Card,
  g: Grade,
  today: string,
  sure: boolean | null = null,
): Card {
  const memory = memoryAfter(card, g, daysSince(card, today));
  const interval = nextIntervals(card, today)[g];
  return {
    ...card,
    st: round3(memory.st),
    df: round3(memory.df),
    n: card.n + 1,
    l: card.l + (g === 1 ? 1 : 0),
    last: today,
    due: isoDay(parseDay(today) + interval),
    ok: card.ok + (sure === true ? 1 : 0),
    bad: card.bad + (sure === true && g === 1 ? 1 : 0),
  };
}

const round3 = (x: number) => Math.round(x * 1000) / 1000;

/** Whether a card is due on `today`. */
export const isDue = (card: Card, today: string) => card.due <= today;

/**
 * The cards due today, interleaved: one skill after another rather than
 * all of one skill first, which helps tell similar ideas apart. Within a
 * skill, the longest overdue comes first.
 */
export function dueCards(cards: readonly Card[], today: string): Card[] {
  const bySkill = new Map<number, Card[]>();
  let total = 0;
  for (const card of cards) {
    if (!isDue(card, today)) continue;
    const list = bySkill.get(card.s) ?? [];
    list.push(card);
    bySkill.set(card.s, list);
    total++;
  }
  const queues = [...bySkill.values()]
    .map((list) =>
      list.sort((a, b) => a.due.localeCompare(b.due) || a.at - b.at),
    )
    .sort((a, b) => a[0].due.localeCompare(b[0].due) || a[0].s - b[0].s);
  const out: Card[] = [];
  for (let round = 0; out.length < total; round++) {
    for (const queue of queues) if (queue[round]) out.push(queue[round]);
  }
  return out;
}

/** The next day with cards due after `today`, and how many. */
export function nextDue(
  cards: readonly Card[],
  today: string,
): { day: string; count: number } | null {
  const later = cards.filter((c) => c.due > today).map((c) => c.due);
  if (!later.length) return null;
  const day = later.sort()[0];
  return { day, count: later.filter((d) => d === day).length };
}

export interface ReviewStats {
  cards: number;
  due: number;
  reviews: number;
  /** Share of reviews not answered Again; null before any. */
  remembered: number | null;
  /** Times the learner said "I know it". */
  sure: number;
  /** Share of those they then got right; null before any. */
  rightWhenSure: number | null;
}

export function reviewStats(
  cards: readonly Card[],
  today: string,
): ReviewStats {
  let reviews = 0;
  let again = 0;
  let sure = 0;
  let bad = 0;
  for (const c of cards) {
    reviews += c.n;
    again += c.l;
    sure += c.ok;
    bad += c.bad;
  }
  return {
    cards: cards.length,
    due: cards.filter((c) => isDue(c, today)).length,
    reviews,
    remembered: reviews ? (reviews - again) / reviews : null,
    sure,
    rightWhenSure: sure ? (sure - bad) / sure : null,
  };
}

/** A new card, due tomorrow: recalling at once only shows what's in mind. */
export function newCard(
  entry: { id: string; skill: number; q: string; a: string; m?: string },
  today: string,
  now = Date.now(),
): Card | null {
  const q = entry.q.trim().slice(0, QUESTION_MAX);
  const a = entry.a.trim().slice(0, ANSWER_MAX);
  if (!q || !isSkillNumber(entry.skill)) return null;
  return {
    id: entry.id,
    s: entry.skill,
    q,
    a,
    m: entry.m && /^[A-Za-z0-9_-]{1,40}$/.test(entry.m) ? entry.m : '',
    at: now,
    due: isoDay(parseDay(today) + 1),
    st: 0,
    df: 0,
    n: 0,
    l: 0,
    last: '',
    ok: 0,
    bad: 0,
  };
}

/** The id of the card that revisits a finished skill. */
export const revisitId = (n: number) => `rv${n}`;
/** The id of the card that revisits a Fluent Python chapter. */
export const chapterCardId = (n: number) => `fp${n}`;

/**
 * The card a finished skill leaves behind, so it is revisited after a day,
 * then about a week, then a month, instead of never again. Its id is fixed:
 * two devices marking the same skill done make one card.
 */
export function revisitCard(n: number, today: string, now = Date.now()): Card {
  const s = skillOf(n);
  const goals = MILESTONES.filter((m) => m.skill === n).map((m) => m.text);
  return newCard(
    {
      id: revisitId(n),
      skill: n,
      q: `From memory: the main ideas of #${n} ${s.name}, and one thing you built with them.`,
      a: goals.length
        ? `Check yourself against its milestones: ${goals.join('; ')}.`
        : 'Check yourself against your notes and the materials.',
    },
    today,
    now,
  ) as Card;
}

/** The card a Fluent Python chapter leaves behind once it's read. */
export function chapterCard(
  chapter: Chapter,
  today: string,
  now = Date.now(),
): Card | null {
  return newCard(
    {
      id: chapterCardId(chapter.n),
      skill: chapter.skill,
      q: `From memory: the main ideas of Fluent Python chapter ${chapter.n}, "${chapter.title}".`,
      a: `Skim pp. ${chapter.from}–${chapter.to} and note what you missed.`,
      m: 'fluent',
    },
    today,
    now,
  );
}

const isSkillNumber = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= SKILLS.length;

const num = (v: unknown, lo: number, hi: number, fallback = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : fallback;
const count = (v: unknown) => Math.floor(num(v, 0, 1_000_000));

/** A card as a backup or another device gives it; null when it doesn't fit. */
export function normalizeCard(value: unknown): Card | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const v = value as Record<string, unknown>;
  const id = v['id'];
  if (typeof id !== 'string' || !id || id.length > 64) return null;
  const s = Number(v['s']);
  const q = typeof v['q'] === 'string' ? v['q'].trim() : '';
  if (!isSkillNumber(s) || !q || !isIsoDay(v['due'])) return null;
  const st = num(v['st'], 0, 100_000);
  const n = count(v['n']);
  const ok = count(v['ok']);
  return {
    id,
    s,
    q: q.slice(0, QUESTION_MAX),
    a: typeof v['a'] === 'string' ? v['a'].slice(0, ANSWER_MAX) : '',
    m:
      typeof v['m'] === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v['m'])
        ? v['m']
        : '',
    at: num(v['at'], 0, 9e15),
    due: v['due'] as string,
    st,
    df: st > 0 ? num(v['df'], 1, 10, 5) : 0,
    n,
    l: Math.min(count(v['l']), n),
    last: isIsoDay(v['last']) ? v['last'] : '',
    ok,
    bad: Math.min(count(v['bad']), ok),
  };
}
