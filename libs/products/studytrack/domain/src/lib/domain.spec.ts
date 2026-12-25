import { jsonBytes, syncSpecProblems } from '@ah/shared/sync';
import {
  dayNumber,
  isoDay,
  isIsoDay,
  parseDay,
  PLAN_START,
  START,
  TARGET_END,
  weekday,
  weekOf,
} from './dates';
import { type Card, newCard } from './review';
import {
  FLUENT_CHAPTERS,
  FLUENT_CORE,
  MATERIALS,
  OPTIONAL_MATERIALS,
  PHASE_MAIN,
} from './materials.data';
import {
  allMaterials,
  findMaterial,
  materialSkill,
  materialsFor,
  skillMaterials,
} from './materials';
import {
  currentSkill,
  endStanding,
  firstDays,
  gateChecks,
  gateStanding,
  lateness,
  phaseHours,
  planStanding,
  startSkill,
  trackModel,
} from './model';
import { PHASES, SKILLS, STUDY_ORDER } from './plan.data';
import {
  blankState,
  JOB_EVENTS_MAX,
  JOB_TEXT_MAX,
  newId,
  normalizeState,
  parseBackup,
  type TrackState,
} from './state';
import {
  applyParts,
  changedParts,
  partId,
  STUDY_SYNC,
  studyParts,
} from './sync';

const day = (iso: string) => parseDay(iso);

function withLogs(
  logs: { d: string; s: number; h: number }[],
  base: TrackState = blankState(),
): TrackState {
  return {
    ...base,
    logs: logs.map((l, i) => ({ id: `l${i}`, n: '', at: i, ...l })),
  };
}

describe('dates', () => {
  it('counts days and weeks from Monday 7 December 2026', () => {
    expect(isoDay(START)).toBe('2026-12-07');
    expect(isoDay(TARGET_END)).toBe('2027-08-22');
    expect(weekday(START)).toBe(0);
    expect(weekday(day('2026-12-13'))).toBe(6);
    expect(weekOf(START)).toBe(1);
    expect(weekOf(day('2026-12-14'))).toBe(2);
    expect(weekOf(TARGET_END)).toBe(37);
    expect(parseDay('2027-01-31')).toBe(dayNumber(2027, 1, 31));
    expect(isIsoDay('2027-02-30')).toBe(false);
    expect(isIsoDay('2027-02-28')).toBe(true);
  });
});

describe('the materials data', () => {
  it('points every material and chapter at a real skill, with a safe link', () => {
    const ids = new Set<string>();
    for (const m of MATERIALS) {
      expect(ids.has(m.id), m.id).toBe(false);
      ids.add(m.id);
      expect(m.url, m.id).toMatch(/^https:\/\//);
      expect(m.skills.length, m.id).toBeGreaterThan(0);
      for (const s of m.skills) expect(SKILLS[s - 1], m.id).toBeDefined();
    }
    for (const list of Object.values(PHASE_MAIN)) {
      for (const id of list) expect(ids.has(id), id).toBe(true);
    }
    for (const id of OPTIONAL_MATERIALS) expect(ids.has(id), id).toBe(true);
    expect(FLUENT_CHAPTERS).toHaveLength(25);
    for (const c of FLUENT_CORE) expect(SKILLS[c.skill - 1]).toBeDefined();
    const fluent = MATERIALS.find((m) => m.id === 'fluent');
    expect(FLUENT_CORE.reduce((sum, c) => sum + c.hours, 0)).toBe(
      fluent?.hours,
    );
  });

  it('gives every skill in the plan at least three free ones', () => {
    for (const s of SKILLS.filter((k) => k.track === 'plan')) {
      const free = MATERIALS.filter((m) => m.skills.includes(s.n) && !m.paid);
      expect(free.length, s.name).toBeGreaterThan(2);
    }
  });
});

describe('the model', () => {
  it("lays the first skill's hours onto the days, and ends before the target", () => {
    const model = trackModel(blankState(), PLAN_START);
    // Week 4 holds 7 hours for the plan's skills, over five days.
    expect(model.plan.alloc[PLAN_START]).toEqual([[36, 1.4]]);
    expect(model.capacity(PLAN_START + 5)).toBe(0);
    expect(currentSkill(model)).toBe(36);
    expect(model.usesPace).toBe(false);
    expect(model.totalEstimate).toBe(410);
    model.gates.forEach((gate, i) => {
      const late = (gate ?? Infinity) - model.targets.gates[i];
      expect(gateStanding(late).label, `gate ${i + 1}`).toBe('On track');
    });
    expect(endStanding((model.end ?? Infinity) - model.targets.end).label).toBe(
      'On track',
    );
  });

  it('studies Java right after Angular, in the same phase', () => {
    const { end } = trackModel(blankState(), PLAN_START).plan;
    expect(end[14]).toBeGreaterThan(end[36]);
    expect(end[3]).toBeGreaterThan(end[14]);
    expect(end[1]).toBeGreaterThan(end[38]);
    // Nothing is planned for a weekly or a parked skill.
    expect(end[42]).toBeUndefined();
    expect(end[24]).toBeUndefined();
  });

  it('counts logged hours, done skills and the 5-hour rule over an estimate', () => {
    const state = withLogs([
      { d: '2026-12-28', s: 36, h: 4 },
      { d: '2026-12-29', s: 4, h: 20 },
    ]);
    state.done['3'] = '2026-12-29';
    const model = trackModel(state, day('2026-12-29'));
    expect(model.logged[36]).toBe(4);
    expect(model.remaining[36]).toBe(11);
    // #4 is 15 h; 20 logged and not done: 5 more.
    expect(model.remaining[4]).toBe(5);
    expect(model.remaining[3]).toBe(0);
    expect(model.earned).toBe(4 + 15 + 20);
    expect(model.loggedToday).toBe(20);
    expect(phaseHours(state, model, 1)).toEqual({ done: 24, total: 120 });
  });

  it('keeps weekly and parked skills out of the totals, not out of sight', () => {
    const state = withLogs([
      { d: '2026-12-28', s: 42, h: 3 },
      { d: '2026-12-28', s: 24, h: 2 },
      { d: '2026-12-28', s: 36, h: 1 },
    ]);
    const model = trackModel(state, PLAN_START);
    expect(model.logged).toMatchObject({ 42: 3, 24: 2, 36: 1 });
    expect(model.earned).toBe(1);
    expect(model.loggedToday).toBe(1);
    expect(model.remaining[42]).toBe(0);
    expect(model.remaining[24]).toBe(0);
  });

  it('moves the end when a skill is parked or brought back', () => {
    const plain = trackModel(blankState(), PLAN_START);
    const less = trackModel({ ...blankState(), park: { 17: 1 } }, PLAN_START);
    expect(less.totalEstimate).toBe(400);
    expect(less.end as number).toBeLessThan(plain.end as number);
    const more = trackModel({ ...blankState(), park: { 11: 0 } }, PLAN_START);
    expect(more.totalEstimate).toBe(445);
    expect(more.end as number).toBeGreaterThan(plain.end as number);
    // It comes back in the last phase: no earlier gate moves.
    expect(more.gates.slice(0, 3)).toEqual(plain.gates.slice(0, 3));
    expect(more.skills.map((s) => s.n)).toContain(11);
  });

  it('gives a phase with every skill parked the date of the one before', () => {
    const state = blankState();
    for (const s of SKILLS) if (s.phase === 2) state.park[s.n] = 1;
    const model = trackModel(state, PLAN_START);
    expect(model.gates[1]).toBe(model.gates[0]);
    expect(model.gates[2] as number).toBeGreaterThan(model.gates[1] as number);
  });

  it("reads the pace as a share of the plan's own weeks", () => {
    // Half of what weeks 4 and 5 planned, every study day.
    const logs: { d: string; s: number; h: number }[] = [];
    for (let d = PLAN_START; d < PLAN_START + 14; d++) {
      if (weekday(d) > 4) continue;
      logs.push({ d: isoDay(d), s: 14, h: d < PLAN_START + 7 ? 0.7 : 1 });
    }
    const state = withLogs(logs);
    const today = PLAN_START + 14;
    const model = trackModel(state, today);
    expect(model.paceReady).toBe(true);
    expect(model.share).toBeCloseTo(0.5);
    expect(model.usesPace).toBe(true);
    expect(model.end).toBe(model.endAtPace);
    expect(model.endAtPace as number).toBeGreaterThan(
      model.endAtPlan as number,
    );

    state.set.mode = 'plan';
    expect(trackModel(state, today).end).toBe(model.endAtPlan);
  });

  it('follows week overrides, study days and the same hours every week', () => {
    const state = blankState();
    state.set.ov['5'] = 25;
    state.set.days = [1, 1, 0, 0, 0, 0, 0];
    const model = trackModel(state, PLAN_START);
    // Week 4: 12 h less 5 for the weekly skills, over two days.
    expect(model.capacity(PLAN_START)).toBe(3.5);
    expect(model.capacity(PLAN_START + 2)).toBe(0);
    expect(model.capacity(PLAN_START + 7)).toBe(10);
    // Hours saved for the plan before this one change nothing by themselves.
    state.set.wh = 40;
    expect(trackModel(state, PLAN_START).capacity(PLAN_START)).toBe(3.5);
    state.set.same = true;
    expect(trackModel(state, PLAN_START).capacity(PLAN_START)).toBe(17.5);
  });

  it('shows a check the plan dropped only when it was ticked', () => {
    const state = blankState();
    const ids = () => gateChecks(state, PHASES[0]).map((c) => c.id);
    expect(ids()).toEqual(['1-0', '1-2', '1-3', '1-4']);
    state.gc['1-1'] = '2026-12-20';
    expect(ids()).toEqual(['1-0', '1-2', '1-3', '1-4', '1-1']);
    expect(gateChecks(state, PHASES[0])[4]).toMatchObject({
      done: true,
      retired: true,
    });
  });

  it('knows the day each skill still ahead begins', () => {
    const state = blankState();
    const model = trackModel(state, PLAN_START);
    const first = firstDays(model);
    expect(first[36]).toBe(PLAN_START);
    const days = model.skills.map((s) => first[s.n]);
    expect(Object.keys(first)).toHaveLength(15);
    expect(days).toEqual([...days].sort((a, b) => a - b));

    state.done[36] = isoDay(PLAN_START);
    const next = trackModel(state, PLAN_START + 1);
    expect(firstDays(next)[36]).toBeUndefined();
    expect(firstDays(next)[14]).toBe(PLAN_START + 1);
    expect(startSkill(next)).toBe(14);
  });

  it('ends a finished plan on the day of its last skill, for good', () => {
    const state = blankState();
    state.set.mode = 'plan';
    for (const s of STUDY_ORDER) state.done[s.n] = '2027-07-01';
    state.done[17] = '2027-07-20';
    const finished = day('2027-07-20');
    // Long after, it is still that day.
    for (const today of [finished, finished + 90]) {
      const model = trackModel(state, today);
      expect(model.finishedOn).toBe(finished);
      expect(model.end).toBe(finished);
      expect(model.endAtPlan).toBe(finished);
      expect(model.gates[3]).toBe(finished);
      expect(planStanding(model)).toEqual({ tone: 'ok', label: 'Finished' });
      expect(currentSkill(model)).toBeNull();
      expect(startSkill(model)).toBe(36);
    }

    // One skill not finished after all: a forecast again.
    delete state.done[17];
    const model = trackModel(state, finished);
    expect(model.finishedOn).toBeNull();
    expect(model.end as number).toBeGreaterThan(finished + 7);
    expect(planStanding(model).label).toBe('On track');
  });

  it('says where a date stands', () => {
    expect(endStanding(null).label).toBe('Behind');
    expect(endStanding(-2).label).toBe('On track');
    expect(endStanding(10).label).toBe('At risk');
    expect(gateStanding(3).label).toBe('On track');
    expect(lateness(-1)).toBe('1 day early');
    expect(lateness(0)).toBe('on the target date');
    expect(lateness(5)).toBe('5 days late');
    // Far dates in round numbers.
    expect(lateness(61)).toBe('about 2 months late');
    expect(lateness(-120)).toBe('about 4 months early');
    expect(lateness(1100)).toBe('about 3 years late');
  });
});

describe('materials', () => {
  it("lists a skill's own materials, then Fluent Python, optional ones last", () => {
    const list = materialsFor(2, MATERIALS).map((m) => m.id);
    const own = MATERIALS.filter(
      (m) => m.skills[0] === 2 && !OPTIONAL_MATERIALS.has(m.id),
    ).map((m) => m.id);
    expect(list.slice(0, own.length)).toEqual(own);
    // No chapter of Fluent Python is for #2 any more.
    expect(list).not.toContain('fluent');
    expect(list.at(-1)).toBe('fcc-api');
    expect(materialsFor(16, MATERIALS).map((m) => m.id)).toContain('fluent');
  });

  it('asks for free materials only, and keeps a paid one already in use', () => {
    const state = blankState();
    const ids = (held?: ReadonlySet<string>) =>
      allMaterials(state, held).map((m) => m.id);
    expect(allMaterials(state).filter((m) => m.paid)).toEqual([]);
    state.res['aie'] = 'doing';
    state.pl['ddia'] = 12;
    expect(ids()).toEqual(expect.arrayContaining(['aie', 'ddia']));
    expect(ids()).not.toContain('rapbook');
    expect(ids(new Set(['rapbook']))).toContain('rapbook');
    // Listed or not, its page still opens.
    expect(findMaterial(blankState(), 'rapbook')?.title).toBeTruthy();
    expect(findMaterial(blankState(), 'nothing')).toBeNull();
  });

  it('counts time on a material for the skill studied now, never a parked one', () => {
    const state = blankState();
    const shared = { skills: [2, 16, 1] };
    expect(materialSkill(state, shared, 1)).toBe(1);
    // #2 is parked, so the first that isn't.
    expect(materialSkill(state, shared, 36)).toBe(16);
    expect(materialSkill(state, shared, null)).toBe(16);
    // All parked: still the material's own.
    expect(materialSkill(state, { skills: [2] }, 36)).toBe(2);
  });

  it('shows at most the limit of open materials and counts the rest', () => {
    const state = blankState();
    state.res['py-tut'] = 'done';
    const seen = new Set<string>();
    const block = skillMaterials(state, 1, allMaterials(state), seen, 2);
    expect(block.list.map((m) => m.id)).not.toContain('py-tut');
    expect(block.doneCount).toBe(1);
    expect(block.list.length).toBeLessThanOrEqual(3);
    expect(seen.size).toBe(block.list.length);
    const again = skillMaterials(state, 16, allMaterials(state), seen, 2);
    expect(again.chaptersAgain).toBe(true);
  });
});

describe('state', () => {
  it("restores the single-page tracker's backup and drops what doesn't fit", () => {
    const backup = JSON.stringify({
      v: 1,
      set: {
        wh: 20,
        days: [1, 1, 1, 1, 1, 1, 0],
        ov: { 10: 15, 11: '' },
        mode: 'plan',
        refm: 2,
        skin: 'night',
        motion: 'off',
      },
      est: { 14: 85, 99: 3, 2: -1 },
      done: { 1: '2026-12-20', 2: 'yesterday' },
      logs: [
        { id: 'a', d: '2026-12-07', s: 1, h: 2, n: 'ok', at: 1 },
        { id: 'b', d: '2026-12-07', s: SKILLS.length + 1, h: 2 },
        { id: 'c', d: 'nope', s: 1, h: 2 },
      ],
      tasks: {
        '2026-12-07': [
          { id: 't', t: 'Read ch 1', x: true },
          { id: 'u', t: '  ' },
        ],
      },
      ms: { 0: '2026-12-07' },
      gc: { '1-0': '2026-12-07', bad: '2026-12-07' },
      hab: { 1: { noai: true, bug: false } },
      apps: [
        {
          id: 'p',
          d: '2026-12-07',
          co: 'Acme',
          ch: 'referral',
          st: 'interview',
        },
      ],
      hist: { '2026-12-07': '2027-08-20', '2026-12-08': 'none' },
      res: { fluent: 'doing', x: 'maybe' },
      myres: [
        { id: 'm', s: 3, t: 'Mine', u: 'https://example.com', k: 'yt' },
        { id: 'n', s: 3, t: 'Bad', u: 'javascript:alert(1)' },
      ],
      fp: { 1: '2026-12-08' },
      updated: 5,
    });
    const state = parseBackup(backup) as TrackState;
    expect(state.set).toEqual({
      wh: 20,
      days: [1, 1, 1, 1, 1, 1, 0],
      ov: { 10: 15 },
      mode: 'plan',
      refm: 2,
    });
    expect(state.est).toEqual({ 14: 85 });
    expect(state.done).toEqual({ 1: '2026-12-20' });
    expect(state.logs.map((l) => l.id)).toEqual(['a']);
    expect(state.tasks['2026-12-07']).toEqual([
      { id: 't', t: 'Read ch 1', x: true },
    ]);
    expect(state.gc).toEqual({ '1-0': '2026-12-07' });
    expect(state.hab).toEqual({ 1: { noai: true } });
    expect(state.apps[0]).toMatchObject({ co: 'Acme', iv: true, role: '' });
    expect(state.res).toEqual({ fluent: 'doing' });
    expect(state.myres.map((m) => m.id)).toEqual(['m']);
    expect(parseBackup('not json')).toBeNull();
    expect(parseBackup('{"a":1}')).toBeNull();
  });

  it('makes distinct ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => newId()));
    expect(ids.size).toBe(200);
  });
});

function fullState(): TrackState {
  const state = withLogs([
    { d: '2026-12-07', s: 1, h: 2 },
    { d: '2026-12-08', s: 42, h: 3 },
  ]);
  state.set.wh = 22;
  state.set.same = true;
  state.set.ov['10'] = 15;
  state.est['14'] = 90;
  state.done['5'] = '2026-12-08';
  state.tasks['2026-12-08'] = [
    { id: 't1', t: 'Two applications', x: false },
    { id: 't2', t: 'No-AI session', x: true },
  ];
  state.ms['3'] = '2026-12-08';
  state.gc['2-1'] = '2026-12-08';
  state.can['36-0'] = '2026-12-08';
  state.park['17'] = 1;
  state.park['11'] = 0;
  state.hab['1'] = { noai: true, talk: true };
  state.apps.push({
    id: 'a1',
    d: '2026-12-08',
    co: 'Acme',
    role: 'Backend',
    ch: 'board',
    st: 'applied',
    iv: false,
  });
  // The largest follow-up and text there may be, in three-byte characters.
  state.jobs['a1'] = {
    u: `https://example.com/${'a'.repeat(1980)}`,
    who: '字'.repeat(200),
    nx: '2026-12-20',
    cv: '字'.repeat(200),
    ev: Array.from({ length: JOB_EVENTS_MAX }, () => ({
      d: '2026-12-09',
      k: 'interview' as const,
    })),
  };
  state.jt['a1:letter'] = '字'.repeat(JOB_TEXT_MAX);
  // The most a character can weigh once it's JSON.
  state.jt['a1:notes'] = `x${'\u0001'.repeat(JOB_TEXT_MAX - 1)}`;
  state.res['fluent'] = 'doing';
  state.myres.push({
    id: 'm1',
    s: 2,
    t: 'Talk',
    u: 'https://example.com',
    k: 'yt',
  });
  state.fp['1'] = '2026-12-08';
  state.hist['2026-12-08'] = '2027-08-20';
  state.re = {
    d: '2026-12-08',
    h: 2,
    g: ['2027-02-07', '2027-04-18', '2027-05-23', '2027-08-29'],
    p: [225, 470, 600, 900],
    v: 2,
  };
  // The largest a recall and a card may be, in three-byte characters.
  state.logs[1].r = '字'.repeat(1000);
  state.cards.push({
    ...(newCard(
      { id: 'c1', skill: 2, q: '字'.repeat(300), a: '字'.repeat(1000) },
      '2026-12-08',
      5,
    ) as Card),
  });
  return state;
}

const comparable = (state: TrackState) => ({ ...state, updated: 0 });

describe('sync records', () => {
  it('is a valid spec whose records fit their kinds', () => {
    expect(syncSpecProblems(STUDY_SYNC)).toEqual([]);
    for (const part of studyParts(fullState())) {
      expect(jsonBytes(part.data)).toBeLessThanOrEqual(
        STUDY_SYNC.kinds[part.kind].maxBytes,
      );
    }
  });

  it('turns a blank tracker into its settings only', () => {
    expect(studyParts(blankState()).map((p) => p.kind)).toEqual(['settings']);
  });

  it('rebuilds a tracker from its records on another device', () => {
    const state = fullState();
    const rebuilt = applyParts(blankState(), studyParts(state));
    expect(comparable(rebuilt)).toEqual(comparable(normalizeState(state)));
  });

  it('sends only what changed, and deletions', () => {
    const before = fullState();
    const after = structuredClone(before);
    after.logs.push({ id: 'l9', d: '2026-12-09', s: 1, h: 1, n: '', at: 9 });
    after.tasks['2026-12-08'][0].x = true;
    delete after.hab['1'].talk;
    delete after.res['fluent'];
    const changes = changedParts(before, after);
    expect(
      changes
        .map((c) => `${c.kind}:${c.key}${c.deleted ? ' gone' : ''}`)
        .sort(),
    ).toEqual([
      'habit:1:talk gone',
      'log:l9',
      'material:fluent gone',
      'task:t1',
    ]);
    expect(changedParts(before, structuredClone(before))).toEqual([]);
  });

  it('applies deletions and moves a task to its new day', () => {
    const state = fullState();
    const next = applyParts(state, [
      { kind: 'log', key: 'l0', deleted: true },
      {
        kind: 'task',
        key: 't1',
        data: { d: '2026-12-09', t: 'Two applications', x: false },
      },
      { kind: 'habit', key: '1:noai', deleted: true },
      { kind: 'week-hours', key: '10', deleted: true },
      {
        kind: 'settings',
        key: 'me',
        data: { wh: 30, days: [1, 1, 1, 1, 1, 0, 0], mode: 'auto', refm: 1 },
      },
    ]);
    expect(next.logs.map((l) => l.id)).toEqual(['l1']);
    expect(next.tasks['2026-12-08'].map((t) => t.id)).toEqual(['t2']);
    expect(next.tasks['2026-12-09'].map((t) => t.id)).toEqual(['t1']);
    expect(next.hab['1']).toEqual({ talk: true });
    expect(next.set.ov).toEqual({});
    expect(next.set.wh).toBe(30);
    // The original is untouched.
    expect(state.logs).toHaveLength(2);
  });

  it("drops records that don't fit and kinds it doesn't know", () => {
    const state = fullState();
    const next = applyParts(state, [
      { kind: 'log', key: 'evil', data: { d: '2026-12-09', s: 99, h: 1 } },
      {
        kind: 'my-material',
        key: 'm2',
        data: { s: 1, t: 'x', u: 'javascript:alert(1)' },
      },
      { kind: 'estimate', key: '2', data: { h: 'lots' } },
      { kind: 'from-the-future', key: 'x', data: {} },
    ]);
    expect(next.logs.map((l) => l.id)).toEqual(['l0', 'l1']);
    expect(next.myres.map((m) => m.id)).toEqual(['m1']);
    expect(next.est['2']).toBeUndefined();
    expect(partId({ kind: 'log', key: 'a' })).toBe('log\u0000a');
  });
});
