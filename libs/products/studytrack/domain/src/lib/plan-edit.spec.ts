import { isoDay, parseDay, PLAN_START } from './dates';
import { mainMaterials } from './materials';
import {
  currentSkill,
  estimateOf,
  gateChecks,
  gateCount,
  phaseHours,
  trackModel,
} from './model';
import { isOwnSkill, OWN_FIRST, PHASES } from './plan.data';
import {
  FIRST,
  hasRecords,
  lastIn,
  moveGate,
  ownNumber,
  planChanges,
  turnOf,
  withBuiltPlan,
  withEstimate,
  withGates,
  withOwnSkill,
  withoutOwnSkill,
  withSkill,
} from './plan-edit';
import { replanAt, withParked } from './replan';
import { guideOf, shortName, skillProof, titleNews } from './roadmap';
import {
  blankState,
  DATA_VERSION,
  normalizeReplan,
  normalizeState,
  type TrackState,
} from './state';
import { applyParts, changedParts, newerParts } from './sync';
import { planSkills, skillLabel, trackOf } from './tracks';

const TODAY = parseDay('2027-01-13');
const OWN = OWN_FIRST + 7;

const order = (state: TrackState, phase: 1 | 2 | 3 | 4) =>
  planSkills(state, phase).map((s) => s.n);
const totals = (state: TrackState) =>
  PHASES.map((p) => phaseHours(state, trackModel(state, TODAY), p.n).total);
/** What one device sends another, through JSON as on the wire. */
const sent = (from: TrackState, to: TrackState) =>
  JSON.parse(JSON.stringify(changedParts(from, to)));
const withDates = (state: TrackState): TrackState => ({
  ...state,
  re: replanAt(state, TODAY, null),
});
const own = (state: TrackState, phase: 1 | 2 | 3 | 4 = 3, hours = 12) =>
  withOwnSkill(state, OWN, {
    name: 'Kafka',
    hours,
    phase,
    after: lastIn(state, phase, null),
  });

describe('moving a skill', () => {
  it('puts it in another phase, with its hours and its records', () => {
    const before = blankState();
    before.logs = [{ id: 'a', d: '2027-01-05', s: 21, h: 3, n: '', at: 1 }];
    const after = withSkill(before, 21, { phase: 4, after: 20, hours: 20 });
    expect(order(after, 3)).toEqual([1, 16, 35]);
    expect(order(after, 4)).toEqual([39, 7, 19, 20, 21, 17]);
    expect(totals(after)).toEqual([120, 75, 75, 140]);
    expect(after.logs).toEqual(before.logs);
    expect(trackModel(after, TODAY).logged[21]).toBe(3);
    // The schedule follows: the skill ends later than the one before it.
    const { end } = trackModel(after, TODAY).plan;
    expect(end[21]).toBeGreaterThanOrEqual(end[20]);
    expect(end[21]).toBeLessThanOrEqual(end[17]);
  });

  it('changes its turn: first, between two others, and last', () => {
    const state = blankState();
    const to = (after: number, from = state) =>
      withSkill(from, 3, { phase: 1, after, hours: 20 });
    expect(order(to(FIRST), 1)).toEqual([3, 36, 14]);
    expect(currentSkill(trackModel(to(FIRST), TODAY))).toBe(3);
    expect(order(to(36), 1)).toEqual([36, 3, 14]);
    expect(turnOf(to(36), 3)).toEqual({ phase: 1, after: 36 });
    // Only its own place is kept, and none once it's back at its turn.
    expect(Object.keys(to(36).pos)).toEqual(['3']);
    expect(to(14, to(36)).pos).toEqual({});
  });

  it('never runs out of room between two skills', () => {
    let state = blankState();
    for (let i = 0; i < 200; i++) {
      const [, second, third] = order(state, 4);
      // The third one goes before the second, again and again.
      const [first] = order(state, 4);
      state = withSkill(state, third, { phase: 4, after: first, hours: 20 });
      expect(order(state, 4).slice(0, 3)).toEqual([first, third, second]);
    }
    expect(normalizeState(state).pos).toEqual(state.pos);
  });

  it('asks a gate for the hours of the skills before it, moved dates too', () => {
    for (const state of [blankState(), withDates(blankState())]) {
      const before = trackModel(state, TODAY).targets;
      const moved = withSkill(state, 21, { phase: 4, after: 17, hours: 20 });
      const { targets } = trackModel(moved, TODAY);
      expect(targets.gates).toEqual(before.gates);
      expect(targets.hours).toBeCloseTo(before.hours);
      const due = (t: typeof targets, gate: number) =>
        t.plannedBy(t.gates[gate]);
      expect(due(targets, 1)).toBeCloseTo(due(before, 1));
      expect(due(targets, 2)).toBeCloseTo(due(before, 2) - 20);
      // And back, as if nothing had happened.
      const back = withSkill(moved, 21, { phase: 3, after: 16, hours: 20 });
      expect(back).toEqual(state);
    }
  });

  it('merges with a move made on another device meanwhile', () => {
    const start = blankState();
    const phone = withSkill(start, 21, { phase: 4, after: 20, hours: 20 });
    const laptop = withSkill(start, 7, { phase: 3, after: 1, hours: 40 });
    const a = applyParts(phone, sent(start, laptop));
    const b = applyParts(laptop, sent(start, phone));
    expect(a.pos).toEqual(b.pos);
    expect(order(a, 3)).toEqual([1, 7, 16, 35]);
    expect(order(a, 4)).toEqual([39, 19, 20, 21, 17]);
  });
});

describe('bringing a parked skill back', () => {
  it('takes the phase, the turn and the hours chosen', () => {
    let state = withParked(blankState(), 39, true);
    state = withSkill(state, 21, { phase: 4, after: 20, hours: 20 });
    state = withSkill(state, 11, { phase: 3, after: 16, hours: 15 });
    state = withSkill(state, 13, { phase: 3, after: 11, hours: 10 });
    expect(order(state, 3)).toEqual([1, 16, 11, 13, 35]);
    expect(order(state, 4)).toEqual([7, 19, 20, 21, 17]);
    expect(totals(state)).toEqual([120, 75, 100, 115]);
    // It was in no dates: they ask for the hours chosen, not the plan's 35.
    expect(trackModel(state, TODAY).targets.hours).toBe(410);
    expect(planChanges(state)).toMatchObject({
      back: [11, 13],
      moved: [21],
      parked: [39],
      count: 6,
    });
  });

  it('offers the place it had, or the end of its phase', () => {
    const state = withSkill(blankState(), 16, {
      phase: 2,
      after: 4,
      hours: 30,
    });
    const parked = withParked(state, 16, true);
    expect(order(parked, 2)).toEqual([4, 37, 38]);
    expect(turnOf(parked, 16)).toEqual({ phase: 2, after: 4 });
    expect(turnOf(blankState(), 11)).toEqual({ phase: 4, after: 17 });
  });

  it('keeps recalculated dates in step with its hours, and later ones', () => {
    const state = withDates(blankState());
    const back = withSkill(state, 11, { phase: 3, after: 35, hours: 15 });
    expect(back.re?.p).toEqual(
      state.re?.p.map((due, i) => (i >= 2 ? due + 15 : due)),
    );
    // In from outside, so a better guess moves what is due; the plan's own
    // skills keep what the dates were counted with (ADR-0058).
    expect(withEstimate(back, 11, 25).re?.p[3]).toBe(
      (back.re?.p[3] as number) + 10,
    );
    expect(withEstimate(back, 14, 100).re).toEqual(back.re);
    expect(normalizeReplan(back.re)).toEqual(back.re);
  });
});

describe('a skill of their own', () => {
  it('is studied, scheduled and finished like the others', () => {
    const state = own(blankState());
    expect(order(state, 3)).toEqual([1, 16, 21, 35, OWN]);
    expect(totals(state)[2]).toBe(107);
    expect(skillLabel(state, OWN)).toBe('Kafka');
    expect(trackModel(state, TODAY).plan.end[OWN]).toBeDefined();
    expect(guideOf(OWN).needs).toEqual([]);
    expect(skillProof(state, OWN)).toMatchObject({ total: 0, ready: false });
    state.done[OWN] = '2027-01-12';
    expect(titleNews(state, OWN)).toBe('');
    expect(trackModel(state, TODAY).remaining[OWN]).toBe(0);
  });

  it('changes name, hours and phase in one go', () => {
    const state = withSkill(own(blankState()), OWN, {
      name: '  Event streaming with Kafka and friends  ',
      phase: 2,
      after: FIRST,
      hours: 18,
    });
    expect(order(state, 2)).toEqual([OWN, 4, 37, 38]);
    expect(estimateOf(state, OWN)).toBe(18);
    expect(skillLabel(state, OWN)).toBe(
      'Event streaming with Kafka and friends',
    );
    expect(shortName(state, OWN)).toHaveLength(24);
    expect(estimateOf(withEstimate(state, OWN, 9), OWN)).toBe(9);
    expect(withEstimate(state, OWN, 9).est).toEqual({});
  });

  it('is removed without a trace, but never with hours on it', () => {
    const start = withDates(blankState());
    const state = own(start);
    expect(withoutOwnSkill(state, OWN)).toEqual(start);

    state.logs = [{ id: 'a', d: '2027-01-14', s: OWN, h: 2, n: '', at: 1 }];
    expect(hasRecords(state, OWN)).toBe(true);
    const kept = withoutOwnSkill(state, OWN);
    expect(trackOf(kept, OWN)).toBe('parked');
    expect(kept.own[OWN]).toEqual({ name: 'Kafka', h: 12 });
    expect(trackModel(kept, TODAY).logged[OWN]).toBe(2);
  });

  it('leaves the hours of another device in place when it goes', () => {
    const shared = own(blankState());
    const phone = withoutOwnSkill(shared, OWN);
    const laptop = structuredClone(shared);
    laptop.logs = [{ id: 'a', d: '2027-01-14', s: OWN, h: 2, n: '', at: 1 }];
    const merged = applyParts(phone, sent(shared, laptop));
    expect(merged.logs).toHaveLength(1);
    expect(skillLabel(merged, OWN)).toBe('A skill you removed');
    expect(order(merged, 3)).not.toContain(OWN);
    expect(trackModel(merged, TODAY).logged[OWN]).toBe(2);
  });

  it('gets a number nothing else has', () => {
    const state = own(blankState());
    const draws = [7 / 900_000, 7 / 900_000, 0.5];
    const n = ownNumber(state, () => draws.shift() ?? 0);
    expect(n).not.toBe(OWN);
    expect(isOwnSkill(n)).toBe(true);
    expect(isOwnSkill(36)).toBe(false);
  });
});

describe('what follows its skill', () => {
  it('takes a gate check along, and hides it while the skill is parked', () => {
    const ids = (state: TrackState, phase: 1 | 2 | 3 | 4) =>
      gateChecks(state, { n: phase }).map((c) => c.id);
    const start = blankState();
    expect(ids(start, 4)).toEqual(['4-4', '4-5', '4-6']);
    // React parked: no gate asks for a screen in React.
    const parked = withParked(start, 39, true);
    expect(ids(parked, 4)).toEqual(['4-5', '4-6']);
    expect(gateCount(parked, { n: 4 })).toEqual({ done: 0, total: 2 });
    // Ticked before, it stays in sight and out of the count.
    parked.gc['4-4'] = '2027-01-10';
    expect(ids(parked, 4)).toEqual(['4-5', '4-6', '4-4']);
    expect(gateCount(parked, { n: 4 })).toEqual({ done: 0, total: 2 });
    // Moved: the same check, by the same id, at the other gate.
    const moved = withSkill(start, 19, { phase: 3, after: 1, hours: 15 });
    expect(ids(moved, 4)).toEqual(['4-4', '4-6']);
    expect(ids(moved, 3)).toContain('4-5');
  });

  it('takes the main materials along', () => {
    const ids = (state: TrackState, phase: 1 | 2 | 3 | 4) =>
      mainMaterials(state, phase).map((m) => m.id);
    const start = blankState();
    expect(ids(start, 4)).toEqual(['react-learn', 'portswigger']);
    expect(ids(withParked(start, 39, true), 4)).toEqual(['portswigger']);
    const moved = withSkill(start, 39, { phase: 2, after: 4, hours: 25 });
    expect(ids(moved, 2)).toContain('react-learn');
  });
});

describe('moving a gate', () => {
  const day = parseDay;
  const gates = PHASES.map((p) => day(p.gate));

  it('moves one, or the later ones with it, and keeps them in order', () => {
    const one = moveGate(gates, 3, day('2027-05-30'), false, TODAY);
    expect(one.days?.map(isoDay)).toEqual([
      '2027-03-14',
      '2027-04-11',
      '2027-05-30',
      '2027-08-22',
    ]);
    const all = moveGate(gates, 2, day('2027-04-18'), true, TODAY);
    expect(all.days?.map(isoDay)).toEqual([
      '2027-03-14',
      '2027-04-18',
      '2027-05-23',
      '2027-08-29',
    ]);
    const why = (
      phase: 1 | 2 | 3 | 4,
      iso: string,
      later = false,
      today = TODAY,
    ) => moveGate(gates, phase, day(iso), later, today).problem;
    expect(why(3, '2027-04-10')).toBe('before-last');
    expect(why(3, '2027-08-23')).toBe('after-next');
    expect(why(3, '2027-08-23', true)).toBeNull();
    expect(why(1, '2027-01-13')).toBe('past');
  });

  it("turns the plan's dates into theirs, with the same hours due", () => {
    const state = blankState();
    const before = trackModel(state, TODAY).targets;
    const next = withGates(state, [
      ...gates.slice(0, 2),
      day('2027-05-30'),
      gates[3],
    ]);
    const { targets } = trackModel(next, TODAY);
    expect(targets).toMatchObject({
      byHand: true,
      moved: true,
      since: PLAN_START,
      hours: before.hours,
      end: before.end,
    });
    expect(isoDay(targets.gates[2])).toBe('2027-05-30');
    targets.gates.forEach((gate, i) =>
      expect(targets.plannedBy(gate)).toBeCloseTo(
        before.plannedBy(before.gates[i]),
      ),
    );
    expect(normalizeReplan(next.re)).toEqual(next.re);
    // A skill parked and brought back leaves them as they were.
    const parked = withParked(next, 21, true);
    expect(trackModel(parked, TODAY).targets.hours).toBe(390);
    expect(withParked(parked, 21, false)).toEqual(next);
  });

  it('moves one of dates recalculated before, which stay recalculated', () => {
    const state = withDates(blankState());
    const now = trackModel(state, TODAY).targets.gates;
    const { days } = moveGate(now, 1, now[0] + 7, true, TODAY);
    const next = withGates(state, days as number[]);
    expect(next.re).toEqual({ ...state.re, g: days?.map(isoDay) });
    expect(trackModel(next, TODAY).targets.byHand).toBe(false);
    // Recalculating starts from the plan again, as before.
    expect(replanAt(next, TODAY, null)).toEqual(state.re);
  });

  it('holds together with an end only days away', () => {
    const close = [1, 2, 3, 4].map((n) => TODAY + n);
    const { targets } = trackModel(withGates(blankState(), close), TODAY);
    expect(Number.isFinite(targets.plannedBy(TODAY))).toBe(true);
    expect(targets.plannedBy(targets.end)).toBeCloseTo(410);
  });
});

describe('going back to the built-in plan', () => {
  it('keeps every hour, tick and card, and parks what they added', () => {
    let state = own(withParked(blankState(), 39, true));
    state = withSkill(state, 11, { phase: 1, after: FIRST, hours: 15 });
    state = withSkill(state, 14, { phase: 2, after: 4, hours: 90 });
    state = withParked(state, 42, true);
    state = withGates(state, trackModel(state, TODAY).targets.gates);
    state.logs = [11, 14, OWN].map((s) => ({
      id: `l${s}`,
      d: '2027-01-05',
      s,
      h: 2,
      n: '',
      at: s,
    }));
    state.ms = { 48: '2027-01-05' };
    state.gc = { '4-4': '2027-01-05' };
    state.done = { 11: '2027-01-06' };

    const back = withBuiltPlan(state);
    const built = blankState();
    for (const { n } of PHASES) expect(order(back, n)).toEqual(order(built, n));
    expect(trackModel(back, TODAY).targets.gates).toEqual(
      trackModel(built, TODAY).targets.gates,
    );
    expect(planChanges(back).count).toBe(0);
    const { logs, ms, gc, done } = state;
    expect(back).toMatchObject({ logs, ms, gc, done });
    expect(trackOf(back, OWN)).toBe('parked');
    // The job search was ended with the job, not with the plan.
    expect(trackOf(back, 42)).toBe('parked');
  });
});

describe('the changed plan elsewhere', () => {
  const changed = () => {
    let state = own(blankState());
    state = withSkill(state, 21, { phase: 4, after: 20, hours: 20 });
    return withGates(state, trackModel(state, TODAY).targets.gates);
  };

  it('reaches another device as small records, and goes when undone', () => {
    const start = blankState();
    const state = changed();
    const parts = sent(start, state);
    expect(
      parts.map((p: { kind: string; key: string }) => `${p.kind} ${p.key}`),
    ).toEqual([
      'skill-place 21',
      `skill-place ${OWN}`,
      `own-skill ${OWN}`,
      'replan me',
    ]);
    const other = applyParts(start, parts);
    expect(other).toEqual(state);
    expect(applyParts(other, sent(state, start))).toEqual(start);
  });

  it('survives a backup, and drops what makes no sense', () => {
    const state = changed();
    expect(normalizeState(JSON.parse(JSON.stringify(state)))).toEqual(state);
    const broken = normalizeState({
      ...state,
      pos: { 21: { f: 5, o: 1 }, 7: { f: 2, o: 'x' }, 99: { f: 1, o: 1 } },
      own: { 36: { name: 'x', h: 1 }, [OWN]: { name: ' ', h: 3 } },
    });
    expect([broken.pos, broken.own]).toEqual([{}, {}]);
  });

  it('is kept aside for the day an older version saves', () => {
    const kept = newerParts(changed()).map((p) => p.kind);
    expect(kept).toEqual(['skill-place', 'skill-place', 'own-skill', 'replan']);
  });
});

/**
 * A tracker as the version before ADR-0075 (DATA_VERSION 3) saved it, made
 * with that version: every way it had to change the plan, and dates
 * recalculated in it.
 */
const SAVED_BY_3 = {
  v: 1,
  set: {
    wh: 18,
    days: [1, 1, 1, 1, 1, 0, 0],
    ov: {},
    mode: 'auto',
    refm: 1,
    same: true,
  },
  est: { 11: 15, 14: 90 },
  done: { 36: '2027-01-02' },
  logs: [
    { id: 'l36', d: '2026-12-30', s: 36, h: 4, n: '', at: 1 },
    { id: 'l14', d: '2026-12-30', s: 14, h: 6, n: '', at: 2 },
    { id: 'l21', d: '2026-12-30', s: 21, h: 2, n: '', at: 3 },
    { id: 'l39', d: '2026-12-30', s: 39, h: 1, n: '', at: 4 },
    { id: 'l11', d: '2026-12-30', s: 11, h: 3, n: '', at: 5 },
    { id: 'l40', d: '2026-12-30', s: 40, h: 1, n: '', at: 6 },
  ],
  tasks: {},
  ms: { 0: '2026-12-30', 48: '2026-12-30' },
  gc: { '1-0': '2026-12-30', '4-4': '2026-12-30' },
  can: { '36-0': '2026-12-30' },
  park: { 11: 0, 39: 1 },
  hab: {},
  apps: [],
  jobs: {},
  jt: {},
  hist: {},
  res: {},
  myres: [],
  fp: {},
  pl: {},
  cards: [
    {
      id: 'c1',
      s: 11,
      q: 'What is a judge?',
      a: '',
      m: '',
      at: 5,
      due: '2026-12-31',
      st: 0,
      df: 0,
      n: 0,
      l: 0,
      last: '',
      ok: 0,
      bad: 0,
    },
  ],
  re: {
    d: '2027-01-04',
    h: 26,
    g: ['2027-03-07', '2027-04-25', '2027-06-13', '2027-08-01'],
    p: [130, 205, 298, 405],
    v: 2,
  },
  plan: 2,
  ver: 3,
  updated: 7,
};

describe('a tracker saved before the plan could be changed', () => {
  const load = () => normalizeState(JSON.parse(JSON.stringify(SAVED_BY_3)));

  it('opens with nothing lost, and nothing where it was not', () => {
    expect(load()).toEqual({
      ...SAVED_BY_3,
      pos: {},
      own: {},
      ph: {},
      ck: {},
      off: {},
      ver: DATA_VERSION,
    });
  });

  it('stands where that version had it', () => {
    const model = trackModel(load(), parseDay('2027-01-10'));
    // These figures were read off that version.
    expect(model.earned).toBe(26);
    expect(model.totalEstimate).toBe(405);
    expect(model.expected).toBeCloseTo(38.18, 2);
    expect(isoDay(model.end as number)).toBe('2027-07-30');
    expect(model.gates.map((d) => isoDay(d as number))).toEqual([
      '2027-03-10',
      '2027-04-29',
      '2027-06-11',
      '2027-07-30',
    ]);
    expect(order(load(), 4)).toEqual([7, 19, 20, 17, 11]);
  });

  it('takes a change, and keeps the rest to the letter', () => {
    const before = load();
    const after = withSkill(before, 21, { phase: 4, after: 20, hours: 20 });
    const { pos, re, ...rest } = after;
    expect(pos[21].f).toBe(4);
    expect(rest).toEqual({ ...before, pos: undefined, re: undefined });
    // Two of its 20 hours were done when the dates were moved.
    expect(re).toEqual({ ...before.re, p: [130, 205, 280, 405] });
  });
});
