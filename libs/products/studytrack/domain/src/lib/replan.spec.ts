import {
  formatMonth,
  isoDay,
  parseDay,
  PLAN_START,
  TARGET_END,
  weekday,
} from './dates';
import { baseHours } from './hours';
import { jobOdds } from './jobs';
import { studyLmFocus } from './library';
import { endStanding, gateStanding, lateness, trackModel } from './model';
import { PLAN_VERSION, SKILLS } from './plan.data';
import {
  hoursToEndBy,
  JOB_HOURS,
  outlook,
  replanAt,
  withHours,
  withJob,
  withParked,
} from './replan';
import {
  blankState,
  normalizeReplan,
  normalizeState,
  parseBackup,
  type Replan,
  type TrackState,
} from './state';
import { applyParts, changedParts } from './sync';
import { PLAN_GATES, targetsOf } from './targets';

/** Wednesday of week 6, when nearly 20 hours are due. */
const TODAY = parseDay('2027-01-13');
/** The plan's hours for its own skills, all of them. */
const TOTAL = 410;

/** Ten hours done, two of them today. */
function behind(): TrackState {
  const state = blankState();
  state.logs = [
    { id: 'a', d: '2026-12-29', s: 36, h: 4, n: '', at: 1 },
    { id: 'b', d: '2027-01-06', s: 36, h: 4, n: '', at: 2 },
    { id: 'c', d: '2027-01-13', s: 36, h: 2, n: '', at: 3 },
  ];
  return state;
}

/** The dates moved to `today`: in the plan's own weeks, or at `wh` a week. */
function moved(
  wh: number | null = null,
  state = behind(),
  today = TODAY,
): TrackState {
  const re = replanAt(state, today, wh);
  if (!re) throw new Error('no new dates');
  return { ...withHours(state, wh), re };
}

const finish = (state: TrackState, keep: (n: number) => boolean) => {
  for (const s of SKILLS) if (!keep(s.n)) state.done[s.n] = '2027-01-10';
  return state;
};

describe("the plan's own targets", () => {
  it('are in force until they are moved', () => {
    const t = targetsOf(blankState(), () => 0);
    expect(t.gates).toEqual(PLAN_GATES);
    expect(t.gates.map(isoDay)).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-05-16',
      '2027-08-22',
    ]);
    expect(t).toMatchObject({
      since: PLAN_START,
      end: TARGET_END,
      moved: false,
      weeks: 37,
      hours: TOTAL,
    });
  });

  it("ask for hours day by day, as the plan's weeks hold them", () => {
    const { plannedBy } = targetsOf(blankState(), () => 0);
    expect(plannedBy(PLAN_START - 1)).toBe(0);
    // Phase 1 needs 120 of the 134 hours its weeks hold.
    expect(plannedBy(PLAN_START)).toBeCloseTo(
      (baseHours(PLAN_START) * 120) / 134,
    );
    // Friday, then the weekend.
    expect(plannedBy(PLAN_START + 6)).toBeCloseTo(plannedBy(PLAN_START + 4));
    expect(plannedBy(PLAN_GATES[0])).toBeCloseTo(120);
    expect(plannedBy(PLAN_GATES[1])).toBeCloseTo(195);
    expect(plannedBy(PLAN_GATES[2])).toBeCloseTo(290);
    // The last week is for catching up.
    expect(plannedBy(TARGET_END - 7)).toBeCloseTo(TOTAL);
    expect(plannedBy(TARGET_END + 100)).toBeCloseTo(TOTAL);
  });

  it('follow what the learner parked', () => {
    const state = { ...blankState(), park: { 17: 1, 11: 0 } as const };
    // #17 has 10 hours, #11 has 35 and comes back in the last phase.
    expect(targetsOf(state, () => 0).hours).toBe(TOTAL - 10 + 35);
    expect(targetsOf(state, () => 0).plannedBy(PLAN_GATES[2])).toBeCloseTo(290);
  });

  it('come back when the moved dates were for another plan', () => {
    const state = moved();
    expect(targetsOf(state, () => 1).moved).toBe(true);
    const older = { ...(state.re as Replan) };
    delete older.v;
    expect(targetsOf({ ...state, re: older }, () => 1).moved).toBe(false);
  });
});

describe('recalculating the dates', () => {
  it('puts a late learner back on track, with every gate still ahead', () => {
    const before = trackModel(behind(), TODAY);
    expect(before.earned - before.expected).toBeLessThan(-5);

    const state = moved();
    const model = trackModel(state, TODAY);
    expect(state.re?.v).toBe(PLAN_VERSION);
    expect(model.targets.moved).toBe(true);
    expect(isoDay(model.targets.since)).toBe('2027-01-13');
    // The end date follows the planned hours again, and meets its target.
    expect(model.usesPace).toBe(false);
    expect(endStanding((model.end ?? 0) - model.targets.end).label).toBe(
      'On track',
    );
    model.targets.gates.forEach((gate, i) => {
      expect(weekday(gate)).toBe(6);
      expect(gateStanding((model.gates[i] ?? 0) - gate).label).toBe('On track');
    });
    // Nothing is owed from before; today's hours are ahead of yesterday.
    expect(model.earned - model.expected).toBeCloseTo(2);
  });

  it('leaves the logs, the finished skills and the first state alone', () => {
    const state = behind();
    const copy = structuredClone(state);
    replanAt(state, TODAY, 30);
    replanAt(state, TODAY, null);
    expect(state).toEqual(copy);
  });

  it('expects the new hours day by day, none on rest days', () => {
    // 25 h every week, 5 of them for the weekly skills until Ramadan ends.
    const state = moved(25);
    const { plannedBy, end, hours, since } = trackModel(state, TODAY).targets;
    expect(hours).toBe(TOTAL);
    expect(plannedBy(since - 1)).toBeCloseTo(8);
    const saturday = parseDay('2027-02-13');
    expect(plannedBy(saturday)).toBeCloseTo(plannedBy(saturday - 1));
    expect(plannedBy(saturday + 1)).toBeCloseTo(plannedBy(saturday - 1));
    // Close to 20 h a week: a gate is rounded up to its Sunday.
    const week = plannedBy(saturday + 7) - plannedBy(saturday);
    expect(week).toBeGreaterThan(17);
    expect(week).toBeLessThanOrEqual(20.01);
    // The last week is the buffer.
    expect(plannedBy(end - 7)).toBeCloseTo(TOTAL);
    expect(plannedBy(end)).toBeCloseTo(TOTAL);
    for (let d = since; d <= end; d++)
      expect(plannedBy(d)).toBeGreaterThanOrEqual(plannedBy(d - 1));
  });

  it('says behind again when the new plan slips', () => {
    const state = moved();
    const later = trackModel(state, TODAY + 14);
    expect(later.earned - later.expected).toBeLessThan(-20);
    expect(later.usesPace).toBe(true);
    const late = later.end === null ? null : later.end - later.targets.end;
    expect(endStanding(late).label).toBe('Behind');
  });

  it('starts the 14-day pace again from that day', () => {
    const state = moved();
    expect(trackModel(state, TODAY + 6).pace).toBeNull();
    // 2 h on the day itself, over seven days.
    expect(trackModel(state, TODAY + 7).pace).toBeCloseTo(2 / 7);
  });

  it('follows the hours chosen, week by week settings and study days', () => {
    const end = (wh: number | null, state = behind()) =>
      replanAt(state, TODAY, wh)?.g[3] ?? '';
    expect(end(35) < end(25)).toBe(true);
    expect(end(15) > end(25)).toBe(true);
    const rest = behind();
    for (let w = 10; w <= 14; w++) rest.set.ov[w] = 0;
    expect(end(null, rest) > end(null)).toBe(true);
    // The plan's own weeks, whatever number was saved before.
    const same = behind();
    same.set.wh = 60;
    same.set.same = true;
    expect(end(null, same)).toBe(end(null));
    expect(withHours(same, null).set.same).toBeUndefined();
  });

  it('keeps the date of a phase finished, unless the next one ends before', () => {
    const late = finish(behind(), (n) => ![36, 14, 3].includes(n));
    const slow = replanAt(late, TODAY, 10) as Replan;
    expect(slow.g[0]).toBe('2027-03-14');
    expect(slow.g[1] > '2027-03-14').toBe(true);

    const state = finish(behind(), (n) => ![36, 14, 3].includes(n));
    const re = replanAt(state, TODAY, 25) as Replan;
    expect(re.p[0]).toBe(re.h);
    // Finished two months early, its date doesn't hold phase 2 back: the
    // hours are due every week.
    expect(re.g[0]).toBe(re.g[1]);
    expect(re.g[1] < '2027-03-14').toBe(true);
    const { plannedBy } = trackModel(
      { ...moved(25, state), re },
      TODAY,
    ).targets;
    expect(plannedBy(TODAY + 7) - plannedBy(TODAY)).toBeGreaterThan(15);
    expect(re.g[3] < '2027-08-22').toBe(true);
    expect(normalizeReplan(re)).toEqual(re);
  });

  it('holds together when the last phase ends in the same week as phase 3', () => {
    const state = finish(behind(), (n) => [36, 35, 17].includes(n));
    state.est[36] = 12;
    state.est[35] = 1;
    state.est[17] = 1;
    const next = moved(null, state);
    const { targets } = trackModel(next, TODAY);
    expect(targets.plannedBy(targets.end)).toBeCloseTo(targets.hours);
    expect(normalizeReplan(next.re)).toEqual(next.re);
  });

  it('gives no dates when nothing is left or it would take over ten years', () => {
    const slow = behind();
    slow.est[14] = 400;
    slow.est[1] = 400;
    expect(replanAt(slow, TODAY, 1)).toBeNull();
    const none = finish(behind(), () => false);
    expect(replanAt(none, TODAY, 25)).toBeNull();
  });

  it('finds the fewest hours a week that keep a date', () => {
    const wh = hoursToEndBy(behind(), TODAY, TARGET_END) as number;
    const end = (hours: number) =>
      (replanAt(behind(), TODAY, hours) as Replan).g[3];
    expect(end(wh) <= '2027-08-22').toBe(true);
    expect(end(wh - 1) > '2027-08-22').toBe(true);
    expect(hoursToEndBy(behind(), TODAY, TODAY + 30)).toBeNull();
  });
});

describe('parking a skill', () => {
  it('leaves its number out of the park list when that is the plan', () => {
    const state = blankState();
    expect(withParked(state, 17, true).park).toEqual({ 17: 1 });
    expect(withParked(withParked(state, 17, true), 17, false).park).toEqual({});
    expect(withParked(state, 11, false).park).toEqual({ 11: 0 });
    expect(withParked(withParked(state, 11, false), 11, true).park).toEqual({});
    expect(withParked(state, 40, true).park).toEqual({ 40: 1 });
  });

  it('takes its hours out of moved dates, and puts them back', () => {
    const state = moved();
    const { targets } = trackModel(state, TODAY);
    // #1 has 30 hours in phase 3, none done.
    const without = withParked(state, 1, true);
    const after = trackModel(without, TODAY).targets;
    expect(after.gates).toEqual(targets.gates);
    expect(after.hours).toBeCloseTo(targets.hours - 30);
    expect(after.plannedBy(after.gates[1])).toBeCloseTo(
      targets.plannedBy(targets.gates[1]),
    );
    expect(after.plannedBy(after.gates[2])).toBeCloseTo(
      targets.plannedBy(targets.gates[2]) - 30,
    );
    expect(normalizeReplan(without.re)).toEqual(without.re);
    expect(withParked(without, 1, false).re).toEqual(state.re);
  });

  it("isn't behind for hours done on a skill parked since", () => {
    const state = behind();
    state.logs.push({ id: 'd', d: '2027-01-08', s: 35, h: 5, n: '', at: 4 });
    const gap = (s: TrackState) => {
      const model = trackModel(s, TODAY);
      return model.earned - model.expected;
    };
    const dated = moved(null, state);
    expect(gap(withParked(dated, 35, true))).toBeCloseTo(gap(dated));
  });

  it('changes no date when a weekly skill is parked', () => {
    const state = moved();
    expect(withParked(state, 41, true).re).toBe(state.re);
  });
});

describe('getting the job', () => {
  it('ends the search, lowers the hours and counts the dates again', () => {
    const state = withJob(behind(), TODAY);
    expect(state.park).toEqual({ 40: 1, 41: 1, 42: 1 });
    expect(state.set).toMatchObject({ wh: JOB_HOURS, same: true });
    const model = trackModel(state, TODAY);
    expect(model.targets.moved).toBe(true);
    // All ten hours go to the plan's skills.
    expect(model.capacity(TODAY) * 5).toBeCloseTo(JOB_HOURS);
    expect(model.targets.end).toBeGreaterThan(TARGET_END);
    expect(jobOdds(state, model)).toMatchObject({
      moreApplications: 0,
      moreReferrals: 0,
    });
    expect(state.logs).toEqual(behind().logs);
  });

  it('keeps the dates when nothing is left to study', () => {
    const state = withJob(
      finish(behind(), () => false),
      TODAY,
    );
    expect(state.re).toBeNull();
    expect(state.park[42]).toBe(1);
  });
});

describe('where the learner is heading', () => {
  it('gives a slow pace its real end, not "no hours logged"', () => {
    const state = behind();
    const model = trackModel(state, TODAY);
    expect(model.usesPace).toBe(true);
    expect(model.share).toBeLessThan(0.3);
    expect(lateness((model.end ?? 0) - TARGET_END)).toMatch(
      /^about \d years late$/,
    );
    const now = outlook(state, TODAY);
    // 4 h in the 14 days before today.
    expect(now.recent).toBeCloseTo(2);
    expect(now.endAtRecent).toBe(model.end);
    expect(now.endAtPlan).toBe(model.endAtPlan);
  });

  it('tells the hours on the plan apart from everything logged', () => {
    const state = behind();
    const before = outlook(state, TODAY);
    expect(before.recentTotal).toBeCloseTo(before.recent as number);
    // Two hours of French: the week was fuller, the plan no further.
    state.logs.push({
      id: 'fr',
      d: isoDay(TODAY - 1),
      s: 40,
      h: 2,
      n: '',
      at: 1,
    });
    const after = outlook(state, TODAY);
    expect(after.recent).toBe(before.recent);
    expect(after.recentTotal).toBeCloseTo((before.recentTotal as number) + 1);
  });

  it('keeps counting the last 14 days after the dates were moved', () => {
    const state = moved();
    expect(trackModel(state, TODAY).pace).toBeNull();
    expect(outlook(state, TODAY).recent).toBeGreaterThan(0);
  });
});

describe('the moved dates elsewhere', () => {
  it('reach the job odds and the notes for StudyLM', () => {
    const state = moved(12);
    const model = trackModel(state, TODAY);
    expect(model.targets.gates[2]).toBeGreaterThan(PLAN_GATES[2]);
    const original = jobOdds(behind(), trackModel(behind(), TODAY));
    expect(jobOdds(state, model).moreApplications).toBeGreaterThan(
      original.moreApplications,
    );
    expect(studyLmFocus(behind(), 17)).toContain('to August 2027');
    expect(model.targets.end).toBeGreaterThan(TARGET_END + 31);
    expect(studyLmFocus(state, 17)).toContain(
      `to ${formatMonth(model.targets.end, true)}`,
    );
  });

  it('sync as one record, and going back deletes it', () => {
    const before = behind();
    const after = moved();
    expect(changedParts(before, after)).toEqual([
      { kind: 'replan', key: 'me', data: after.re },
    ]);
    const other = applyParts(before, changedParts(before, after));
    expect(other.re).toEqual(after.re);
    const back = changedParts(after, { ...after, re: null });
    expect(back).toEqual([{ kind: 'replan', key: 'me', deleted: true }]);
    expect(applyParts(other, back).re).toBeNull();
  });

  it('take the hours with them to another device', () => {
    const before = behind();
    const after = moved(30);
    const other = applyParts(before, changedParts(before, after));
    expect(other.set).toMatchObject({ wh: 30, same: true });
    const back = moved(null, after);
    const again = applyParts(other, changedParts(after, back));
    expect(again.set.same).toBeUndefined();
  });

  it('survive a backup, and older backups restore without them', () => {
    const state = moved();
    expect(parseBackup(JSON.stringify(state))?.re).toEqual(state.re);
    const older: Partial<TrackState> = behind();
    delete older.re;
    expect(normalizeState(older).re).toBeNull();
  });

  it('are dropped when they make no sense', () => {
    const good = moved().re as Replan;
    expect(normalizeReplan(good)).toEqual(good);
    for (const bad of [
      null,
      'soon',
      { ...good, d: '2026-02-31' },
      { ...good, h: -1 },
      { ...good, h: Number.NaN },
      { ...good, g: good.g.slice(1) },
      { ...good, g: [...good.g].reverse() },
      { ...good, p: [...good.p].reverse() },
      { ...good, p: ['a', 'b', 'c', 'd'] },
      { ...good, d: '2030-01-01' },
    ]) {
      expect(normalizeReplan(bad)).toBeNull();
    }
  });
});
