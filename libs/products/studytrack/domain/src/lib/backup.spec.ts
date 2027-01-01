import { parseDay, PLAN_START } from './dates';
import { allMaterials, findMaterial } from './materials';
import { gateChecks, trackModel } from './model';
import { PHASES, PLAN_VERSION } from './plan.data';
import { replanAt } from './replan';
import { milestonesOf } from './roadmap';
import {
  DATA_VERSION,
  normalizeState,
  parseBackup,
  type TrackState,
} from './state';
import {
  applyParts,
  changedParts,
  newerParts,
  partId,
  studyParts,
} from './sync';
import { blankState } from './state';

/**
 * A backup saved by the version before ADR-0059 (commit 8be7f96e), with
 * something in every field: hours on skills that are now parked, ticks on
 * milestones and checks that are now retired, a paid book in use, a chapter
 * that is now for later, and dates recalculated for that plan. It was
 * written by that version's own code; the learner is made up.
 */
const BEFORE = {
  v: 1,
  set: {
    wh: 30,
    days: [1, 1, 1, 1, 1, 1, 0],
    ov: {
      '10': 15,
    },
    mode: 'plan',
    refm: 2,
  },
  est: {
    '14': 90,
    '24': 40,
  },
  done: {
    '5': '2026-12-16',
  },
  logs: [
    {
      id: 'l1',
      d: '2026-12-08',
      s: 1,
      h: 4,
      n: 'chapter 1',
      at: 1,
      r: 'What a data model is',
    },
    {
      id: 'l2',
      d: '2026-12-10',
      s: 14,
      h: 6,
      n: '',
      at: 2,
    },
    {
      id: 'l3',
      d: '2026-12-12',
      s: 24,
      h: 5,
      n: 'CAP model',
      at: 3,
    },
    {
      id: 'l4',
      d: '2026-12-14',
      s: 5,
      h: 10,
      n: '',
      at: 4,
    },
  ],
  tasks: {
    '2026-12-08': [
      {
        id: 't1',
        t: 'Two applications',
        x: true,
      },
    ],
    '2026-12-15': [
      {
        id: 't2',
        t: 'Mock interview',
        x: false,
      },
    ],
  },
  ms: {
    '0': '2026-12-09',
    '9': '2026-12-10',
    '18': '2026-12-11',
    '28': '2026-12-12',
    '46': '2026-12-13',
  },
  gc: {
    '1-0': '2026-12-09',
    '1-1': '2026-12-10',
    '2-2': '2026-12-11',
    '4-0': '2026-12-12',
  },
  hab: {
    '1': {
      noai: true,
      bug: true,
      talk: true,
    },
    '2': {
      noai: true,
    },
  },
  apps: [
    {
      id: 'a1',
      d: '2026-12-09',
      co: 'Acme',
      role: 'Frontend',
      ch: 'referral',
      st: 'interview',
      iv: true,
    },
    {
      id: 'a2',
      d: '2026-12-10',
      co: 'Globex',
      role: '',
      ch: 'board',
      st: 'noreply',
      iv: false,
    },
  ],
  hist: {
    '2026-12-08': '2027-08-20',
    '2026-12-09': 'none',
  },
  res: {
    fluent: 'doing',
    aie: 'doing',
    'cap-learn': 'done',
    u1: 'doing',
  },
  myres: [
    {
      id: 'u1',
      s: 24,
      t: 'A talk on CAP',
      u: 'https://example.com/cap',
      k: 'yt',
    },
  ],
  fp: {
    '1': '2026-12-08',
    '7': '2026-12-09',
  },
  pl: {
    fluent: 42,
    'docker-2026': 600,
  },
  cards: [
    {
      id: 'c1',
      s: 24,
      q: 'What does a CAP handler return?',
      a: 'The data, or nothing',
      m: '',
      at: 5,
      due: '2026-12-13',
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
    d: '2026-12-16',
    h: 30,
    g: ['2027-02-07', '2027-04-04', '2027-05-09', '2027-07-25'],
    p: [236, 480, 610, 910],
  },
  updated: 6,
};

const restored = (): TrackState =>
  parseBackup(JSON.stringify(BEFORE)) as TrackState;

describe('a backup from before the plan changed', () => {
  it('loses nothing: every field comes back as it was', () => {
    const { can, park, pos, own, ph, ck, off, plan, jobs, jt, ver, ...rest } =
      restored();
    expect(rest).toEqual(BEFORE);
    expect({ can, park, pos, own, ph, ck, off, plan, jobs, jt, ver }).toEqual({
      can: {},
      park: {},
      pos: {},
      own: {},
      ph: {},
      ck: {},
      off: {},
      plan: PLAN_VERSION,
      jobs: {},
      jt: {},
      ver: DATA_VERSION,
    });
    // Saved by this version and read again, still the same.
    expect(normalizeState(JSON.parse(JSON.stringify(restored())))).toEqual(
      restored(),
    );
  });

  it('keeps every hour where it was logged', () => {
    const state = restored();
    const model = trackModel(state, PLAN_START);
    expect(model.logged).toEqual({ 1: 4, 14: 6, 24: 5, 5: 10 });
    expect(model.estimate).toMatchObject({ 14: 90, 24: 40 });
    // The skills still in the plan count toward it: #1 and #14.
    expect(model.earned).toBe(10);
    // The parked ones count again as soon as they come back: #5 is done
    // (its 15 planned hours), #24 has 5 hours.
    const back = { ...state, park: { 5: 0, 24: 0 } as const };
    expect(trackModel(back, PLAN_START).earned).toBe(10 + 15 + 5);
  });

  it('still shows what was ticked, also when the plan dropped it', () => {
    const state = restored();
    const checks = PHASES.flatMap((phase) => gateChecks(state, phase))
      .filter((c) => c.done)
      .map((c) => c.id);
    expect(checks).toEqual(Object.keys(BEFORE.gc));
    const milestones = [1, 7, 14, 20, 24]
      .flatMap((n) => milestonesOf(state, n))
      .filter((m) => m.done)
      .map((m) => m.id);
    expect(milestones.sort()).toEqual(Object.keys(BEFORE.ms).sort());
  });

  it('keeps the materials in use, paid ones too', () => {
    const state = restored();
    const listed = new Set(allMaterials(state).map((m) => m.id));
    for (const id of Object.keys(BEFORE.res)) {
      expect(listed.has(id), id).toBe(true);
      expect(findMaterial(state, id), id).not.toBeNull();
    }
  });

  it("holds the learner to this plan's dates, not to the old ones", () => {
    const state = restored();
    expect(state.re).toEqual(BEFORE.re);
    const { targets } = trackModel(state, PLAN_START);
    expect(targets.moved).toBe(false);
    expect(targets.gates).toEqual(PHASES.map((p) => parseDay(p.gate)));
    // Hours set for one week count, the old weekly number doesn't.
    const { capacity } = trackModel(state, PLAN_START);
    expect(capacity(PLAN_START) * 6).toBeCloseTo(7);
    // Recalculating replaces the old dates.
    expect(replanAt(state, PLAN_START, null)?.v).toBe(PLAN_VERSION);
  });

  it('reaches another device whole, record by record', () => {
    const state = restored();
    const other = applyParts(
      blankState(),
      changedParts(blankState(), state).map((c) =>
        JSON.parse(JSON.stringify(c)),
      ),
    );
    expect({ ...other, updated: 0 }).toEqual({ ...state, updated: 0 });
    // Nothing in it is new to the version before, so nothing is kept aside.
    expect(newerParts(state)).toEqual([]);
  });
});

describe('what the version before would drop', () => {
  it('is kept aside: new skills, checks, parking, habits and settings', () => {
    const state = restored();
    state.set.same = true;
    state.logs.push({ id: 'n1', d: '2026-12-29', s: 36, h: 1, n: '', at: 7 });
    state.est['38'] = 50;
    state.done['36'] = '2026-12-29';
    state.can['14-0'] = '2026-12-29';
    state.park['17'] = 1;
    state.hab['4'] = { noai: true, french: true };
    state.cards.push({ ...state.cards[0], id: 'c2', s: 36 });
    state.myres.push({ ...state.myres[0], id: 'u2', s: 39 });
    state.re = replanAt(state, PLAN_START, null);
    // Known to it: a new material's status, and ticks by number.
    state.res['java-mooc'] = 'doing';
    state.ms['47'] = '2026-12-29';
    const kept = newerParts(state).map((p) => partId(p).replace('\0', ':'));
    expect(kept.sort()).toEqual([
      'can-do:14-0',
      'card:c2',
      'done:36',
      'estimate:38',
      'habit:4:french',
      'log:n1',
      'my-material:u2',
      'parked:17',
      'replan:me',
      'settings:me',
    ]);
    // Put back after that version saved the tracker without them.
    const without = studyParts(state).filter(
      (p) => !kept.includes(partId(p).replace('\0', ':')),
    );
    const dropped = applyParts(blankState(), without);
    const again = applyParts(dropped, newerParts(state));
    expect(changedParts(state, { ...again, updated: 0 })).toEqual([]);
  });
});
