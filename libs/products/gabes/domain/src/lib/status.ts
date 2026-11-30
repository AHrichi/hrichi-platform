import {
  blocks,
  type InspectionPlan,
  type InspectionState,
} from './inspections';
import { type Qualification, unqualifiedDuties } from './qualifications';
import type {
  Activity,
  CheckEvent,
  Duty,
  DutyRole,
  WindReading,
} from './models';

export type ActivityState = 'open' | 'paused' | 'closed';

export type StatusReason =
  | { readonly code: 'no-opening-check' }
  | { readonly code: 'failed-check'; readonly checkId: string }
  | { readonly code: 'closed-for-day' }
  | { readonly code: 'missing-crew'; readonly roles: readonly DutyRole[] }
  /** Someone holds the post without a valid certificate for it. */
  | { readonly code: 'unqualified-crew'; readonly roles: readonly DutyRole[] }
  | { readonly code: 'no-wind-limit' }
  | { readonly code: 'no-wind-reading' }
  | { readonly code: 'stale-wind-reading'; readonly minutes: number }
  | {
      readonly code: 'inspection-due';
      readonly planId: string;
      readonly state: InspectionState;
    }
  | {
      readonly code: 'too-windy';
      readonly gustKmh: number;
      readonly limitKmh: number;
    };

export interface ActivityStatus {
  readonly activityId: string;
  readonly state: ActivityState;
  /** Every reason it isn't open; empty when open. */
  readonly reasons: readonly StatusReason[];
}

export interface StatusInput {
  readonly activity: Activity;
  /** The day's checks for this activity, in any order. */
  readonly checks: readonly CheckEvent[];
  /** Who is on duty today, on any activity. */
  readonly duties: readonly Duty[];
  /**
   * Every certificate on record: a post counts as filled only by someone
   * holding the one it needs today (feature 3).
   */
  readonly qualifications: readonly Qualification[];
  /** The day's wind readings, in any order. */
  readonly wind: readonly WindReading[];
  readonly now: Date;
  /** How old a wind reading may be, set by the venue. */
  readonly windMaxAgeMinutes: number;
  /** Every inspection plan with its state today; blocking ones count. */
  readonly inspections?: readonly {
    readonly plan: InspectionPlan;
    readonly state: InspectionState;
  }[];
}

/**
 * Whether an activity may run now. Fail-safe throughout: anything missing
 * or unclear closes it. Closing reasons beat pausing ones (wind), and all
 * of them are listed so staff see what to fix.
 *
 * The server decides with the same rules (review §3.2); a phone that is
 * offline shows this as its last known state, never as permission.
 */
export function activityStatus(input: StatusInput): ActivityStatus {
  const { activity } = input;
  const closed: StatusReason[] = [];
  const paused: StatusReason[] = [];

  const checkState = replayChecks(input.checks);
  if (checkState.kind === 'not-opened') {
    closed.push({ code: 'no-opening-check' });
  } else if (checkState.kind === 'failed') {
    closed.push({ code: 'failed-check', checkId: checkState.checkId });
  } else if (checkState.kind === 'closed-for-day') {
    closed.push({ code: 'closed-for-day' });
  }

  for (const { plan, state } of input.inspections ?? []) {
    if (plan.activityId === activity.id && blocks(plan, state)) {
      closed.push({ code: 'inspection-due', planId: plan.id, state });
    }
  }

  const day = parkDay(input.now);
  const here = input.duties.filter((d) => d.activityId === activity.id);
  const unqualified = unqualifiedDuties(
    [activity],
    here,
    input.qualifications,
    day,
  );
  const missing = missingCrew(
    activity,
    here.filter((d) => !unqualified.includes(d)),
  );
  // A post someone holds without the certificate is said as such, so the
  // rota gets fixed; one nobody holds is plain missing.
  const noCertificate: DutyRole[] = [];
  const empty: DutyRole[] = [];
  const left = [...unqualified];
  for (const role of missing) {
    const i = left.findIndex((d) => d.role === role);
    if (i >= 0) {
      noCertificate.push(role);
      left.splice(i, 1);
    } else {
      empty.push(role);
    }
  }
  if (noCertificate.length > 0) {
    closed.push({ code: 'unqualified-crew', roles: noCertificate });
  }
  if (empty.length > 0) closed.push({ code: 'missing-crew', roles: empty });

  if (activity.windSensitive) {
    const wind = windReason(input);
    if (wind?.code === 'no-wind-limit') closed.push(wind);
    else if (wind) paused.push(wind);
  }

  const state: ActivityState =
    closed.length > 0 ? 'closed' : paused.length > 0 ? 'paused' : 'open';
  return { activityId: activity.id, state, reasons: [...closed, ...paused] };
}

type CheckState =
  | { readonly kind: 'not-opened' }
  | { readonly kind: 'opened' }
  | { readonly kind: 'failed'; readonly checkId: string }
  | { readonly kind: 'closed-for-day' };

/** Plays the day's checks in time order. Ties keep a failure (fail-safe). */
function replayChecks(checks: readonly CheckEvent[]): CheckState {
  const ordered = [...checks].sort(
    (a, b) =>
      Date.parse(a.at) - Date.parse(b.at) ||
      Number(b.passed) - Number(a.passed),
  );
  let state: CheckState = { kind: 'not-opened' };
  for (const check of ordered) {
    if (state.kind === 'closed-for-day') break;
    if (check.kind === 'closing') {
      state = { kind: 'closed-for-day' };
    } else if (!check.passed) {
      state = { kind: 'failed', checkId: check.id };
    } else if (check.kind === 'opening' && state.kind === 'not-opened') {
      state = { kind: 'opened' };
    } else if (check.kind === 'clearance' && state.kind === 'failed') {
      state = { kind: 'opened' };
    }
    // A passed opening after a failure doesn't clear it: only a clearance
    // does, and recording one needs its own permission.
  }
  return state;
}

/**
 * The posts still empty. One person fills one post per activity: the
 * zipline's four posts need four people. Fail-safe until the owner says
 * whether one person may hold two (features.md §7).
 */
export function missingCrew(
  activity: Activity,
  duties: readonly Duty[],
): DutyRole[] {
  const here = duties.filter((d) => d.activityId === activity.id);
  const people = new Set<string>();
  const missing: DutyRole[] = [];
  for (const role of activity.requiredCrew) {
    const match = here.find((d) => d.role === role && !people.has(d.staffId));
    if (match) people.add(match.staffId);
    else missing.push(role);
  }
  return missing;
}

/** The park's own date (Africa/Tunis), as YYYY-MM-DD: "today" for the rota. */
export function parkDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** The highest gust the app accepts, km/h: a typo guard, not a safety limit. */
export const MAX_GUST_KMH = 200;

/** Whether a typed gust reading can be stored. */
export function isGustReading(kmh: number): boolean {
  return Number.isFinite(kmh) && kmh >= 0 && kmh <= MAX_GUST_KMH;
}

function windReason(input: StatusInput): StatusReason | null {
  const limit = input.activity.windLimitKmh;
  if (limit === null) return { code: 'no-wind-limit' };
  const latest = [...input.wind].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  )[0];
  if (!latest) return { code: 'no-wind-reading' };
  const minutes = Math.floor(
    (input.now.getTime() - Date.parse(latest.at)) / 60_000,
  );
  if (minutes > input.windMaxAgeMinutes) {
    return { code: 'stale-wind-reading', minutes };
  }
  if (latest.gustKmh > limit) {
    return { code: 'too-windy', gustKmh: latest.gustKmh, limitKmh: limit };
  }
  return null;
}
