import { parseDay, PLAN_START, weekOf } from './dates';
import { baseHours } from './hours';
import { PHASES, PLAN_VERSION, type Skill } from './plan.data';
import type { TrackState } from './state';
import { planSkills } from './tracks';

/**
 * The dates the learner is held to: the plan's own, or the ones they moved
 * to where they are (ADR-0058).
 */
export interface Targets {
  /** The first day these dates count from. */
  readonly since: number;
  /** Whether the learner moved them. */
  readonly moved: boolean;
  /** They put gates on days of their own; nothing was counted again. */
  readonly byHand: boolean;
  /** Each gate's target day, phases 1 to 4. */
  readonly gates: readonly number[];
  /** Gate 4, the catch-up week included. */
  readonly end: number;
  /** Weeks from the plan's start to the end. */
  readonly weeks: number;
  /** Plan hours done at the end. */
  readonly hours: number;
  /** Plan hours due by the end of a day. */
  readonly plannedBy: (day: number) => number;
}

/** The plan's own gates, 14 March to 22 August 2027. */
export const PLAN_GATES: readonly number[] = PHASES.map((phase) =>
  parseDay(phase.gate),
);
/** The plan's own end. */
export const PLAN_END = PLAN_GATES[PLAN_GATES.length - 1];

/** Dates before the hours are laid onto the days between them. */
interface Dates {
  readonly since: number;
  readonly moved: boolean;
  readonly byHand: boolean;
  readonly gates: readonly number[];
  /** Hours done before `since`. */
  readonly before: number;
  /** Hours due by each gate. */
  readonly due: readonly number[];
}

/**
 * The hours a skill of the plan is due. One of the plan's own counts for the
 * hours the plan gave it, so raising an estimate asks for no more by a gate.
 * One the learner added or brought back was in no dates: its estimate is all
 * there is to go by.
 */
export function dueHours(state: TrackState, s: Skill): number {
  if (!s.own && s.track === 'plan') return s.hours;
  return state.est[s.n] ?? s.hours;
}

/** The hours due by each of the plan's gates, for the skills in it now. */
export function planDue(state: TrackState): number[] {
  return PHASES.map((phase) =>
    planSkills(state)
      .filter((s) => s.phase <= phase.n)
      .reduce((sum, s) => sum + dueHours(state, s), 0),
  );
}

/**
 * Runs the hours due through the gates; between two gates they fall on the
 * days with `capacity`, so a rest day never puts the learner behind.
 */
function through(dates: Dates, capacity: (day: number) => number): Targets {
  const { since, moved, byHand, gates, before, due } = dates;
  const end = gates[gates.length - 1];
  // The last study day is a week before Gate 4, the catch-up week, so a
  // short phase 4 can end with phase 3. A gate that adds no hours was
  // finished before: its date shapes nothing.
  const stops: { day: number; due: number }[] = [];
  gates.forEach((gate, i) => {
    // A date set by hand can be closer than that week.
    const day = Math.max(since, i === gates.length - 1 ? gate - 7 : gate);
    const last = stops[stops.length - 1];
    if (due[i] <= (last?.due ?? before)) return;
    if (last && day <= last.day) last.due = due[i];
    else stops.push({ day, due: due[i] });
  });
  const hours: number[] = [];
  let done = before;
  let from = since;
  for (const stop of stops) {
    const weights: number[] = [];
    for (let day = from; day <= stop.day; day++) weights.push(capacity(day));
    const total = weights.reduce((a, b) => a + b, 0);
    const owed = stop.due - done;
    for (const weight of weights) {
      done += owed * (total > 0 ? weight / total : 1 / weights.length);
      hours.push(done);
    }
    from = stop.day + 1;
  }
  return {
    since,
    moved,
    byHand,
    gates,
    end,
    weeks: weekOf(end),
    hours: due[due.length - 1],
    plannedBy: (day) => {
      const i = Math.min(day - since, hours.length - 1);
      return i < 0 ? before : hours[i];
    },
  };
}

/**
 * The targets in force: the learner's own dates if they recalculated them
 * for this plan, else the plan's.
 */
export function targetsOf(
  state: TrackState,
  capacity: (day: number) => number,
): Targets {
  const { re } = state;
  if (re?.v !== PLAN_VERSION) {
    return through(
      {
        since: PLAN_START,
        moved: false,
        byHand: false,
        gates: PLAN_GATES,
        before: 0,
        due: planDue(state),
      },
      baseHours,
    );
  }
  return through(
    {
      since: parseDay(re.d),
      moved: true,
      byHand: re.hand === true,
      gates: re.g.map(parseDay),
      before: re.h,
      due: re.p,
    },
    capacity,
  );
}
