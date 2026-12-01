import { addDays } from './dates';
import type { Activity } from './models';
import { parkDay } from './status';

/**
 * Ride counts (feature 16): staff tap +1 for each ride, −1 to undo a
 * mistake. Trolleys, brakes and ropes wear with use (see the equipment's
 * ride limits), and the counts show which activities earn their place.
 */

/** One tap: an event made on the phone, never edited. */
export interface Ride {
  readonly id: string;
  readonly activityId: string;
  readonly delta: 1 | -1;
  readonly at: string;
  readonly by: string;
}

/** Rides at an activity on a park day: the taps, undos taken off. */
export function ridesOn(
  activityId: string,
  day: string,
  rides: readonly Ride[],
): number {
  return rides
    .filter(
      (r) => r.activityId === activityId && parkDay(new Date(r.at)) === day,
    )
    .reduce((sum, r) => sum + r.delta, 0);
}

/** An undo needs a ride to undo; the server refuses it too. */
export function canUndoRide(total: number): boolean {
  return total > 0;
}

/** Rides per activity and park day, as the server adds them up. */
export interface RideTotal {
  readonly day: string;
  readonly activityId: string;
  readonly rides: number;
}

/** The last `n` park days, today first. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, -i));
}

export interface RideTable {
  /** Newest first. */
  readonly days: readonly string[];
  /** The activities that had a ride, in the order given. */
  readonly activities: readonly Activity[];
  /** `rides(day, activityId)`; 0 when none. */
  readonly rides: (day: string, activityId: string) => number;
  readonly dayTotal: (day: string) => number;
  readonly activityTotal: (activityId: string) => number;
  readonly total: number;
  /** The busiest day's total, for the bar lengths; 0 when there's none. */
  readonly busiestDay: number;
}

/**
 * The counts laid out by day and activity. Activities with no ride in the
 * period are left out; one that isn't listed any more is kept under its id
 * by the caller, if wanted.
 */
export function rideTable(
  totals: readonly RideTotal[],
  activities: readonly Activity[],
  days: readonly string[],
): RideTable {
  const inPeriod = new Set(days);
  const cell = new Map<string, number>();
  for (const t of totals) {
    if (!inPeriod.has(t.day)) continue;
    const key = `${t.day}|${t.activityId}`;
    cell.set(key, (cell.get(key) ?? 0) + t.rides);
  }
  const rides = (day: string, activityId: string) =>
    cell.get(`${day}|${activityId}`) ?? 0;
  const counted = activities.filter((a) =>
    days.some((d) => rides(d, a.id) !== 0),
  );
  const dayTotal = (day: string) =>
    counted.reduce((sum, a) => sum + rides(day, a.id), 0);
  const activityTotal = (id: string) =>
    days.reduce((sum, d) => sum + rides(d, id), 0);
  const total = counted.reduce((sum, a) => sum + activityTotal(a.id), 0);
  return {
    days,
    activities: counted,
    rides,
    dayTotal,
    activityTotal,
    total,
    busiestDay: Math.max(0, ...days.map(dayTotal)),
  };
}

/** Ride limits as typed: 0 rides left once due. */
export function ridesLeft(limit: number, since: number): number {
  return Math.max(0, limit - since);
}

/**
 * The demo park's counts: made up, busier at weekends, none on Mondays
 * (the demo's closed day), for showing the screens.
 */
export function sampleRideTotals(
  today: string,
  activities: readonly Activity[],
  days = 30,
): RideTotal[] {
  const out: RideTotal[] = [];
  const base: Record<string, number> = {
    zipline: 38,
    climbing: 22,
    archery: 17,
    'mini-golf': 26,
  };
  for (const day of lastDays(today, days)) {
    if (day === today) continue; // today's come from the taps
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (weekday === 1) continue;
    const busy = weekday === 0 || weekday === 6 ? 1.6 : 1;
    const wobble = (Number(day.slice(8, 10)) % 5) - 2;
    for (const a of activities) {
      const b = base[a.kind];
      if (b === undefined) continue;
      out.push({
        day,
        activityId: a.id,
        rides: Math.max(0, Math.round(b * busy) + wobble * 2),
      });
    }
  }
  return out;
}
