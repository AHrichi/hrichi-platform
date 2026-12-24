import { parseDay, START, weekday, weekOf, weekStart } from './dates';
import { type Skill, SKILLS } from './plan.data';
import type { TrackState } from './state';
import { weeklySkills } from './tracks';

/** A week's hours, in whole or in parts of an hour. */
export interface WeekHours {
  readonly total: number;
  /** For the weekly skills: French, interviews, applications. */
  readonly search: number;
  /** What is left for the plan's skills. */
  readonly building: number;
}

/**
 * The plan's weeks: from which week, the hours in all, and the part of them
 * for the job search. They grow a little at a time.
 */
const PLAN_WEEKS: readonly (readonly [
  from: number,
  total: number,
  search: number,
])[] = [
  [1, 12, 5],
  [5, 15, 5],
  [6, 18, 5],
  [7, 22, 7],
  [8, 25, 7],
  [9, 28, 7],
  // Ramadan and Eid, 8 February to 14 March 2027.
  [10, 15, 5],
  [15, 25, 8],
  [16, 28, 8],
  [17, 30, 8],
  // In a job by then.
  [24, 10, 0],
];

/** The first week the plan counts on a job. */
export const JOB_WEEK = 24;

/** A plan week's own hours. */
export function planWeek(week: number): WeekHours {
  let row = PLAN_WEEKS[0];
  for (const next of PLAN_WEEKS) if (next[0] <= week) row = next;
  const [, total, search] = row;
  return { total, search, building: total - search };
}

/** The weekly skills' hours in a full week of the search. */
const FULL_SEARCH = SKILLS.filter((s) => s.track === 'weekly').reduce(
  (sum, s) => sum + s.hours,
  0,
);

/**
 * A week's hours for this learner: the plan's, or the ones they set. The
 * weekly skills take the plan's share of it, less for each one parked, and
 * never more than half. The plan counts on a job from week 24: a learner
 * who gets there still searching keeps the hours of the week before, up to
 * `thisWeek`, the week it is now.
 */
export function weekHours(
  state: TrackState,
  week: number,
  thisWeek: number,
): WeekHours {
  const live = weeklySkills(state).reduce((sum, s) => sum + s.hours, 0);
  const searching = live > 0 && week >= JOB_WEEK && week <= thisWeek;
  const plan = planWeek(searching ? JOB_WEEK - 1 : week);
  const total =
    state.set.ov[week] ?? (state.set.same ? state.set.wh : plan.total);
  const search = Math.min((plan.search * live) / FULL_SEARCH, total / 2);
  return { total, search, building: total - search };
}

/**
 * Hours for the plan's skills on a day: the week's, over its study days.
 * `today` is where the learner is.
 */
export function capacityFor(
  state: TrackState,
  today: number,
): (day: number) => number {
  const studyDays = state.set.days.filter(Boolean).length;
  const thisWeek = weekOf(today);
  const byWeek = new Map<number, number>();
  return (day: number) => {
    if (day < START || !studyDays || !state.set.days[weekday(day)]) return 0;
    const week = weekOf(day);
    let hours = byWeek.get(week);
    if (hours === undefined) {
      hours = weekHours(state, week, thisWeek).building / studyDays;
      byWeek.set(week, hours);
    }
    return hours;
  };
}

/** A day's share of its week, over the study days; nothing on a rest day. */
export function dayHours(
  state: TrackState,
  day: number,
  today: number,
): WeekHours {
  const studyDays = state.set.days.filter(Boolean).length;
  if (day < START || !studyDays || !state.set.days[weekday(day)]) {
    return { total: 0, search: 0, building: 0 };
  }
  const week = weekHours(state, weekOf(day), weekOf(today));
  return {
    total: week.total / studyDays,
    search: week.search / studyDays,
    building: week.building / studyDays,
  };
}

/** The plan's own hours on a day, over Monday to Friday. */
export function baseHours(day: number): number {
  if (day < START || weekday(day) > 4) return 0;
  return planWeek(weekOf(day)).building / 5;
}

/** One weekly skill in one week. */
export interface WeeklyBlock {
  readonly skill: Skill;
  readonly planned: number;
  readonly logged: number;
}

const toQuarter = (hours: number) => Math.round(hours * 4) / 4;

/** What a week holds beside the plan's skills, to the quarter hour. */
export function weeklyBlocks(
  state: TrackState,
  week: number,
  thisWeek: number,
): readonly WeeklyBlock[] {
  const skills = weeklySkills(state);
  const live = skills.reduce((sum, s) => sum + s.hours, 0);
  const { search } = weekHours(state, week, thisWeek);
  const start = weekStart(week);
  return skills.map((skill) => ({
    skill,
    planned: live ? toQuarter((search * skill.hours) / live) : 0,
    logged: state.logs.reduce((sum, log) => {
      const day = parseDay(log.d);
      return log.s === skill.n && day >= start && day < start + 7
        ? sum + log.h
        : sum;
    }, 0),
  }));
}

/** Whether the learner is still looking: a weekly skill isn't parked. */
export function searching(state: TrackState): boolean {
  return weeklySkills(state).length > 0;
}
