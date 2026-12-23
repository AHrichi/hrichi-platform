import {
  BASE_HOURS,
  parseDay,
  START,
  TARGET_END,
  weekday,
  weekOf,
  WEEKS,
} from './dates';
import { PHASES } from './plan.data';
import type { Replan } from './state';

/** The plan's own hours on a day: 5 a weekday, 2 in week 24, none after. */
export function baseHours(day: number): number {
  const week = weekOf(day);
  if (day < START || week > WEEKS - 1 || weekday(day) > 4) return 0;
  return week === 24 ? 2 : 5;
}

/**
 * The dates the learner is held to: the plan's own, or the ones they moved
 * to where they are (ADR-0058).
 */
export interface Targets {
  /** The first day these dates count from. */
  readonly since: number;
  /** Whether the learner moved them. */
  readonly moved: boolean;
  /** Each gate's target day, phases 1 to 4. */
  readonly gates: readonly number[];
  /** Gate 4, buffer week included. */
  readonly end: number;
  /** Weeks from the plan's start to the end. */
  readonly weeks: number;
  /** Plan hours done at the end. */
  readonly hours: number;
  /** Plan hours due by the end of a day. */
  readonly plannedBy: (day: number) => number;
}

/** `hours[i]` is due by the end of day `from + i`; `before` until then. */
function running(from: number, hours: readonly number[], before: number) {
  return (day: number): number => {
    const i = Math.min(day - from, hours.length - 1);
    return i < 0 ? before : hours[i];
  };
}

function originalTargets(): Targets {
  const hours: number[] = [];
  let sum = 0;
  for (let day = START; day <= TARGET_END; day++) {
    sum += baseHours(day);
    hours.push(sum);
  }
  return {
    since: START,
    moved: false,
    gates: PHASES.map((phase) => parseDay(phase.gate)),
    end: TARGET_END,
    weeks: WEEKS,
    hours: BASE_HOURS,
    plannedBy: running(START, hours, 0),
  };
}

/** The plan as it was written: 7 December 2026 to 22 August 2027. */
export const ORIGINAL_TARGETS: Targets = originalTargets();

/**
 * The targets in force. Moved ones run through the hours due at each gate;
 * between two gates the hours fall on the days with `capacity`, so a rest
 * day never puts the learner behind.
 */
export function targetsOf(
  replan: Replan | null,
  capacity: (day: number) => number,
): Targets {
  if (!replan) return ORIGINAL_TARGETS;
  const since = parseDay(replan.d);
  const gates = replan.g.map(parseDay);
  const end = gates[gates.length - 1];
  // The hours due by each gate. The last study day is a week before Gate 4,
  // the buffer week, so a short phase 4 can end with phase 3. A gate that
  // adds no hours was finished before: its date shapes nothing.
  const stops: { day: number; due: number }[] = [];
  gates.forEach((gate, i) => {
    const day = i === gates.length - 1 ? gate - 7 : gate;
    const due = replan.p[i];
    const last = stops[stops.length - 1];
    if (due <= (last?.due ?? replan.h)) return;
    if (last && day <= last.day) last.due = due;
    else stops.push({ day, due });
  });
  const hours: number[] = [];
  let done = replan.h;
  let from = since;
  for (const stop of stops) {
    const weights: number[] = [];
    for (let day = from; day <= stop.day; day++) weights.push(capacity(day));
    const total = weights.reduce((a, b) => a + b, 0);
    const due = stop.due - done;
    for (const weight of weights) {
      done += due * (total > 0 ? weight / total : 1 / weights.length);
      hours.push(done);
    }
    from = stop.day + 1;
  }
  return {
    since,
    moved: true,
    gates,
    end,
    weeks: weekOf(end),
    hours: replan.p[replan.p.length - 1],
    plannedBy: running(since, hours, replan.h),
  };
}
