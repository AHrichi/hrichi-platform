import {
  type Card,
  createEmptyCard,
  fsrs,
  type Grade,
  Rating,
  State,
} from 'ts-fsrs';
import type {
  CardSchedule,
  MasteryRating,
  StudyFlashcard,
} from '../models/flashcard.model';

/**
 * When each flashcard comes back (ADR-0062). FSRS picks the day a card is
 * about to be forgotten, from how well it was recalled each time. Fuzz is
 * off, so two devices give the same rating the same date.
 */
const scheduler = fsrs({
  request_retention: 0.9,
  enable_fuzz: false,
  enable_short_term: false,
});

const DAY_MS = 86_400_000;
/** New cards a day: each one comes back several times in its first weeks. */
export const NEW_CARDS_PER_DAY = 15;
/** The most cards in one sitting; what is left stays due. */
export const SESSION_LIMIT = 40;

const GRADES: Record<MasteryRating, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

/**
 * Cards rated before there was a schedule only kept a count of "Easy". It
 * becomes a plausible memory, so nobody starts over from nothing.
 */
const LEGACY_STABILITY = [0, 3, 10, 21, 45, 90];

function memoryOf(card: StudyFlashcard, now: Date): Card {
  const saved = card.schedule;
  if (saved) {
    return {
      ...createEmptyCard(now),
      due: new Date(saved.dueAt),
      stability: saved.stability,
      difficulty: saved.difficulty,
      reps: saved.reps,
      lapses: saved.lapses,
      state: State.Review,
      last_review: new Date(saved.lastReviewAt),
    };
  }
  const stability = LEGACY_STABILITY[card.masteryCount] ?? 0;
  if (stability === 0 || !card.lastStudiedAt) return createEmptyCard(now);
  const last = new Date(card.lastStudiedAt);
  return {
    ...createEmptyCard(last),
    stability,
    difficulty: 5,
    reps: card.masteryCount,
    state: State.Review,
    last_review: last,
    due: new Date(last.getTime() + stability * DAY_MS),
  };
}

/** 0–5, for the progress bars: 3 means it lasts three weeks or longer. */
function masteryOf(stability: number, rating: MasteryRating): number {
  if (rating === 'again') return 0;
  if (stability >= 90) return 5;
  if (stability >= 45) return 4;
  if (stability >= 21) return 3;
  return stability >= 7 ? 2 : 1;
}

/** The card after a rating, with the day it comes back. */
export function rateStudyCard(
  card: StudyFlashcard,
  rating: MasteryRating,
  now: Date,
): StudyFlashcard {
  const next = scheduler.next(memoryOf(card, now), now, GRADES[rating]).card;
  const at = now.toISOString();
  const schedule: CardSchedule = {
    // A forgotten card stays due until it is recalled once.
    dueAt: rating === 'again' ? at : next.due.toISOString(),
    stability: next.stability,
    difficulty: next.difficulty,
    reps: next.reps,
    lapses: next.lapses,
    lastReviewAt: at,
    firstReviewAt: card.schedule?.firstReviewAt ?? card.lastStudiedAt ?? at,
  };
  return {
    ...card,
    schedule,
    masteryCount: masteryOf(next.stability, rating),
    lastRating: rating,
    lastStudiedAt: at,
  };
}

/** Days until each rating would bring the card back; 0 is "this session". */
export function ratingIntervals(
  card: StudyFlashcard,
  now: Date,
): Record<MasteryRating, number> {
  const memory = memoryOf(card, now);
  const days = (rating: MasteryRating) =>
    Math.max(
      1,
      scheduler.next(memory, now, GRADES[rating]).card.scheduled_days,
    );
  return {
    again: 0,
    hard: days('hard'),
    good: days('good'),
    easy: days('easy'),
  };
}

/** The first moment after the learner's own day. */
function endOfDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
}

function dueTime(card: StudyFlashcard, now: Date): number | null {
  const { state, due } = memoryOf(card, now);
  return state === State.New ? null : due.getTime();
}

/** Takes one card from each section in turn: mixing beats studying in blocks. */
function interleave(cards: readonly StudyFlashcard[]): StudyFlashcard[] {
  const groups = new Map<string, StudyFlashcard[]>();
  for (const card of cards) {
    const key = card.sectionId ?? card.category;
    groups.set(key, [...(groups.get(key) ?? []), card]);
  }
  const mixed: StudyFlashcard[] = [];
  for (let round = 0; mixed.length < cards.length; round++) {
    for (const group of groups.values()) {
      if (group[round]) mixed.push(group[round]);
    }
  }
  return mixed;
}

export interface StudyPlan {
  /** What to study now, in order. */
  cards: StudyFlashcard[];
  /** Cards seen before that are due today, including any over the limit. */
  dueCount: number;
  /** New cards that still fit in today. */
  newCount: number;
}

/** Today's cards: what is about to be forgotten first, then a few new ones. */
export function planStudySession(
  cards: readonly StudyFlashcard[],
  now: Date,
  newPerDay = NEW_CARDS_PER_DAY,
): StudyPlan {
  const tonight = endOfDay(now).getTime();
  const today = tonight - DAY_MS;
  const due: { card: StudyFlashcard; at: number }[] = [];
  const fresh: StudyFlashcard[] = [];
  let startedToday = 0;
  for (const card of cards) {
    const at = dueTime(card, now);
    if (at === null) fresh.push(card);
    else if (at < tonight) due.push({ card, at });
    if (Date.parse(card.schedule?.firstReviewAt ?? '') >= today) startedToday++;
  }
  due.sort((a, b) => a.at - b.at);
  const reviews = due.slice(0, SESSION_LIMIT).map(({ card }) => card);
  const newCount = Math.min(
    fresh.length,
    Math.max(0, newPerDay - startedToday),
  );
  const room = Math.min(newCount, SESSION_LIMIT - reviews.length);
  // New cards start with the first sections of the roadmap.
  return {
    cards: [...interleave(reviews), ...interleave(fresh.slice(0, room))],
    dueCount: due.length,
    newCount,
  };
}

/** The next day something is due after today, or null when nothing is. */
export function nextDueAt(
  cards: readonly StudyFlashcard[],
  now: Date,
): Date | null {
  const tonight = endOfDay(now).getTime();
  const later = cards
    .map((card) => dueTime(card, now))
    .filter((at): at is number => at !== null && at >= tonight);
  return later.length > 0 ? new Date(Math.min(...later)) : null;
}
