import { parseDay, PLAN_START, START, weekStart } from './dates';
import {
  baseHours,
  capacityFor,
  dayHours,
  JOB_WEEK,
  planWeek,
  searching,
  weekHours,
  weeklyBlocks,
} from './hours';
import { SKILLS } from './plan.data';
import { blankState, type TrackState } from './state';
import { parkedSkills, planSkills, trackOf, weeklySkills } from './tracks';

const withPark = (park: TrackState['park']): TrackState => ({
  ...blankState(),
  park,
});
/** Every weekly skill parked: the learner has a job. */
const HIRED = { 40: 1, 41: 1, 42: 1 } as const;

describe('how a skill takes part', () => {
  it("is the plan's choice until the learner parks it or brings it back", () => {
    const state = withPark({ 17: 1, 24: 0, 40: 1, 14: 0 });
    expect([14, 17, 24, 25, 40, 41].map((n) => trackOf(state, n))).toEqual([
      'plan',
      'parked',
      'plan',
      'parked',
      'parked',
      'weekly',
    ]);
    const all = [
      ...planSkills(state),
      ...weeklySkills(state),
      ...parkedSkills(state),
    ].map((s) => s.n);
    expect(all.sort((a, b) => a - b)).toEqual(SKILLS.map((s) => s.n));
  });

  it('studies a skill brought back last, in the last phase', () => {
    const state = withPark({ 24: 0, 2: 0 });
    expect(
      planSkills(state)
        .map((s) => s.n)
        .slice(-3),
    ).toEqual([17, 2, 24]);
    expect(planSkills(state, 4).map((s) => s.n)).toContain(24);
    expect(planSkills(state, 1).map((s) => s.n)).toEqual([36, 14, 3]);
  });
});

describe("the plan's weeks", () => {
  it('grow a little at a time, with less in Ramadan and in a new job', () => {
    expect(
      [1, 4, 5, 6, 7, 8, 9, 10, 14, 15, 16, 17, 23, 24, 37].map(
        (w) => planWeek(w).total,
      ),
    ).toEqual([12, 12, 15, 18, 22, 25, 28, 15, 15, 25, 28, 30, 30, 10, 10]);
    for (let week = 1; week <= 40; week++) {
      const { total, search, building } = planWeek(week);
      expect(search + building).toBe(total);
      expect(building).toBeGreaterThan(0);
    }
    expect(planWeek(JOB_WEEK).search).toBe(0);
  });

  it('give no hours before the start or at a weekend', () => {
    expect(baseHours(START - 1)).toBe(0);
    expect(baseHours(PLAN_START)).toBeCloseTo(1.4);
    expect(baseHours(PLAN_START + 5)).toBe(0);
  });
});

describe("a learner's week", () => {
  it("is the plan's, their own for one week, or the same every week", () => {
    const state = blankState();
    expect(weekHours(state, 7, 4)).toEqual({
      total: 22,
      search: 7,
      building: 15,
    });
    state.set.ov['7'] = 30;
    expect(weekHours(state, 7, 4).building).toBe(23);
    state.set.same = true;
    state.set.wh = 20;
    expect(weekHours(state, 8, 4)).toEqual({
      total: 20,
      search: 7,
      building: 13,
    });
    // One week's own hours still count first.
    expect(weekHours(state, 7, 4).total).toBe(30);
  });

  it('never gives the search more than half', () => {
    const state = blankState();
    state.set.ov['8'] = 6;
    expect(weekHours(state, 8, 4)).toEqual({
      total: 6,
      search: 3,
      building: 3,
    });
    state.set.ov['8'] = 0;
    expect(weekHours(state, 8, 4)).toEqual({
      total: 0,
      search: 0,
      building: 0,
    });
  });

  it('gives the hours of a parked weekly skill to the plan', () => {
    // Applications are half of the weekly hours.
    expect(weekHours(withPark({ 42: 1 }), 8, 4)).toEqual({
      total: 25,
      search: 3.5,
      building: 21.5,
    });
    expect(weekHours(withPark(HIRED), 8, 4).building).toBe(25);
  });

  it('keeps the hours of a search that goes on, for the weeks behind only', () => {
    const state = blankState();
    expect(weekHours(state, JOB_WEEK, JOB_WEEK - 1).total).toBe(10);
    expect(weekHours(state, JOB_WEEK, JOB_WEEK)).toEqual(
      planWeek(JOB_WEEK - 1),
    );
    expect(weekHours(state, JOB_WEEK + 1, JOB_WEEK).total).toBe(10);
    expect(weekHours(withPark(HIRED), JOB_WEEK, JOB_WEEK).total).toBe(10);
  });

  it('spreads the hours over the study days', () => {
    const state = blankState();
    state.set.days = [0, 0, 0, 0, 0, 1, 1];
    const capacity = capacityFor(state, PLAN_START);
    expect(capacity(START - 1)).toBe(0);
    expect(capacity(PLAN_START)).toBe(0);
    expect(capacity(PLAN_START + 5)).toBe(3.5);
    state.set.days = [0, 0, 0, 0, 0, 0, 0];
    expect(capacityFor(state, PLAN_START)(PLAN_START)).toBe(0);
  });

  it("gives a day its share of the week, search included, or a day's rest", () => {
    const monday = weekStart(7);
    expect(dayHours(blankState(), monday, monday)).toEqual({
      total: 4.4,
      search: 1.4,
      building: 3,
    });
    expect(dayHours(blankState(), monday + 5, monday).total).toBe(0);
    expect(dayHours(blankState(), START - 7, monday).total).toBe(0);
  });

  it('shares the search out in quarter hours, with what was logged that week', () => {
    const state = blankState();
    state.logs = [
      { id: 'a', d: '2027-01-18', s: 40, h: 0.5, n: '', at: 1 },
      { id: 'b', d: '2027-01-24', s: 40, h: 0.5, n: '', at: 2 },
      { id: 'c', d: '2027-01-25', s: 40, h: 1, n: '', at: 3 },
      { id: 'd', d: '2027-01-20', s: 42, h: 2, n: '', at: 4 },
    ];
    expect(weekStart(7)).toBe(parseDay('2027-01-18'));
    expect(
      weeklyBlocks(state, 7, 7).map((b) => [b.skill.n, b.planned, b.logged]),
    ).toEqual([
      [40, 1.75, 1],
      [41, 1.75, 0],
      [42, 3.5, 2],
    ]);
    expect(searching(state)).toBe(true);
    expect(weeklyBlocks(withPark(HIRED), 7, 7)).toEqual([]);
    expect(searching(withPark(HIRED))).toBe(false);
  });
});
