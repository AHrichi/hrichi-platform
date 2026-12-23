import {
  formatDay,
  isoDay,
  parseDay,
  plural,
  START,
  weekday,
  weekOf,
} from './dates';
import { PHASES, SKILLS, STUDY_ORDER } from './plan.data';
import type { LogEntry, TrackState } from './state';
import { type Targets, targetsOf } from './targets';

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
 * Lays each skill's remaining hours onto the days from `today`, in study
 * order (STUDY_ORDER), at `capacity` hours a day. `usedToday` is already logged today.
 */
export function fill(
  remaining: Readonly<Record<number, number>>,
  capacity: (day: number) => number,
  today: number,
  usedToday: number,
): Fill {
  const alloc: Record<number, Slot[]> = {};
  const end: Record<number, number> = {};
  const queue: [number, number][] = [];
  for (const s of STUDY_ORDER) {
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

/** Where the learner stands, worked out from what they entered. */
export interface TrackModel {
  readonly today: number;
  readonly todayIso: string;
  /** Hours logged by skill. */
  readonly logged: Readonly<Record<number, number>>;
  /** Each skill's estimate. */
  readonly estimate: Readonly<Record<number, number>>;
  /** Hours each skill still needs (5 when over its estimate but not done). */
  readonly remaining: Readonly<Record<number, number>>;
  readonly totalLogged: number;
  readonly loggedToday: number;
  readonly lastSevenDays: number;
  /** The dates in force: the plan's, or the learner's own (ADR-0058). */
  readonly targets: Targets;
  /**
   * Hours a day over the last 14 days, once there are 7 days of data.
   * Moving the dates starts it again.
   */
  readonly pace: number | null;
  readonly paceReady: boolean;
  readonly usesPace: boolean;
  /** Hours planned on a day, by the settings. */
  readonly capacity: (day: number) => number;
  readonly plan: Fill;
  readonly atPace: Fill | null;
  /** The fill the end date comes from. */
  readonly projection: Fill;
  /** Last study day plus the buffer week, or null. */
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
  return typeof value === 'number' && value >= 0 ? value : SKILLS[n - 1].hours;
}

/** Hours planned on a day: the week's hours spread over its study days. */
export function capacityFor(state: TrackState): (day: number) => number {
  const studyDays = state.set.days.filter(Boolean).length;
  return (day: number) => {
    if (day < START || !studyDays || !state.set.days[weekday(day)]) return 0;
    const week = state.set.ov[weekOf(day)];
    const hours = week !== undefined ? Number(week) : Number(state.set.wh);
    return Math.max(0, hours || 0) / studyDays;
  };
}

export function trackModel(state: TrackState, today: number): TrackModel {
  const logged: Record<number, number> = {};
  const lastLogged: Record<number, number> = {};
  const byDay: Record<number, LogEntry[]> = {};
  const doneDay: Record<number, number> = {};
  let totalLogged = 0;
  let loggedToday = 0;
  let lastSevenDays = 0;
  let lastFortnight = 0;
  const capacity = capacityFor(state);
  const targets = targetsOf(state.re, capacity);
  const windowStart = Math.max(targets.since, today - 14);
  const windowDays = Math.max(0, today - windowStart);

  for (const log of state.logs) {
    const day = parseDay(log.d);
    logged[log.s] = (logged[log.s] ?? 0) + log.h;
    totalLogged += log.h;
    lastLogged[log.s] = Math.max(lastLogged[log.s] ?? -1e9, day);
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
  for (const s of SKILLS) {
    const e = estimateOf(state, s.n);
    const l = logged[s.n] ?? 0;
    estimate[s.n] = e;
    totalEstimate += e;
    const done = state.done[s.n];
    if (done) {
      remaining[s.n] = 0;
      earned += e;
      doneDay[s.n] = parseDay(done);
    } else {
      remaining[s.n] = e - l > 0 ? e - l : 5;
      earned += Math.min(l, e);
    }
    remainingTotal += remaining[s.n];
  }

  const plan = fill(remaining, capacity, today, loggedToday);
  const paceReady = windowDays >= 7;
  const pace = paceReady ? lastFortnight / windowDays : null;
  const atPace =
    pace !== null
      ? fill(remaining, (d) => (d >= START ? pace : 0), today, loggedToday)
      : null;
  const usesPace = state.set.mode === 'plan' ? false : paceReady;
  const endOf = (f: Fill | null) =>
    f && f.finish !== null ? f.finish + 7 : null;
  const endAtPlan = endOf(plan);
  const endAtPace = endOf(atPace);
  const projection = usesPace && atPace ? atPace : plan;

  const gatesOf = (f: Fill) =>
    PHASES.map((phase) => {
      let latest = -1e9;
      for (const s of SKILLS) {
        if (s.phase !== phase.n) continue;
        if (remaining[s.n] > 0) {
          const e = f.end[s.n];
          if (e === undefined) return null;
          latest = Math.max(latest, e);
        } else {
          latest = Math.max(latest, doneDay[s.n] ?? lastLogged[s.n] ?? today);
        }
      }
      return phase.n === 4 ? latest + 7 : latest;
    });
  const planGates = gatesOf(plan);

  const series: [number, number][] = [];
  const cumulative: Record<number, number> = {};
  for (let d = START; d <= today; d++) {
    for (const log of byDay[d] ?? []) {
      cumulative[log.s] = (cumulative[log.s] ?? 0) + log.h;
    }
    let done = 0;
    for (const s of SKILLS) {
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
    logged,
    estimate,
    remaining,
    totalLogged,
    loggedToday,
    lastSevenDays,
    targets,
    pace,
    paceReady,
    usesPace,
    capacity,
    plan,
    atPace,
    projection,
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
  readonly label: 'On track' | 'At risk' | 'Behind';
}

const ON_TRACK: Standing = { tone: 'ok', label: 'On track' };
const AT_RISK: Standing = { tone: 'warn', label: 'At risk' };
const BEHIND: Standing = { tone: 'bad', label: 'Behind' };

/** The end date's standing, from its days after the target (null: none). */
export function endStanding(daysLate: number | null): Standing {
  if (daysLate === null) return BEHIND;
  if (daysLate <= 0) return ON_TRACK;
  return daysLate <= 14 ? AT_RISK : BEHIND;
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
  return STUDY_ORDER.find((s) => model.remaining[s.n] > 0)?.n ?? null;
}

/** Plan hours done in a phase, and its total. */
export function phaseHours(
  state: TrackState,
  model: TrackModel,
  phase: number,
): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const s of SKILLS) {
    if (s.phase !== phase) continue;
    const e = model.estimate[s.n];
    total += e;
    done += state.done[s.n] ? e : Math.min(model.logged[s.n] ?? 0, e);
  }
  return { done, total };
}
