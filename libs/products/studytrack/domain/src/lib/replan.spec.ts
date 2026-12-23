import {
  BASE_HOURS,
  isoDay,
  parseDay,
  START,
  TARGET_END,
  weekday,
} from './dates';
import { jobOdds } from './jobs';
import { studyLmFocus } from './library';
import { endStanding, gateStanding, lateness, trackModel } from './model';
import { SKILLS } from './plan.data';
import { hoursToEndBy, outlook, replanAt } from './replan';
import {
  blankState,
  normalizeReplan,
  normalizeState,
  parseBackup,
  type Replan,
  type TrackState,
} from './state';
import { applyParts, changedParts } from './sync';
import { baseHours, ORIGINAL_TARGETS, targetsOf } from './targets';

/** Wednesday of week 3: the learner started and fell behind. */
const TODAY = parseDay('2026-12-23');

function behind(): TrackState {
  const state = blankState();
  state.logs = [
    { id: 'a', d: '2026-12-09', s: 1, h: 2, n: '', at: 1 },
    { id: 'b', d: '2026-12-15', s: 1, h: 3.8, n: '', at: 2 },
    { id: 'c', d: '2026-12-23', s: 1, h: 1, n: '', at: 3 },
  ];
  return state;
}

function moved(state = behind(), today = TODAY, wh = 25): TrackState {
  const re = replanAt(state, today, wh);
  if (!re) throw new Error('no new dates');
  return { ...state, set: { ...state.set, wh }, re };
}

describe('the original targets', () => {
  it("are the plan's own dates and hours until they're moved", () => {
    const t = targetsOf(null, () => 0);
    expect(t).toBe(ORIGINAL_TARGETS);
    expect(t.gates.map(isoDay)).toEqual([
      '2027-01-31',
      '2027-04-11',
      '2027-05-16',
      '2027-08-22',
    ]);
    expect(t).toMatchObject({ since: START, moved: false, weeks: 37 });
    expect(t.plannedBy(START - 1)).toBe(0);
    expect(t.plannedBy(START)).toBe(5);
    // Friday, then the weekend.
    expect(t.plannedBy(START + 4)).toBe(25);
    expect(t.plannedBy(START + 6)).toBe(25);
    expect(t.plannedBy(TARGET_END)).toBe(BASE_HOURS);
    expect(t.plannedBy(TARGET_END + 100)).toBe(BASE_HOURS);
    let sum = 0;
    for (let d = START; d <= START + 200; d++) sum += baseHours(d);
    expect(t.plannedBy(START + 200)).toBe(sum);
  });
});

describe('recalculating the dates', () => {
  it('puts a late learner back on track, with every gate moved', () => {
    const before = trackModel(behind(), TODAY);
    expect(before.earned - before.expected).toBeLessThan(-50);

    const state = moved();
    const model = trackModel(state, TODAY);
    expect(model.targets.moved).toBe(true);
    expect(isoDay(model.targets.since)).toBe('2026-12-23');
    // The end date follows the planned hours again, and meets its target.
    expect(model.usesPace).toBe(false);
    expect(endStanding((model.end ?? 0) - model.targets.end).label).toBe(
      'On track',
    );
    model.targets.gates.forEach((gate, i) => {
      expect(weekday(gate)).toBe(6);
      expect(gate).toBeGreaterThan(ORIGINAL_TARGETS.gates[i]);
      expect(gateStanding((model.gates[i] ?? 0) - gate).label).toBe('On track');
    });
    // Nothing is owed from before; today's hour is ahead of yesterday.
    expect(model.earned - model.expected).toBeCloseTo(1);
  });

  it('leaves the logs, the finished skills and the first state alone', () => {
    const state = behind();
    const copy = structuredClone(state);
    replanAt(state, TODAY, 30);
    expect(state).toEqual(copy);
  });

  it('expects the new hours day by day, none on rest days', () => {
    const state = moved();
    const { plannedBy, end, hours, since } = trackModel(state, TODAY).targets;
    const total = SKILLS.reduce((sum, s) => sum + s.hours, 0);
    expect(hours).toBe(total);
    expect(plannedBy(since - 1)).toBeCloseTo(5.8);
    const saturday = parseDay('2027-01-02');
    expect(plannedBy(saturday)).toBeCloseTo(plannedBy(saturday - 1));
    expect(plannedBy(saturday + 1)).toBeCloseTo(plannedBy(saturday - 1));
    // Close to 25 h a week: a gate is rounded up to its Sunday.
    const week = plannedBy(saturday + 7) - plannedBy(saturday);
    expect(week).toBeGreaterThan(22);
    expect(week).toBeLessThanOrEqual(25.01);
    // The last week is the buffer.
    expect(plannedBy(end - 7)).toBeCloseTo(total);
    expect(plannedBy(end)).toBeCloseTo(total);
    for (let d = since; d <= end; d++)
      expect(plannedBy(d)).toBeGreaterThanOrEqual(plannedBy(d - 1));
  });

  it('says behind again when the new plan slips', () => {
    const state = moved();
    const later = trackModel(state, TODAY + 14);
    expect(later.earned - later.expected).toBeLessThan(-40);
    expect(later.usesPace).toBe(true);
    const late = later.end === null ? null : later.end - later.targets.end;
    expect(endStanding(late).label).toBe('Behind');
  });

  it('starts the 14-day pace again from that day', () => {
    const state = moved();
    expect(trackModel(state, TODAY + 6).pace).toBeNull();
    // 1 h on the day itself, over seven days.
    expect(trackModel(state, TODAY + 7).pace).toBeCloseTo(1 / 7);
  });

  it('follows the hours chosen, week by week settings and study days', () => {
    const end = (wh: number, state = behind()) =>
      replanAt(state, TODAY, wh)?.g[3] ?? '';
    expect(end(35) < end(25)).toBe(true);
    expect(end(15) > end(25)).toBe(true);
    const ramadan = behind();
    for (let w = 10; w <= 14; w++) ramadan.set.ov[w] = 0;
    expect(end(25, ramadan) > end(25)).toBe(true);
  });

  it('keeps the date of a phase already finished', () => {
    const state = behind();
    for (const s of SKILLS) if (s.phase === 1) state.done[s.n] = '2026-12-20';
    const re = replanAt(state, TODAY, 25) as Replan;
    expect(re.g[0]).toBe('2027-01-31');
    expect(re.p[0]).toBe(re.h);
    // Its old date doesn't hold phase 2 back: 25 h are due every week.
    const { plannedBy } = trackModel({ ...state, re }, TODAY).targets;
    expect(plannedBy(TODAY + 7) - plannedBy(TODAY)).toBeGreaterThan(22);
    expect(re.g[3] < '2027-08-22').toBe(true);
    expect(normalizeReplan(re)).toEqual(re);
  });

  it('holds together when the last phase ends in the same week as phase 3', () => {
    const state = behind();
    for (const s of SKILLS)
      if (s.n !== 1 && s.n !== 22 && s.n !== 34) state.done[s.n] = '2026-12-20';
    state.est[1] = 7.8;
    state.est[22] = 1;
    state.est[34] = 1;
    const next = moved(state);
    const { targets } = trackModel(next, TODAY);
    expect(targets.plannedBy(targets.end)).toBeCloseTo(targets.hours);
    expect(normalizeReplan(next.re)).toEqual(next.re);
  });

  it('gives no dates when nothing is left or it would take over ten years', () => {
    const state = behind();
    expect(replanAt(state, TODAY, 1)).toBeNull();
    for (const s of SKILLS) state.done[s.n] = '2026-12-20';
    expect(replanAt(state, TODAY, 25)).toBeNull();
  });

  it('finds the fewest hours a week that keep a date', () => {
    const wh = hoursToEndBy(behind(), TODAY, TARGET_END) as number;
    expect(wh).toBeGreaterThan(25);
    expect((replanAt(behind(), TODAY, wh) as Replan).g[3] <= '2027-08-22').toBe(
      true,
    );
    expect(
      (replanAt(behind(), TODAY, wh - 1) as Replan).g[3] > '2027-08-22',
    ).toBe(true);
    expect(hoursToEndBy(behind(), TODAY, TODAY + 30)).toBeNull();
  });
});

describe('where the learner is heading', () => {
  it('gives a slow pace its real end, not "no hours logged"', () => {
    // 5.8 h over 14 days: 2.9 h a week, which ends in 2032.
    const state = behind();
    const model = trackModel(state, TODAY);
    expect(model.usesPace).toBe(true);
    expect(isoDay(model.end ?? 0).slice(0, 4)).toBe('2032');
    expect(lateness((model.end ?? 0) - TARGET_END)).toMatch(
      /^about \d years late$/,
    );
    const now = outlook(state, TODAY);
    expect(now.recent).toBeCloseTo((5.8 / 14) * 7);
    expect(now.endAtRecent).toBe(model.end);
    expect(now).toMatchObject({ planned: 25, endAtPlan: model.endAtPlan });
  });

  it('keeps counting the last 14 days after the dates were moved', () => {
    const state = moved();
    expect(trackModel(state, TODAY).pace).toBeNull();
    expect(outlook(state, TODAY).recent).toBeGreaterThan(0);
  });
});

describe('the moved dates elsewhere', () => {
  it('reach the job odds and the notes for StudyLM', () => {
    const state = moved();
    const model = trackModel(state, TODAY);
    const original = jobOdds(behind(), trackModel(behind(), TODAY));
    expect(jobOdds(state, model).moreApplications).toBeGreaterThan(
      original.moreApplications,
    );
    expect(studyLmFocus(behind(), 9)).toContain('to August 2027');
    expect(studyLmFocus(state, 9)).toContain('to September 2027');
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
