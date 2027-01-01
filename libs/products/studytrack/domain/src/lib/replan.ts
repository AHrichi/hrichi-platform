import { isoDay, parseDay, PLAN_START, weekEnd } from './dates';
import { JOB_WEEK, planWeek } from './hours';
import { estimateOf, type TrackModel, trackModel } from './model';
import { isOwnSkill, PLAN_VERSION, skill, SKILLS } from './plan.data';
import type { Replan, TrackState } from './state';
import { dueHours } from './targets';
import { placeOf, planSkills, skillOf, trackOf } from './tracks';

/** The hours a week the settings take. */
export const HOURS_MIN = 1;
export const HOURS_MAX = 80;

const round = (hours: number) => Math.round(hours * 100) / 100;

/**
 * The tracker with other study hours: the same `wh` every week, or the
 * plan's own weeks for null.
 */
export function withHours(state: TrackState, wh: number | null): TrackState {
  const set = { ...state.set };
  if (wh === null) delete set.same;
  else Object.assign(set, { wh, same: true });
  return { ...state, set };
}

function datesFrom(state: TrackState, model: TrackModel): Replan | null {
  if (model.remainingTotal <= 0 || model.plan.finish === null) return null;
  const earned = (n: number) =>
    state.done[n]
      ? model.estimate[n]
      : Math.min(model.logged[n] ?? 0, model.estimate[n]);
  // Today's hours are in the new plan too, so what's logged today isn't
  // counted as done before it.
  const today = Math.min(model.loggedToday, model.capacity(model.today));
  const h = round(Math.max(0, model.earned - today));
  // A phase with hours left gets the Sunday of the week it finishes in, as
  // the plan's own gates did.
  const sundays = model.planGates.map((day, i) =>
    day !== null &&
    model.skills.some((s) => s.phase === i + 1 && model.remaining[s.n] > 0)
      ? weekEnd(day)
      : null,
  );
  const g: string[] = [];
  const p: number[] = [];
  let latest = -Infinity;
  sundays.forEach((sunday, i) => {
    const phase = i + 1;
    const open = sunday !== null;
    // A finished one keeps the date it had, or takes the next one's when
    // that is sooner: finishing early never holds the next phase back.
    const next = sundays.slice(i + 1).find((day) => day !== null);
    const kept = Math.min(model.targets.gates[i], next ?? Infinity);
    latest = Math.max(latest, sunday ?? kept);
    g.push(isoDay(latest));
    const due = model.skills.reduce(
      (sum, s) => sum + (s.phase <= phase ? model.estimate[s.n] : earned(s.n)),
      0,
    );
    // A finished phase asks for nothing more.
    p.push(open ? round(due) : (p[i - 1] ?? h));
  });
  return { d: model.todayIso, h, g, p, v: PLAN_VERSION };
}

/**
 * The plan's dates counted again from today: the hours still to do, at `wh`
 * a week or in the plan's own weeks (null), from what's logged and done so
 * far (ADR-0058). Null when nothing is left, or when it wouldn't end within
 * ten years.
 */
export function replanAt(
  state: TrackState,
  today: number,
  wh: number | null,
): Replan | null {
  const next = withHours(state, wh);
  return datesFrom(next, trackModel(next, today));
}

/** The fewest whole hours a week that end by `end`, or null. */
export function hoursToEndBy(
  state: TrackState,
  today: number,
  end: number,
): number | null {
  const last = isoDay(end);
  const fits = (wh: number) => {
    const replan = replanAt(state, today, wh);
    return replan !== null && replan.g[3] <= last;
  };
  if (!fits(HOURS_MAX)) return null;
  let low = HOURS_MIN;
  let high = HOURS_MAX;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (fits(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

/**
 * What a skill has in the dates of `re`: hours due once its phase ends, and
 * before that only what was done when the dates were moved.
 */
function shareOf(
  state: TrackState,
  re: Replan,
  n: number,
  estimate: number,
): { h: number; p: number[] } {
  if (trackOf(state, n) !== 'plan') return { h: 0, p: re.p.map(() => 0) };
  const done = state.done[n];
  // The plan's own dates ask for no hours done before them.
  const before = re.hand
    ? 0
    : done && done < re.d
      ? estimate
      : Math.min(
          estimate,
          state.logs.reduce(
            (sum, log) => (log.s === n && log.d < re.d ? sum + log.h : sum),
            0,
          ),
        );
  const { f: phase } = placeOf(state, n);
  return {
    h: before,
    p: re.p.map((_, i) => (i + 1 >= phase ? estimate : before)),
  };
}

/**
 * `after` with the dates of `before` brought in step: dates the learner
 * moved stay on their days, and the hours due by each change with the skills
 * that came, went or changed phase. For a skill that was in them and stays,
 * a new estimate asks for no more by a gate (ADR-0058), unless the learner
 * added it or brought it back.
 */
export function withDates(before: TrackState, after: TrackState): TrackState {
  const { re } = before;
  if (re?.v !== PLAN_VERSION) return after;
  const numbers = new Set(
    [...planSkills(before), ...planSkills(after)].map((s) => s.n),
  );
  let { h } = re;
  const p = [...re.p];
  for (const n of numbers) {
    const kept =
      trackOf(before, n) === 'plan' &&
      !isOwnSkill(n) &&
      skill(n).track === 'plan';
    const hours = (state: TrackState) =>
      re.hand ? dueHours(state, skillOf(state, n)) : estimateOf(state, n);
    const was = shareOf(before, re, n, hours(before));
    const now = shareOf(after, re, n, hours(kept ? before : after));
    h += now.h - was.h;
    p.forEach((_, i) => (p[i] += now.p[i] - was.p[i]));
  }
  let last = Math.max(0, round(h));
  const start = last;
  const due = p.map((hours) => (last = Math.max(last, round(hours))));
  if (start === re.h && due.every((hours, i) => hours === re.p[i]))
    return after;
  return { ...after, re: { ...re, h: start, p: due } };
}

/** The tracker with a skill parked, or brought back to where it was. */
export function withParked(
  state: TrackState,
  n: number,
  parked: boolean,
): TrackState {
  const park = { ...state.park };
  if (parked === (!isOwnSkill(n) && skill(n).track === 'parked'))
    delete park[n];
  else park[n] = parked ? 1 : 0;
  return withDates(state, { ...state, park });
}

/** Study hours a week beside a job. */
export const JOB_HOURS = planWeek(JOB_WEEK).total;

/**
 * The tracker from the day the learner has a job: nothing left to look for,
 * fewer hours, and the plan's dates counted again from `today`.
 */
export function withJob(state: TrackState, today: number): TrackState {
  const park = { ...state.park };
  for (const s of SKILLS) if (s.track === 'weekly') park[s.n] = 1;
  const next = withHours({ ...state, park }, JOB_HOURS);
  return { ...next, re: replanAt(next, today, JOB_HOURS) ?? state.re };
}

/** Where the learner is heading if nothing changes. */
export interface Outlook {
  /**
   * Hours a week on the plan's skills over the last 14 days; null before a
   * week of data.
   */
  readonly recent: number | null;
  /** The same for everything logged, the weekly skills included. */
  readonly recentTotal: number | null;
  /** The end at that pace, or null when it's over ten years away. */
  readonly endAtRecent: number | null;
  /** The end at the planned hours. */
  readonly endAtPlan: number | null;
}

/**
 * The end at the real pace and at the planned hours. The pace here counts
 * all of the last 14 days, even right after the dates were moved, when the
 * end date itself starts from a clean slate.
 */
export function outlook(state: TrackState, today: number): Outlook {
  const model = trackModel({ ...state, re: null }, today);
  const from = Math.max(PLAN_START, today - 14);
  const total = state.logs.reduce((sum, log) => {
    const day = parseDay(log.d);
    return day >= from && day < today ? sum + log.h : sum;
  }, 0);
  const ready = model.pace !== null;
  return {
    recent: model.pace === null ? null : model.pace * 7,
    recentTotal: ready ? (total / (today - from)) * 7 : null,
    endAtRecent: model.endAtPace,
    endAtPlan: model.endAtPlan,
  };
}
