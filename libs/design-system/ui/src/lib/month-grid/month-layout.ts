/**
 * Where things go on a month: the weeks it is drawn in, and for each week
 * the bars, one lane under another, with what doesn't fit counted. Days are
 * `YYYY-MM-DD` strings and the arithmetic runs in UTC, so no time zone or
 * daylight-saving change can move one.
 */
/**
 * An item's colour. `special` is one more, told from all the others in every
 * theme: use it for a kind rather than for good or bad news.
 */
export type MonthTone =
  'accent' | 'info' | 'success' | 'warning' | 'danger' | 'special' | 'neutral';

/** Something on the calendar, from its first day to its last. */
export interface MonthItem {
  readonly id: string;
  readonly start: string;
  /** Its last day, itself included; the same as `start` for one day. */
  readonly end: string;
  readonly label: string;
  /** Shown before the label, and used to order a day: "20:30". */
  readonly time?: string;
  readonly tone: MonthTone;
  /** Not sure yet (a request nobody answered): drawn as an outline. */
  readonly tentative?: boolean;
  /** Called off: struck through. */
  readonly cancelled?: boolean;
  /** May be dragged to another day. */
  readonly movable?: boolean;
}

export interface MonthBar {
  readonly item: MonthItem;
  /** Its first column in this week, 0 to 6, and how many it covers. */
  readonly from: number;
  readonly span: number;
  readonly lane: number;
  /** It begins, or ends, in this week: the bar's own rounded end. */
  readonly begins: boolean;
  readonly finishes: boolean;
}

export interface MonthWeek {
  readonly days: readonly string[];
  readonly bars: readonly MonthBar[];
  /** Per day: how many are there, and how many the lanes had no room for. */
  readonly counts: readonly number[];
  readonly hidden: readonly number[];
}

const DAY = 86_400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function shiftDay(day: string, by: number): string {
  return new Date(at(day) + by * DAY).toISOString().slice(0, 10);
}

/** Whole days from `a` to `b`; negative when `b` is earlier. */
export function dayGap(a: string, b: string): number {
  return Math.round((at(b) - at(a)) / DAY);
}

/** The same day some months away, or that month's last day if it's shorter. */
export function shiftMonth(day: string, by: number): string {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + by, 1));
  const last = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/** The Monday (or whichever day weeks start on) at or before `day`. */
export function weekStart(day: string, startsOn = 1): string {
  const weekday = new Date(at(day)).getUTCDay();
  return shiftDay(day, -((weekday - startsOn + 7) % 7));
}

/** A month's weeks, whole: the days before and after fill the ends. */
export function monthDays(month: string, startsOn = 1): string[][] {
  const first = `${month}-01`;
  const next = shiftMonth(first, 1);
  const weeks: string[][] = [];
  for (let d = weekStart(first, startsOn); d < next; d = shiftDay(d, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => shiftDay(d, i)));
  }
  return weeks;
}

/**
 * The order they stack in: the longest first, so a bar across the week
 * isn't broken up by small ones; then by the hour (no hour comes first),
 * then by name, so the same day always looks the same.
 */
export function byLane(a: MonthItem, b: MonthItem): number {
  return (
    dayGap(b.start, b.end) - dayGap(a.start, a.end) ||
    (a.time ?? '').localeCompare(b.time ?? '') ||
    a.start.localeCompare(b.start) ||
    a.label.localeCompare(b.label) ||
    a.id.localeCompare(b.id)
  );
}

export function layoutWeek(
  items: readonly MonthItem[],
  days: readonly string[],
  lanes: number,
): MonthWeek {
  const first = days[0] as string;
  const last = days[days.length - 1] as string;
  const here = items
    .filter((i) => i.start <= last && i.end >= first && i.start <= i.end)
    .sort(byLane);
  const taken: boolean[][] = [];
  const counts = days.map(() => 0);
  const hidden = days.map(() => 0);
  const bars: MonthBar[] = [];
  for (const item of here) {
    const from = Math.max(0, dayGap(first, item.start));
    const to = Math.min(days.length - 1, dayGap(first, item.end));
    let lane = 0;
    const free = (n: number) => {
      const row = (taken[n] ??= days.map(() => false));
      for (let c = from; c <= to; c++) if (row[c]) return false;
      return true;
    };
    while (!free(lane)) lane++;
    for (let c = from; c <= to; c++) {
      (taken[lane] as boolean[])[c] = true;
      counts[c] = (counts[c] ?? 0) + 1;
      if (lane >= lanes) hidden[c] = (hidden[c] ?? 0) + 1;
    }
    if (lane < lanes) {
      bars.push({
        item,
        from,
        span: to - from + 1,
        lane,
        begins: item.start >= first,
        finishes: item.end <= last,
      });
    }
  }
  return { days, bars, counts, hidden };
}
