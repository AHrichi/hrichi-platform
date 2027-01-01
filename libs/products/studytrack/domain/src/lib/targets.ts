import { isoDay, parseDay, PLAN_START, weekOf } from './dates';
import { baseHours } from './hours';
import { type PhaseId, PHASES, PLAN_VERSION, type Skill } from './plan.data';
import { phasesOf } from './phases';
import type { Replan, TrackState } from './state';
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
  /** Each gate's target day, in the order of the phases. */
  readonly gates: readonly number[];
  /** The last gate, the catch-up week included. */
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

/** The hours due by each phase's gate, for the skills in the plan now. */
export function planDue(state: TrackState): number[] {
  const skills = planSkills(state);
  let due = 0;
  return phasesOf(state).map((phase) => {
    for (const s of skills) {
      if (s.phase === phase.n) due += dueHours(state, s);
    }
    return due;
  });
}

/** A phase's gate: its day, and the plan hours due by then. */
export interface GateDue {
  readonly n: PhaseId;
  readonly day: number;
  readonly due: number;
}

/**
 * The gates in force, one for each phase, in order. Dates come from records
 * of their own (ADR-0076), so a phase can be here before its date, or after
 * a version that keeps none for it: it then shares the next gate's, or the
 * one before when it is the last. Whatever arrives, the days and the hours
 * only grow.
 */
export function gatesDue(state: TrackState): GateDue[] {
  const phases = phasesOf(state);
  const { re } = state;
  const mine = re?.v === PLAN_VERSION ? re : null;
  const planned = planDue(state);
  const known = new Map<PhaseId, { day: number; due: number }>();
  PHASES.forEach((phase, i) => {
    known.set(
      phase.n,
      mine
        ? { day: parseDay(mine.g[i]), due: mine.p[i] }
        : { day: PLAN_GATES[i], due: 0 },
    );
  });
  for (const { f, g, p } of mine?.x ?? [])
    known.set(f, { day: parseDay(g), due: p });
  let day = -Infinity;
  let due = 0;
  return phases.map(({ n }, i) => {
    const own = known.get(n);
    const next = phases.slice(i + 1).find((p) => known.has(p.n));
    day = Math.max(day, own?.day ?? (next && known.get(next.n)?.day) ?? day);
    if (day === -Infinity) day = PLAN_END;
    if (!mine) due = planned[i];
    else if (own) due = Math.max(due, own.due);
    else {
      const added = planned[i] - (planned[i - 1] ?? 0);
      const most = next && known.get(next.n)?.due;
      due = Math.max(due, Math.min(due + added, most ?? Infinity));
    }
    return { n, day, due };
  });
}

/**
 * Dates as they are kept: `g` and `p` for the plan's four phases, and every
 * phase in `x` once they are others. A version that knows only four reads
 * the nearest to it, always in order.
 */
export function keptDates(
  gates: readonly GateDue[],
): Pick<Replan, 'g' | 'p' | 'x'> {
  const same =
    gates.length === PHASES.length &&
    gates.every((gate, i) => gate.n === PHASES[i].n);
  if (same) {
    return {
      g: gates.map((gate) => isoDay(gate.day)),
      p: gates.map((gate) => gate.due),
    };
  }
  let last = gates[0];
  const four = PHASES.map((phase, i) => {
    // The last of the four is the end, whichever phase it is now.
    const gate =
      i === PHASES.length - 1
        ? gates[gates.length - 1]
        : gates.find((g) => g.n === phase.n);
    if (gate && gate.day >= last.day && gate.due >= last.due) last = gate;
    return last;
  });
  return {
    g: four.map((gate) => isoDay(gate.day)),
    p: four.map((gate) => gate.due),
    x: gates.map(({ n, day, due }) => ({ f: n, g: isoDay(day), p: due })),
  };
}

/**
 * Runs the hours due through the gates; between two gates they fall on the
 * days with `capacity`, so a rest day never puts the learner behind.
 */
function through(dates: Dates, capacity: (day: number) => number): Targets {
  const { since, moved, byHand, gates, before, due } = dates;
  const end = gates[gates.length - 1];
  // The last study day is a week before the last gate, the catch-up week, so
  // a short last phase can end with the one before. A gate that adds no
  // hours was finished before: its date shapes nothing.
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
  const gates = gatesDue(state);
  const days = gates.map((gate) => gate.day);
  const due = gates.map((gate) => gate.due);
  if (re?.v !== PLAN_VERSION) {
    return through(
      {
        since: PLAN_START,
        moved: false,
        byHand: false,
        gates: days,
        before: 0,
        due,
      },
      baseHours,
    );
  }
  return through(
    {
      since: parseDay(re.d),
      moved: true,
      byHand: re.hand === true,
      gates: days,
      before: re.h,
      due,
    },
    capacity,
  );
}
