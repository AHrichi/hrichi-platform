/**
 * Days as whole numbers: the days since 1 January 1970, read in UTC. A
 * calendar day stays one number wherever the learner is, so the plan never
 * shifts by an hour twice a year.
 */
export const DAY_MS = 86_400_000;

export function dayNumber(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

/** `YYYY-MM-DD` as a day number. */
export function parseDay(iso: string): number {
  const [y, m, d] = String(iso).split('-').map(Number);
  return dayNumber(y, m, d);
}

/** A day number as `YYYY-MM-DD`. */
export function isoDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function isIsoDay(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    isoDay(parseDay(value)) === value
  );
}

/** Today on the learner's own calendar. */
export function localToday(now: Date = new Date()): number {
  return dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Monday 7 December 2026, the first day of week 1. It never moves: week
 * hours and weekly habits are kept by week number.
 */
export const START = dayNumber(2026, 12, 7);
/** Monday 28 December 2026, week 4: the plan's hours count from here. */
export const PLAN_START = dayNumber(2026, 12, 28);
/** Sunday 22 August 2027, Gate 4. */
export const TARGET_END = dayNumber(2027, 8, 22);
/** Weeks from the start to Gate 4. */
export const WEEKS = 37;

/** 0 for Monday … 6 for Sunday (the plan starts on a Monday). */
export function weekday(day: number): number {
  return (((day - START) % 7) + 7) % 7;
}

/** The plan week a day falls in; week 1 starts on START. */
export function weekOf(day: number): number {
  return Math.floor((day - START) / 7) + 1;
}

/** The Monday a plan week starts on. */
export function weekStart(week: number): number {
  return START + (week - 1) * 7;
}

/** The Sunday of the plan week a day falls in. */
export function weekEnd(day: number): number {
  return weekStart(weekOf(day)) + 6;
}

const formats = new Map<string, Intl.DateTimeFormat>();
function format(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(options);
  let found = formats.get(key);
  if (!found) {
    found = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
    formats.set(key, found);
  }
  return found;
}

/** `7 Dec` */
export function formatDay(day: number): string {
  return format({ day: 'numeric', month: 'short' }).format(day * DAY_MS);
}

/** `7 Dec 2026` */
export function formatDayYear(day: number): string {
  return format({ day: 'numeric', month: 'short', year: 'numeric' }).format(
    day * DAY_MS,
  );
}

/** `Mon 7 Dec` */
export function formatWeekday(day: number): string {
  return format({ weekday: 'short', day: 'numeric', month: 'short' }).format(
    day * DAY_MS,
  );
}

/** `Dec`, or `December 2026` when long. */
export function formatMonth(day: number, long = false): string {
  return format(
    long ? { month: 'long', year: 'numeric' } : { month: 'short' },
  ).format(day * DAY_MS);
}

/** One decimal at most: `2.5`, `3`. */
export function oneDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/** `1 day`, `3 days`. */
export function plural(count: number, word: string): string {
  return `${count} ${word}${Math.abs(count) === 1 ? '' : 's'}`;
}
