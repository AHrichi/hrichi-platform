import { isoDay, weekEnd } from './dates';
import { type TrackModel, trackModel } from './model';
import { SKILLS } from './plan.data';
import type { Replan, TrackState } from './state';

/** The hours a week the settings take. */
export const HOURS_MIN = 1;
export const HOURS_MAX = 80;

const round = (hours: number) => Math.round(hours * 100) / 100;

/** The tracker with other study hours a week. */
function withHours(state: TrackState, wh: number): TrackState {
  return { ...state, set: { ...state.set, wh } };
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
  const g: string[] = [];
  const p: number[] = [];
  let latest = -Infinity;
  model.planGates.forEach((day, i) => {
    const phase = i + 1;
    const open = SKILLS.some(
      (s) => s.phase === phase && model.remaining[s.n] > 0,
    );
    // A finished phase keeps the date it had. The others get the Sunday of
    // the week they finish in, as the plan's own gates did.
    const target = open && day !== null ? weekEnd(day) : model.targets.gates[i];
    latest = Math.max(latest, target);
    g.push(isoDay(latest));
    const due = SKILLS.reduce(
      (sum, s) => sum + (s.phase <= phase ? model.estimate[s.n] : earned(s.n)),
      0,
    );
    // A finished phase asks for nothing more.
    p.push(open ? round(due) : (p[i - 1] ?? h));
  });
  return { d: model.todayIso, h, g, p };
}

/**
 * The plan's dates counted again from today: the hours still to do, at `wh`
 * a week, from what's logged and done so far (ADR-0058). Null when nothing
 * is left, or when it wouldn't end within ten years.
 */
export function replanAt(
  state: TrackState,
  today: number,
  wh: number,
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

/** Where the learner is heading if nothing changes. */
export interface Outlook {
  /** Hours a week over the last 14 days; null before a week of data. */
  readonly recent: number | null;
  /** The end at that pace, or null when it's over ten years away. */
  readonly endAtRecent: number | null;
  readonly planned: number;
  /** The end at the planned hours a week. */
  readonly endAtPlan: number | null;
}

/**
 * The end at the real pace and at the planned hours. The pace here counts
 * all of the last 14 days, even right after the dates were moved, when the
 * end date itself starts from a clean slate.
 */
export function outlook(state: TrackState, today: number): Outlook {
  const model = trackModel({ ...state, re: null }, today);
  return {
    recent: model.pace === null ? null : model.pace * 7,
    endAtRecent: model.endAtPace,
    planned: state.set.wh,
    endAtPlan: model.endAtPlan,
  };
}
