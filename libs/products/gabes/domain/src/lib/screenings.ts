import { isoToParkTime, parkTimeToIso } from './incidents';
import { parkDay } from './status';

/**
 * Movie nights (feature 18): what is shown when, how many people the
 * venue may hold, and the licence that gives the right to show the film
 * to the public. People are counted in and out at the door.
 */
export interface Screening {
  readonly id: string;
  /** The film, as its distributor names it. */
  readonly title: string;
  readonly startsAt: string;
  /** How many people may be in, set by the venue (its safety limit). */
  readonly capacity: number;
  /** The screening licence's reference. Without one the doors stay shut. */
  readonly licenceRef: string | null;
  /** Who granted it, what it covers. */
  readonly licenceNote: string | null;
  readonly cancelled: boolean;
  /**
   * People let in with a ticket at the gate (ADR-0045): they fill the
   * capacity like those counted in by hand. Missing: none yet.
   */
  readonly ticketEntries?: number;
}

/**
 * Someone in (+1) or out (−1) at the door: an event made on the phone,
 * sent when it can be, stored once.
 */
export interface DoorCount {
  readonly id: string;
  readonly screeningId: string;
  readonly delta: 1 | -1;
  readonly at: string;
  readonly by: string;
}

/**
 * How many are in now: every count added up, never below 0. `from`: those
 * already in otherwise (let in with a ticket), whom a count out can follow.
 */
export function headcount(
  screeningId: string,
  counts: readonly DoorCount[],
  from = 0,
): number {
  let n = from;
  for (const c of [...counts]
    .filter((c) => c.screeningId === screeningId)
    .sort((a, b) => a.at.localeCompare(b.at))) {
    n = Math.max(0, n + c.delta);
  }
  return n;
}

/** The park day it's shown on. */
export function screeningDay(s: Pick<Screening, 'startsAt'>): string {
  return parkDay(new Date(s.startsAt));
}

/**
 * Why the door can't count this way now, or null if it can:
 * - `cancelled`: it won't be shown;
 * - `no-licence`: no right to show it yet, so nobody comes in;
 * - `not-today`: counting is for the day it's shown;
 * - `full`: the venue's capacity is reached (fail-safe: never over);
 * - `empty`: nobody is in to go out.
 */
export type DoorProblem =
  'cancelled' | 'no-licence' | 'not-today' | 'full' | 'empty';

export function doorProblem(
  screening: Screening,
  inNow: number,
  delta: 1 | -1,
  today: string,
): DoorProblem | null {
  if (screening.cancelled) return 'cancelled';
  if (!screening.licenceRef) return 'no-licence';
  if (screeningDay(screening) !== today) return 'not-today';
  if (delta === 1 && inNow >= screening.capacity) return 'full';
  if (delta === -1 && inNow <= 0) return 'empty';
  return null;
}

export const MAX_CAPACITY = 2000;
export const MAX_FILM_TITLE = 200;
export const MAX_LICENCE_REF = 120;
export const MAX_LICENCE_NOTE = 500;

export interface ScreeningDraft {
  readonly id: string | null;
  readonly title: string;
  /** `YYYY-MM-DDTHH:MM`, park time, as a datetime-local field gives it. */
  readonly startsAt: string;
  readonly capacity: string;
  readonly licenceRef: string;
  readonly licenceNote: string;
}

export type ScreeningProblem =
  'missing-title' | 'bad-time' | 'bad-capacity' | 'too-long';

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/**
 * A title, a time, and a capacity the venue sets (the app suggests none).
 * The licence may come later, but the doors stay shut until it does.
 */
export function screeningProblems(draft: ScreeningDraft): ScreeningProblem[] {
  const problems: ScreeningProblem[] = [];
  if (!draft.title.trim()) problems.push('missing-title');
  if (!LOCAL_TIME.test(draft.startsAt)) problems.push('bad-time');
  const cap = draft.capacity.trim();
  if (!/^\d+$/.test(cap) || Number(cap) < 1 || Number(cap) > MAX_CAPACITY) {
    problems.push('bad-capacity');
  }
  if (
    draft.title.trim().length > MAX_FILM_TITLE ||
    draft.licenceRef.trim().length > MAX_LICENCE_REF ||
    draft.licenceNote.trim().length > MAX_LICENCE_NOTE
  ) {
    problems.push('too-long');
  }
  return problems;
}

export type ScreeningInput = Omit<
  Screening,
  'id' | 'cancelled' | 'ticketEntries'
> & {
  readonly id: string | null;
};

export function screeningFromDraft(draft: ScreeningDraft): ScreeningInput {
  return {
    id: draft.id,
    title: draft.title.trim(),
    startsAt: parkTimeToIso(draft.startsAt),
    capacity: Number(draft.capacity.trim()),
    licenceRef: draft.licenceRef.trim() || null,
    licenceNote: draft.licenceNote.trim() || null,
  };
}

export function screeningDraftOf(
  s: Screening | null,
  defaultStart: string,
): ScreeningDraft {
  return s
    ? {
        id: s.id,
        title: s.title,
        startsAt: isoToParkTime(s.startsAt),
        capacity: String(s.capacity),
        licenceRef: s.licenceRef ?? '',
        licenceNote: s.licenceNote ?? '',
      }
    : {
        id: null,
        title: '',
        startsAt: defaultStart,
        capacity: '',
        licenceRef: '',
        licenceNote: '',
      };
}

/**
 * DEMO PLACEHOLDERS: made-up films, licences and capacities. The venue
 * sets its real capacity from its own safety limit.
 */
export function sampleScreenings(now: Date): {
  screenings: Screening[];
  counts: DoorCount[];
} {
  const today = parkDay(now);
  const at = (day: string, time: string) => parkTimeToIso(`${day}T${time}`);
  const next = new Date(now.getTime() + 7 * 86_400_000);
  const tonight: Screening = {
    id: 'demo-screening-1',
    title: 'Demo film: The Oasis',
    startsAt: at(today, '20:30'),
    capacity: 60,
    licenceRef: 'DEMO-LICENCE-001',
    licenceNote: 'Demo: one public screening',
    cancelled: false,
  };
  return {
    screenings: [
      tonight,
      {
        id: 'demo-screening-2',
        title: 'Demo film: Desert Stars',
        startsAt: at(parkDay(next), '20:30'),
        capacity: 60,
        licenceRef: null,
        licenceNote: null,
        cancelled: false,
      },
    ],
    counts: Array.from({ length: 12 }, (_, i) => ({
      id: `demo-door-${i + 1}`,
      screeningId: tonight.id,
      delta: 1 as const,
      at: new Date(now.getTime() - (30 - i) * 60_000).toISOString(),
      by: 'demo-staff-2',
    })),
  };
}
