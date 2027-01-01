import { formatDay, isoDay, parseDay, plural, START } from './dates';
import { capacityFor } from './hours';
import {
  type GateCheck,
  type PhaseId,
  PHASES,
  type Skill,
  STUDY_ORDER,
} from './plan.data';
import { homeOf, phasesOf, type PlanPhase } from './phases';
import type { LogEntry, TrackState } from './state';
import { type Targets, targetsOf } from './targets';
import { allSkills, phaseOf, planSkills, skillOf, trackOf } from './tracks';

/** How far ahead an end date is looked for: ten years. */
const HORIZON_DAYS = 3660;

/** Hours of one skill on one day. */
export type Slot = readonly [skill: number, hours: number];

/** The remaining hours laid onto days, skill after skill. */
export interface Fill {
  /** Day number → the skills studied that day. */
  readonly alloc: Readonly<Record<number, readonly Slot[]>>;
  /** Skill → the day it finishes. */
  readonly end: Readonly<Record<number, number>>;
  /** The last day of study, or null if it never ends. */
  readonly finish: number | null;
}

/**
 * Lays each skill's remaining hours onto the days from `today`, in the order
 * of `skills`, at `capacity` hours a day. `usedToday` is already logged today.
 */
export function fill(
  skills: readonly Skill[],
  remaining: Readonly<Record<number, number>>,
  capacity: (day: number) => number,
  today: number,
  usedToday: number,
): Fill {
  const alloc: Record<number, Slot[]> = {};
  const end: Record<number, number> = {};
  const queue: [number, number][] = [];
  for (const s of skills) {
    if ((remaining[s.n] ?? 0) > 1e-9) queue.push([s.n, remaining[s.n]]);
  }
  let i = 0;
  let day = today;
  let guard = 0;
  let last: number | null = null;
  while (i < queue.length && guard < HORIZON_DAYS) {
    let room = capacity(day);
    if (day === today) room = Math.max(0, room - usedToday);
    while (room > 1e-9 && i < queue.length) {
      const hours = Math.min(room, queue[i][1]);
      (alloc[day] ??= []).push([queue[i][0], hours]);
      queue[i][1] -= hours;
      room -= hours;
      last = day;
      if (queue[i][1] <= 1e-9) {
        end[queue[i][0]] = day;
        i++;
      }
    }
    day++;
    guard++;
  }
  return { alloc, end, finish: i >= queue.length ? (last ?? today) : null };
}

/**
 * Where the learner stands, worked out from what they entered. Its totals,
 * dates and pace are about the skills studied in the plan; what is logged
 * on a weekly or a parked skill shows in `logged` only.
 */
export interface TrackModel {
  readonly today: number;
  readonly todayIso: string;
  /** The skills studied in the plan, in study order. */
  readonly skills: readonly Skill[];
  /** Hours logged by skill, every skill. */
  readonly logged: Readonly<Record<number, number>>;
  /** Each skill's estimate, every skill. */
  readonly estimate: Readonly<Record<number, number>>;
  /**
   * Hours each skill still needs (5 when over its estimate but not done); 0
   * for one that isn't studied in the plan.
   */
  readonly remaining: Readonly<Record<number, number>>;
  readonly loggedToday: number;
  readonly lastSevenDays: number;
  /** Hours the last seven days were planned to hold. */
  readonly plannedSevenDays: number;
  /** The dates in force: the plan's, or the learner's own (ADR-0058). */
  readonly targets: Targets;
  /**
   * Hours a day over the last 14 days, once 7 days were counted and some
   * study was planned in them. Moving the dates starts it again.
   */
  readonly pace: number | null;
  /** The part of the planned hours that is: 0.8 when 8 of 10 were done. */
  readonly share: number | null;
  readonly paceReady: boolean;
  readonly usesPace: boolean;
  /** Hours planned on a day for the plan's skills. */
  readonly capacity: (day: number) => number;
  readonly plan: Fill;
  readonly atPace: Fill | null;
  /** The fill the end date comes from. */
  readonly projection: Fill;
  /** The day the last skill was finished, once every one is. */
  readonly finishedOn: number | null;
  /** Last study day plus the buffer week, or null; `finishedOn` at the end. */
  readonly end: number | null;
  readonly endAtPlan: number | null;
  readonly endAtPace: number | null;
  /** Each gate's projected day, or null. */
  readonly gates: readonly (number | null)[];
  /** The same at the planned hours a week, whatever the end date uses. */
  readonly planGates: readonly (number | null)[];
  readonly totalEstimate: number;
  /** Plan hours done: logged up to each estimate, or all of a done skill. */
  readonly earned: number;
  readonly remainingTotal: number;
  /** Plan hours due by yesterday. */
  readonly expected: number;
  /** Plan hours done by each day since the start. */
  readonly series: readonly (readonly [day: number, hours: number])[];
  /** Hours a week needed to end on target, or null past it. */
  readonly neededPerWeek: number | null;
  /** The day each done skill was marked done. */
  readonly doneDay: Readonly<Record<number, number>>;
  readonly lastLogged: Readonly<Record<number, number>>;
}

export function estimateOf(state: TrackState, n: number): number {
  const value = state.est[n];
  return typeof value === 'number' && value >= 0
    ? value
    : skillOf(state, n).hours;
}

/** Hours planned from the day `from` up to, not including, `to`. */
function plannedBetween(
  capacity: (day: number) => number,
  from: number,
  to: number,
): number {
  let hours = 0;
  for (let day = from; day < to; day++) hours += capacity(day);
  return hours;
}

export function trackModel(state: TrackState, today: number): TrackModel {
  const logged: Record<number, number> = {};
  const lastLogged: Record<number, number> = {};
  const byDay: Record<number, LogEntry[]> = {};
  const doneDay: Record<number, number> = {};
  let loggedToday = 0;
  let lastSevenDays = 0;
  let lastFortnight = 0;
  const skills = planSkills(state);
  const inPlan = new Set(skills.map((s) => s.n));
  const capacity = capacityFor(state, today);
  const targets = targetsOf(state, capacity);
  const windowStart = Math.max(targets.since, today - 14);
  const windowDays = Math.max(0, today - windowStart);

  for (const log of state.logs) {
    const day = parseDay(log.d);
    logged[log.s] = (logged[log.s] ?? 0) + log.h;
    lastLogged[log.s] = Math.max(lastLogged[log.s] ?? -1e9, day);
    if (!inPlan.has(log.s)) continue;
    if (day === today) loggedToday += log.h;
    if (day > today - 7 && day <= today) lastSevenDays += log.h;
    if (day >= windowStart && day < today) lastFortnight += log.h;
    (byDay[Math.max(day, START)] ??= []).push(log);
  }

  const estimate: Record<number, number> = {};
  const remaining: Record<number, number> = {};
  let totalEstimate = 0;
  let earned = 0;
  let remainingTotal = 0;
  for (const s of allSkills(state)) {
    const e = estimateOf(state, s.n);
    const l = logged[s.n] ?? 0;
    estimate[s.n] = e;
    const done = state.done[s.n];
    if (done) doneDay[s.n] = parseDay(done);
    if (!inPlan.has(s.n)) {
      remaining[s.n] = 0;
      continue;
    }
    totalEstimate += e;
    if (done) {
      remaining[s.n] = 0;
      earned += e;
    } else {
      remaining[s.n] = e - l > 0 ? e - l : 5;
      earned += Math.min(l, e);
    }
    remainingTotal += remaining[s.n];
  }

  const plan = fill(skills, remaining, capacity, today, loggedToday);
  // The plan's weeks aren't alike, so the pace is read as a share of them:
  // 8 hours done of 10 planned is 8 in 10 of every week to come. Above the
  // plan it goes as far as the hours really done, no further.
  const planned = plannedBetween(capacity, windowStart, today);
  const paceReady = windowDays >= 7 && planned > 0;
  const pace = paceReady ? lastFortnight / windowDays : null;
  const share = paceReady ? lastFortnight / planned : null;
  const studyDays = state.set.days.filter(Boolean).length;
  const paced = (day: number) => {
    const hours = capacity(day);
    if (share === null || pace === null || hours === 0) return 0;
    if (share <= 1) return hours * share;
    return Math.max(hours, Math.min(hours * share, (pace * 7) / studyDays));
  };
  const atPace = paceReady
    ? fill(skills, remaining, paced, today, loggedToday)
    : null;
  const usesPace = state.set.mode === 'plan' ? false : paceReady;
  // Every skill finished: the end is that day, no longer a forecast.
  const finishedOn =
    skills.length && remainingTotal === 0
      ? Math.max(...skills.map((s) => doneDay[s.n]))
      : null;
  const endOf = (f: Fill | null) =>
    finishedOn ?? (f && f.finish !== null ? f.finish + 7 : null);
  const endAtPlan = endOf(plan);
  const endAtPace = endOf(atPace);
  const projection = usesPace && atPace ? atPace : plan;

  const gatesOf = (f: Fill): (number | null)[] => {
    const days: (number | null)[] = [];
    phasesOf(state).forEach((phase, i) => {
      const inPhase = skills.filter((s) => s.phase === phase.n);
      // Every skill of a phase parked: its gate comes with the one before.
      let day = inPhase.length ? -1e9 : i ? days[i - 1] : today;
      for (const s of inPhase) {
        const end =
          remaining[s.n] > 0
            ? f.end[s.n]
            : (doneDay[s.n] ?? lastLogged[s.n] ?? today);
        day = day === null || end === undefined ? null : Math.max(day, end);
      }
      days.push(day);
    });
    // The catch-up week, before the last gate.
    const last = days.length - 1;
    const buffer = finishedOn === null ? 7 : 0;
    return days.map((day, i) =>
      day !== null && i === last ? day + buffer : day,
    );
  };
  const planGates = gatesOf(plan);

  const series: [number, number][] = [];
  const cumulative: Record<number, number> = {};
  for (let d = START; d <= today; d++) {
    for (const log of byDay[d] ?? []) {
      cumulative[log.s] = (cumulative[log.s] ?? 0) + log.h;
    }
    let done = 0;
    for (const s of skills) {
      done +=
        doneDay[s.n] !== undefined && doneDay[s.n] <= d
          ? estimate[s.n]
          : Math.min(cumulative[s.n] ?? 0, estimate[s.n]);
    }
    series.push([d, done]);
  }

  const weeksLeft = (targets.end - 7 - today + 1) / 7;
  return {
    today,
    todayIso: isoDay(today),
    skills,
    logged,
    estimate,
    remaining,
    loggedToday,
    lastSevenDays,
    plannedSevenDays: plannedBetween(capacity, today - 6, today + 1),
    targets,
    pace,
    share,
    paceReady,
    usesPace,
    capacity,
    plan,
    atPace,
    projection,
    finishedOn,
    end: usesPace ? endAtPace : endAtPlan,
    endAtPlan,
    endAtPace,
    gates: projection === plan ? planGates : gatesOf(projection),
    planGates,
    totalEstimate,
    earned,
    remainingTotal,
    expected: targets.plannedBy(today - 1),
    series,
    neededPerWeek: weeksLeft > 0 ? remainingTotal / weeksLeft : null,
    doneDay,
    lastLogged,
  };
}

export type Tone = 'ok' | 'warn' | 'bad';
export interface Standing {
  readonly tone: Tone;
  readonly label: 'On track' | 'At risk' | 'Behind' | 'Finished';
}

const ON_TRACK: Standing = { tone: 'ok', label: 'On track' };
const AT_RISK: Standing = { tone: 'warn', label: 'At risk' };
const BEHIND: Standing = { tone: 'bad', label: 'Behind' };
const FINISHED: Standing = { tone: 'ok', label: 'Finished' };

/** The end date's standing, from its days after the target (null: none). */
export function endStanding(daysLate: number | null): Standing {
  if (daysLate === null) return BEHIND;
  if (daysLate <= 0) return ON_TRACK;
  return daysLate <= 14 ? AT_RISK : BEHIND;
}

/** The whole plan's: its end against the target, or finished. */
export function planStanding(model: TrackModel): Standing {
  if (model.finishedOn !== null) return FINISHED;
  return endStanding(model.end === null ? null : model.end - model.targets.end);
}

/** A gate's: up to 3 days late is still on track (the buffer week). */
export function gateStanding(daysLate: number | null): Standing {
  if (daysLate === null) return BEHIND;
  if (daysLate <= 3) return ON_TRACK;
  return daysLate <= 14 ? AT_RISK : BEHIND;
}

/** `3 days early`, `on the target date`, `about 4 months late`. */
export function lateness(daysLate: number | null): string {
  if (daysLate === null) return 'no date yet';
  if (daysLate === 0) return 'on the target date';
  return `${span(Math.abs(daysLate))} ${daysLate < 0 ? 'early' : 'late'}`;
}

/** Why there is no end date: nothing logged, or too slow to say. */
export function whyNoEnd(model: TrackModel): string {
  if (!model.usesPace || model.pace) return 'over ten years away';
  const { since, moved } = model.targets;
  return moved && since > model.today - 14
    ? `no hours logged since ${formatDay(since)}`
    : 'no hours logged in the last two weeks';
}

/** `5 days`, `about 4 months`, `about 3 years`: only as exact as it helps. */
export function span(days: number): string {
  if (days <= 60) return plural(days, 'day');
  if (days < 730) return `about ${plural(Math.round(days / 30.4), 'month')}`;
  return `about ${plural(Math.round(days / 365.25), 'year')}`;
}

/** The first skill with hours left, or null when every one is done. */
export function currentSkill(model: TrackModel): number | null {
  return model.skills.find((s) => model.remaining[s.n] > 0)?.n ?? null;
}

/** The skill a form starts on: the one to study now, or the plan's first. */
export function startSkill(model: TrackModel): number {
  return currentSkill(model) ?? (model.skills[0] ?? STUDY_ORDER[0]).n;
}

/** The day each skill still ahead gets its first planned hours. */
export function firstDays(model: TrackModel): Record<number, number> {
  const first: Record<number, number> = {};
  const days = Object.keys(model.plan.alloc)
    .map(Number)
    .sort((a, b) => a - b);
  for (const day of days) {
    for (const [n] of model.plan.alloc[day]) first[n] ??= day;
  }
  return first;
}

/** A check of a phase's gate, with the tick kept for it. */
export interface PhaseCheck extends GateCheck {
  /** What its tick is kept by: the phase it was written for, and its index. */
  readonly id: string;
  readonly done: boolean;
  /** Its skill is parked; shown because it was ticked. */
  readonly parked: boolean;
  /** The learner took it out (ADR-0076); shown because it was ticked. */
  readonly off: boolean;
  /** The learner wrote it. */
  readonly own?: true;
}

/** Whether a gate still asks for a check, ticked or not. */
export const isAsked = (check: PhaseCheck): boolean =>
  !check.retired && !check.parked && !check.off;

/**
 * The checks of a phase's gate: those of the skills in it, wherever the plan
 * first had them, the phase's own, then those the learner wrote. One that
 * isn't asked for, because the plan or the learner dropped it or its skill
 * is parked, comes last, and only when it was ticked.
 */
export function gateChecks(
  state: TrackState,
  phase: Pick<PlanPhase, 'n'>,
): PhaseCheck[] {
  return checksOf(state, phase)
    .filter((check) => isAsked(check) || check.done)
    .sort((a, b) => Number(!isAsked(a)) - Number(!isAsked(b)));
}

/** The checks of a gate the learner can take out, or put back. */
export function checksToEdit(
  state: TrackState,
  phase: Pick<PlanPhase, 'n'>,
): PhaseCheck[] {
  return checksOf(state, phase).filter(
    (check) => !check.retired && !check.parked && !(check.own && check.off),
  );
}

/** Every check at a phase's gate, asked for or not. */
function checksOf(
  state: TrackState,
  phase: Pick<PlanPhase, 'n'>,
): PhaseCheck[] {
  const built = PHASES.flatMap((written) =>
    written.checks.map((check, i) => {
      const id = `${written.n}-${i}`;
      const { skill } = check;
      return {
        at: (skill === undefined
          ? homeOf(state, written.n)
          : phaseOf(state, skill)
        ).n,
        check: {
          ...check,
          id,
          done: !!state.gc[id],
          parked: skill !== undefined && trackOf(state, skill) === 'parked',
          off: state.off[id] === 1,
        },
      };
    }),
  );
  const own = Object.entries(state.ck).map(([id, check]) => ({
    at: homeOf(state, check.f).n,
    check: {
      text: check.t,
      id,
      done: !!check.d,
      parked: false,
      off: !!check.x,
      own: true as const,
    },
  }));
  return [...built, ...own]
    .filter(({ at }) => at === phase.n)
    .map(({ check }): PhaseCheck => check);
}

/** A gate's checks still asked for, and how many are ticked. */
export function gateCount(
  state: TrackState,
  phase: Pick<PlanPhase, 'n'>,
): { done: number; total: number } {
  const asked = gateChecks(state, phase).filter(isAsked);
  return { done: asked.filter((c) => c.done).length, total: asked.length };
}

/** Plan hours done in a phase, and its total. */
export function phaseHours(
  state: TrackState,
  model: TrackModel,
  phase: PhaseId,
): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const s of model.skills) {
    if (s.phase !== phase) continue;
    const e = model.estimate[s.n];
    total += e;
    done += state.done[s.n] ? e : Math.min(model.logged[s.n] ?? 0, e);
  }
  return { done, total };
}
