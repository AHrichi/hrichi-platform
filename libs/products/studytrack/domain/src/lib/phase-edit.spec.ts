import { isoDay, parseDay, PLAN_START } from './dates';
import {
  checksToEdit,
  gateChecks,
  gateCount,
  phaseHours,
  trackModel,
} from './model';
import {
  canRemovePhase,
  ownPhaseNumber,
  type PhaseEdit,
  phaseBefore,
  phaseGates,
  phaseTurn,
  withCheck,
  withoutPhase,
  withPhase,
  withPlanDates,
} from './phase-edit';
import { homeOf, phasesOf } from './phases';
import { isOwnPhase, OWN_PHASE_FIRST, PLAN_VERSION } from './plan.data';
import {
  FIRST,
  lastIn,
  planChanges,
  withBuiltPlan,
  withOwnSkill,
  withSkill,
} from './plan-edit';
import { hoursToEndBy, replanAt, replanDays, withParked } from './replan';
import {
  blankState,
  DATA_VERSION,
  normalizeState,
  type TrackState,
} from './state';
import { applyParts, changedParts, newerParts } from './sync';
import { gatesDue, PLAN_END } from './targets';
import { phaseOf, planSkills } from './tracks';

const TODAY = parseDay('2027-01-13');
const P = OWN_PHASE_FIRST + 5;
const Q = OWN_PHASE_FIRST + 9;

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const names = (state: TrackState) => phasesOf(state).map((p) => p.name);
const ids = (state: TrackState) => phasesOf(state).map((p) => p.n);
const order = (state: TrackState, n: number) =>
  planSkills(state, n).map((s) => s.n);
const days = (state: TrackState) =>
  trackModel(state, TODAY).targets.gates.map(isoDay);
const due = (state: TrackState) => gatesDue(state).map((g) => g.due);
/** A phase as it is, with what changes. */
const edit = (
  state: TrackState,
  n: number,
  change: Partial<PhaseEdit> = {},
): PhaseEdit => {
  const at = ids(state).indexOf(n);
  return {
    name: names(state)[at],
    after: phaseBefore(state, n),
    day: gatesDue(state)[at].day,
    later: false,
    ...change,
  };
};
const must = (state: TrackState | null): TrackState => {
  if (!state) throw new Error('refused');
  return state;
};
const change = (
  state: TrackState,
  n: number,
  what: Partial<PhaseEdit>,
): TrackState => must(withPhase(state, n, edit(state, n, what), TODAY));
/** "AI quality" between phases 3 and 4, with Evals and Azure in it. */
const added = (state = blankState(), what: Partial<PhaseEdit> = {}) =>
  must(
    withPhase(
      state,
      P,
      {
        name: 'AI quality',
        after: 3,
        day: parseDay('2027-06-13'),
        later: false,
        skills: [21, 35],
        ...what,
      },
      TODAY,
    ),
  );

describe('adding a phase', () => {
  it('puts it between two others, with its gate and its skills', () => {
    const before = blankState();
    before.logs = [{ id: 'a', d: '2027-01-05', s: 21, h: 3, n: '', at: 1 }];
    const after = added(before);
    expect(names(after)).toEqual([
      'Hireable core',
      'Proof',
      'AI edge',
      'AI quality',
      'Stronger in the job',
    ]);
    expect(phasesOf(after).map((p) => p.at)).toEqual([1, 2, 3, 4, 5]);
    expect(order(after, 3)).toEqual([1, 16]);
    expect(order(after, P)).toEqual([21, 35]);
    expect(days(after)).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-05-16',
      '2027-06-13',
      '2027-08-22',
    ]);
    // The hours due follow the skills; the end asks for the same.
    expect(due(before)).toEqual([120, 195, 290, 410]);
    expect(due(after)).toEqual([120, 195, 255, 290, 410]);
    expect(after.logs).toEqual(before.logs);
    const model = trackModel(after, TODAY);
    expect(phaseHours(after, model, P)).toEqual({ done: 3, total: 35 });
    expect(model.gates).toHaveLength(5);
    expect(model.totalEstimate).toBe(410);
    expect(model.targets.end).toBe(PLAN_END);
  });

  it('can be first or last, and the last one is the end', () => {
    const first = added(blankState(), {
      after: FIRST,
      day: parseDay('2027-02-01'),
      skills: [3],
    });
    expect(order(first, P)).toEqual([3]);
    expect(planSkills(first)[0].n).toBe(3);
    expect(days(first)[0]).toBe('2027-02-01');
    const last = added(blankState(), {
      after: 4,
      day: parseDay('2027-09-19'),
      skills: [17],
    });
    expect(planSkills(last).at(-1)?.n).toBe(17);
    expect(isoDay(trackModel(last, TODAY).targets.end)).toBe('2027-09-19');
    // The catch-up week goes before the last gate, and only there.
    const model = trackModel(last, TODAY);
    expect(model.planGates[4]).toBe((model.plan.finish as number) + 7);
    expect(model.planGates[3]).toBe(model.plan.end[20]);
  });

  it('suggests a day between the gates around it, or after the last', () => {
    const turn = phaseTurn(blankState(), null, 3, TODAY);
    expect([turn.at, isoDay(turn.gates[3])]).toEqual([4, '2027-07-04']);
    const end = phaseTurn(blankState(), null, 4, TODAY);
    expect([end.at, isoDay(end.gates[4])]).toEqual([5, '2027-09-19']);
    const start = phaseTurn(blankState(), null, FIRST, TODAY);
    expect([start.at, isoDay(start.gates[0])]).toEqual([1, '2027-02-12']);
  });

  it('refuses a day out of order, or takes the later gates along', () => {
    const at = (day: string, later = false) =>
      phaseGates(
        blankState(),
        null,
        { after: 3, day: parseDay(day), later },
        TODAY,
      );
    expect(at('2027-05-01').problem).toBe('before-last');
    expect(at('2027-08-23').problem).toBe('after-next');
    expect(at('2027-08-23', true).days?.map(isoDay)).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-05-16',
      '2027-08-23',
      '2027-10-11',
    ]);
    expect(
      withPhase(
        blankState(),
        P,
        { name: 'X', after: 3, day: parseDay('2027-05-01'), later: false },
        TODAY,
      ),
    ).toBeNull();
  });

  it("draws a number far from the plan's and not in use", () => {
    const state = added();
    const draws = [(P - OWN_PHASE_FIRST + 0.5) / 90_000, 0.5];
    const n = ownPhaseNumber(state, () => draws.shift() as number);
    expect(n).not.toBe(P);
    expect(isOwnPhase(n)).toBe(true);
  });

  it('gives its line a colour neither neighbour has', () => {
    const two = must(
      withPhase(
        added(),
        Q,
        { name: 'B', after: P, day: parseDay('2027-07-11'), later: false },
        TODAY,
      ),
    );
    const tones = phasesOf(two).map((p) => p.tone);
    tones.forEach((tone, i) => expect(tone).not.toBe(tones[i + 1]));
  });
});

describe('changing a phase', () => {
  it('renames it and keeps everything else, its dates too', () => {
    const state = change(blankState(), 3, { name: 'AI first' });
    expect(names(state)[2]).toBe('AI first');
    expect(state).toEqual({ ...blankState(), ph: { 3: { name: 'AI first' } } });
    // Its own name again: nothing of it to keep.
    expect(change(state, 3, { name: 'AI edge' })).toEqual(blankState());
  });

  it('moves its gate, like moving the gate alone', () => {
    const state = change(blankState(), 2, { day: parseDay('2027-04-18') });
    expect(state.re).toEqual({
      d: isoDay(PLAN_START),
      h: 0,
      g: ['2027-03-14', '2027-04-18', '2027-05-16', '2027-08-22'],
      p: [120, 195, 290, 410],
      v: PLAN_VERSION,
      hand: true,
    });
  });

  it('is studied earlier or later, and its number follows', () => {
    const day = parseDay('2027-06-13');
    const state = change(blankState(), 2, { after: 3, day });
    expect(names(state)).toEqual([
      'Hireable core',
      'AI edge',
      'Proof',
      'Stronger in the job',
    ]);
    expect(phaseOf(state, 4).at).toBe(3);
    expect(
      planSkills(state)
        .map((s) => s.n)
        .slice(3, 6),
    ).toEqual([1, 16, 21]);
    expect(due(state)).toEqual([120, 215, 290, 410]);
    const back = change(state, 2, {
      after: 1,
      day: parseDay('2027-04-11'),
    });
    expect(back.ph).toEqual({});
    expect(due(back)).toEqual([120, 195, 290, 410]);
  });

  it('never runs out of room between two phases', () => {
    let state = added();
    for (let i = 0; i < 80; i++) {
      const [, , c, d] = ids(state);
      const at = phaseTurn(state, d, phaseBefore(state, c), TODAY);
      state = change(state, d, {
        after: phaseBefore(state, c),
        day: at.gates[at.at - 1],
      });
      expect(ids(state)[2]).toBe(d);
    }
  });

  it('leaves a gate that has passed where it is', () => {
    const late = parseDay('2027-04-01');
    const state = withPhase(
      blankState(),
      1,
      edit(blankState(), 1, { name: 'Core' }),
      late,
    );
    expect(state && names(state)[0]).toBe('Core');
  });
});

describe('removing a phase', () => {
  const studied = (): TrackState => {
    const state = added();
    state.logs = [{ id: 'a', d: '2027-01-05', s: 21, h: 3, n: '', at: 1 }];
    state.done = { 35: '2027-01-08' };
    return state;
  };

  it('moves its skills on, in order, with all that is kept on them', () => {
    const later = withoutPhase(studied(), P, 4);
    expect(ids(later)).toEqual([1, 2, 3, 4]);
    expect(order(later, 4)).toEqual([21, 35, 39, 7, 19, 20, 17]);
    expect(days(later)).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-05-16',
      '2027-08-22',
    ]);
    expect(later.logs).toEqual(studied().logs);
    expect(later.done).toEqual(studied().done);
    expect(later.re?.x).toBeUndefined();
  });

  it('or back, and then the phase before it ends when it would have', () => {
    const sooner = withoutPhase(studied(), P, 3);
    expect(order(sooner, 3)).toEqual([1, 16, 21, 35]);
    expect(days(sooner)).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-06-13',
      '2027-08-22',
    ]);
    // Nothing of the phase is left, nor of the skills' stay in it.
    expect([sooner.ph, sooner.pos]).toEqual([{}, {}]);
  });

  it("works for the plan's own, the last one too", () => {
    const state = withoutPhase(blankState(), 4, 3);
    expect(ids(state)).toEqual([1, 2, 3]);
    expect(trackModel(state, TODAY).targets.end).toBe(PLAN_END);
    expect(trackModel(state, TODAY).totalEstimate).toBe(410);
    expect(due(state)).toEqual([120, 195, 410]);
    // A skill parked in it comes back where it went.
    expect(phaseOf(withParked(state, 11, false), 11).n).toBe(3);
    // And so does what was merged into one that goes in turn.
    const two = withoutPhase(state, 3, 2);
    expect(homeOf(two, 4).n).toBe(2);
    expect(order(two, 2)).toHaveLength(12);
  });

  it('keeps one phase at least', () => {
    let state = blankState();
    for (const n of [4, 3, 2]) state = withoutPhase(state, n, n - 1);
    expect(canRemovePhase(state)).toBe(false);
    expect(planSkills(state)).toHaveLength(15);
    // Two devices that each removed what the other kept.
    const none = {
      ...blankState(),
      ph: { 1: { x: 2 }, 2: { x: 1 }, 3: { x: 1 }, 4: { x: 1 } },
    };
    expect(ids(none)).toEqual([1, 2, 3, 4]);
    expect(homeOf({ ph: { 1: { x: 2 }, 2: { x: 1 } } }, 1).n).toBe(4);
  });
});

describe('the checks of a gate', () => {
  it('asks what the learner wrote, and keeps its tick', () => {
    let state = added(blankState(), { ask: ['Show the eval report', ' '] });
    const list = gateChecks(state, { n: P });
    expect(list.map((c) => c.text)).toEqual([
      'Sketch a system design aloud in 30 minutes and name its first failure',
      'Show the eval report',
    ]);
    const { id } = list[1];
    state = withCheck(state, id, '2027-01-13');
    expect(gateCount(state, { n: P })).toEqual({ done: 1, total: 2 });
    expect(gateCount(withCheck(state, id, null), { n: P }).done).toBe(0);
    // It goes with its phase, and where that goes.
    expect(
      gateChecks(withoutPhase(state, P, 4), { n: 4 }).map((c) => c.id),
    ).toContain(id);
    const gone = change(state, P, { drop: [id] });
    expect(gone.ck).toEqual({});
  });

  it("stops asking one of the plan's, and asks it again", () => {
    const ticked = withCheck(blankState(), '1-2', '2027-01-05');
    const state = change(ticked, 1, { drop: ['1-2', '1-0'] });
    expect(gateCount(state, { n: 1 })).toEqual({ done: 0, total: 2 });
    // Ticked, it stays in sight; not ticked, it is gone from the gate.
    const seen = gateChecks(state, { n: 1 }).map((c) => c.id);
    expect(seen).toEqual(['1-3', '1-4', '1-2']);
    expect(state.gc).toEqual(ticked.gc);
    expect(
      checksToEdit(state, { n: 1 })
        .filter((c) => c.off)
        .map((c) => c.id),
    ).toEqual(['1-0', '1-2']);
    const back = change(state, 1, { back: ['1-2', '1-0'] });
    expect(back.off).toEqual({});
  });

  it('asks nothing about a skill that is parked', () => {
    const checks = (state: TrackState) =>
      gateChecks(state, { n: 4 }).map((c) => c.id);
    expect(checks(blankState())).toContain('4-4');
    expect(checks(withParked(blankState(), 39, true))).not.toContain('4-4');
  });
});

describe('the dates with other phases', () => {
  it('are counted again for each of them', () => {
    const state = added();
    const re = replanAt(state, TODAY, null);
    const next = { ...state, re };
    expect(replanDays(state, re as NonNullable<typeof re>)).toHaveLength(5);
    expect(re?.x?.map((x) => x.f)).toEqual([1, 2, 3, P, 4]);
    expect(re?.g).toHaveLength(4);
    expect(due(next)).toEqual([120, 195, 255, 290, 410]);
    expect(hoursToEndBy(state, TODAY, PLAN_END)).toBe(
      hoursToEndBy(blankState(), TODAY, PLAN_END),
    );
    // And they follow a skill that changes phase.
    const moved = withSkill(next, 7, {
      phase: P,
      after: lastIn(next, P, null),
      hours: 40,
    });
    expect(due(moved)).toEqual([120, 195, 255, 330, 410]);
    expect(days(moved)).toEqual(days(next));
  });

  it('hold when a version that knows four phases writes them', () => {
    const state = added();
    const { x, ...four } = json(state.re) as NonNullable<TrackState['re']>;
    expect(x).toHaveLength(5);
    const read = { ...state, re: four };
    const got = gatesDue(read);
    expect(got.map((g) => g.n)).toEqual([1, 2, 3, P, 4]);
    got.forEach((gate, i) => {
      expect(gate.day).toBeGreaterThanOrEqual(got[i - 1]?.day ?? 0);
      expect(gate.due).toBeGreaterThanOrEqual(got[i - 1]?.due ?? 0);
    });
    expect(got[4]).toEqual({ n: 4, day: PLAN_END, due: 410 });
  });

  it("go back to the plan's, with a day for each phase added", () => {
    const state = added();
    const late = { ...state, re: replanAt(state, TODAY + 60, 5) };
    expect(days(late)[4] > '2028').toBe(true);
    const back = days(withPlanDates(late));
    // Its day no longer fits: halfway between the gates around it.
    expect(back).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-05-16',
      '2027-07-04',
      '2027-08-22',
    ]);
    // One that fits stays, and a plan with no other phases keeps no dates.
    expect(days(withPlanDates(state))).toEqual(days(state));
    expect(
      withPlanDates({ ...blankState(), re: replanAt(blankState(), TODAY, 5) })
        .re,
    ).toBeNull();
  });

  it('have a place for a phase whose date has not arrived', () => {
    const state = { ...added(), re: null };
    expect(days(state)).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-05-16',
      '2027-08-22',
      '2027-08-22',
    ]);
    expect(due(state)).toEqual([120, 195, 255, 290, 410]);
  });
});

describe('back to the built-in plan', () => {
  it('takes the phases and the checks with it, and no tick', () => {
    let state = added(blankState(), { ask: ['Ticked', 'Not ticked'] });
    state = withOwnSkill(state, 100_001, {
      name: 'Kafka',
      hours: 5,
      phase: P,
      after: FIRST,
    });
    const id = Object.keys(state.ck).find((k) => state.ck[k].t === 'Ticked');
    state = withCheck(state, id as string, '2027-01-12');
    state = change(state, 1, { name: 'Basics', drop: ['1-0'] });
    state = withoutPhase(state, 2, 3);
    const changes = planChanges(state);
    expect(changes.phases).toEqual({
      added: ['AI quality'],
      changed: ['Basics'],
      removed: ['Proof'],
    });
    expect(changes.checks).toBe(3);
    const built = withBuiltPlan(state);
    expect(names(built)).toEqual(names(blankState()));
    expect([built.ph, built.off, built.re]).toEqual([{}, {}, null]);
    expect(planChanges(built).count).toBe(0);
    // The one they ticked is still seen, and no longer counted.
    const kept = gateChecks(built, { n: 4 }).at(-1);
    expect(kept).toMatchObject({ text: 'Ticked', done: true, off: true });
    expect(gateCount(built, { n: 4 })).toEqual(
      gateCount(blankState(), { n: 4 }),
    );
    expect(withCheck(built, id as string, null).ck).toEqual({});
  });
});

describe('phases on two devices', () => {
  const changed = () =>
    change(added(blankState(), { ask: ['Show it'] }), 1, {
      name: 'Basics',
      drop: ['1-2'],
    });

  it('travel as records of their own, and come back', () => {
    const start = blankState();
    const parts = json(changedParts(start, changed()));
    expect(new Set(parts.map((p) => p.kind))).toEqual(
      new Set(['skill-place', 'phase', 'own-check', 'check-off', 'replan']),
    );
    const other = applyParts(start, parts);
    expect(names(other)).toEqual(names(changed()));
    expect(days(other)).toEqual(days(changed()));
    expect(applyParts(other, json(changedParts(other, start)))).toEqual(start);
  });

  it('can arrive in any order', () => {
    const state = added();
    const parts = json(changedParts(blankState(), state));
    for (const order of [parts, [...parts].reverse()]) {
      let other = blankState();
      for (const part of order) {
        other = applyParts(other, [part]);
        // Every step on the way is a plan that stands.
        expect(trackModel(other, TODAY).totalEstimate).toBe(410);
      }
      expect(other).toEqual(state);
    }
  });

  it('both keep what each one changed', () => {
    const start = blankState();
    const here = change(start, 1, { name: 'Basics' });
    const there = added();
    const both = applyParts(here, json(changedParts(start, there)));
    expect(names(both)).toEqual([
      'Basics',
      'Proof',
      'AI edge',
      'AI quality',
      'Stronger in the job',
    ]);
  });

  it('keep a skill moved into a phase removed elsewhere', () => {
    const start = added();
    const here = withSkill(start, 17, { phase: P, after: FIRST, hours: 10 });
    const there = withoutPhase(start, P, 4);
    const both = applyParts(here, json(changedParts(start, there)));
    expect(phaseOf(both, 17).n).toBe(4);
    expect(trackModel(both, TODAY).totalEstimate).toBe(410);
  });

  it('are kept aside for the day an older version saves', () => {
    const kinds = newerParts(changed()).map((p) => p.kind);
    expect(kinds).toEqual(
      expect.arrayContaining(['phase', 'own-check', 'check-off', 'replan']),
    );
  });

  it('survive a backup, and drop what makes no sense', () => {
    const state = changed();
    expect(normalizeState(json(state))).toEqual(state);
    const broken = normalizeState({
      ...state,
      ph: {
        [P]: { name: 'No rank' },
        3: { x: 3 },
        5: { name: 'x' },
        2: { o: 'x' },
      },
      ck: { a: { f: 1, t: ' ' }, b: { f: 7, t: 'x' } },
      off: { '9-1': 1, '1-1': 2 },
      re: {
        ...state.re,
        x: [
          { f: 1, g: '2027-03-14', p: 9 },
          { f: 2, g: '2027-03-01', p: 9 },
        ],
      },
    });
    expect([broken.ph, broken.ck, broken.off]).toEqual([{}, {}, {}]);
    expect(broken.re?.g).toEqual(state.re?.g);
    expect(broken.re?.x).toBeUndefined();
  });
});

/**
 * A tracker as the version before this one (DATA_VERSION 4) saved it, made
 * with that version: dates recalculated, skills moved, brought back, parked
 * and added, and two gates moved by hand.
 */
const SAVED_BY_4 = {
  v: 1,
  set: {
    wh: 18,
    days: [1, 1, 1, 1, 1, 0, 0],
    ov: {},
    mode: 'auto',
    refm: 1,
    same: true,
  },
  est: { '11': 15 },
  done: { '36': '2027-01-02' },
  logs: [
    { id: 'l36', d: '2026-12-30', s: 36, h: 2, n: '', at: 0 },
    { id: 'l14', d: '2026-12-30', s: 14, h: 3, n: '', at: 1 },
    { id: 'l21', d: '2026-12-30', s: 21, h: 4, n: '', at: 2 },
    { id: 'l11', d: '2026-12-30', s: 11, h: 5, n: '', at: 3 },
    { id: 'l40', d: '2026-12-30', s: 40, h: 6, n: '', at: 4 },
    { id: 'lo', d: '2027-01-05', s: 100007, h: 1, n: '', at: 9 },
  ],
  tasks: {},
  ms: { '48': '2026-12-30' },
  gc: { '1-0': '2026-12-30', '3-2': '2026-12-31' },
  can: {},
  park: { '11': 0, '39': 1 },
  pos: {
    '11': { f: 3, o: 1.5 },
    '21': { f: 4, o: 3.5 },
    '100007': { f: 4, o: 0 },
  },
  own: { '100007': { name: 'Kafka', h: 12 } },
  hab: {},
  apps: [],
  jobs: {},
  jt: {},
  hist: {},
  res: {},
  myres: [],
  fp: {},
  pl: {},
  cards: [],
  re: {
    d: '2027-01-04',
    h: 27,
    g: ['2027-03-07', '2027-04-25', '2027-06-13', '2027-08-08'],
    p: [129, 204, 289, 412],
    v: 2,
  },
  plan: 2,
  ver: 4,
  updated: 0,
};

describe('a tracker saved before the phases could be changed', () => {
  const load = () => normalizeState(json(SAVED_BY_4));
  const AT = parseDay('2027-01-10');

  it('opens with nothing lost, and nothing where it was not', () => {
    expect(load()).toEqual({
      ...SAVED_BY_4,
      ph: {},
      ck: {},
      off: {},
      ver: DATA_VERSION,
    });
  });

  it('stands where that version had it', () => {
    const model = trackModel(load(), AT);
    // These figures were read off that version.
    expect(model.earned).toBe(28);
    expect(model.totalEstimate).toBe(412);
    expect(model.expected).toBeCloseTo(38.94594594594595, 6);
    expect(isoDay(model.end as number)).toBe('2027-08-02');
    expect(model.gates.map((d) => isoDay(d as number))).toEqual([
      '2027-03-09',
      '2027-04-28',
      '2027-06-08',
      '2027-08-02',
    ]);
    expect(model.targets.gates.map(isoDay)).toEqual([
      '2027-03-07',
      '2027-04-25',
      '2027-06-13',
      '2027-08-08',
    ]);
  });

  it('takes a new phase, and keeps the rest to the letter', () => {
    const before = load();
    const day = gatesDue(before)[2].day + 7;
    const after = must(
      withPhase(
        before,
        P,
        { name: 'AI quality', after: 3, day, later: false, skills: [11] },
        AT,
      ),
    );
    const { pos, re, ph, ...rest } = after;
    expect(pos).toEqual({ ...before.pos, 11: { f: P, o: 0 } });
    expect(ph).toEqual({ [P]: { name: 'AI quality', o: 3.5 } });
    expect(re?.d).toBe(before.re?.d);
    expect(rest).toEqual({
      ...before,
      pos: undefined,
      re: undefined,
      ph: undefined,
    });
    expect(trackModel(after, AT).earned).toBe(trackModel(before, AT).earned);
    // Merged back, it is the tracker it was, but for where Evals stands.
    const back = withoutPhase(after, P, 4);
    expect(back.re?.g).toEqual(before.re?.g);
  });
});
