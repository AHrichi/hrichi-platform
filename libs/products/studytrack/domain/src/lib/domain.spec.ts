import { jsonBytes, syncSpecProblems } from '@ah/shared/sync';
import {
  BASE_HOURS,
  dayNumber,
  isoDay,
  isIsoDay,
  parseDay,
  START,
  TARGET_END,
  weekday,
  weekOf,
} from './dates';
import { applicationTarget, jobOdds } from './jobs';
import { type Card, newCard } from './review';
import {
  FLUENT_CHAPTERS,
  FLUENT_CORE,
  MATERIALS,
  OPTIONAL_MATERIALS,
  PHASE_MAIN,
} from './materials.data';
import { allMaterials, materialsFor, skillMaterials } from './materials';
import {
  currentSkill,
  endStanding,
  gateStanding,
  lateness,
  trackModel,
} from './model';
import { baseHours } from './targets';
import {
  MILESTONES,
  NEVER_DROP,
  PHASES,
  SKILLS,
  STUDY_ORDER,
  studyRank,
} from './plan.data';
import {
  blankState,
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

  it("holds the plan's 885 hours: 25 a week, 10 in week 24, a buffer week", () => {
    let total = 0;
    for (let d = START; d <= TARGET_END; d++) total += baseHours(d);
    expect(total).toBe(BASE_HOURS);
  });
});

describe('the plan data', () => {
  it('numbers the 35 skills in order, each in a phase', () => {
    expect(SKILLS.map((s) => s.n)).toEqual(
      Array.from({ length: 35 }, (_, i) => i + 1),
    );
    expect(SKILLS.find((s) => s.n === 14)).toMatchObject({
      name: 'Java and Spring Boot gateway',
      hours: 85,
    });
    expect(PHASES.map((p) => p.gate)).toEqual([
      '2027-01-31',
      '2027-04-11',
      '2027-05-16',
      '2027-08-22',
    ]);
  });

  it('points every milestone, material and chapter at a real skill', () => {
    for (const m of MILESTONES) expect(SKILLS[m.skill - 1]).toBeDefined();
    const ids = new Set<string>();
    for (const m of MATERIALS) {
      expect(ids.has(m.id), m.id).toBe(false);
      ids.add(m.id);
      expect(m.url).toMatch(/^https:\/\//);
      for (const s of m.skills) expect(SKILLS[s - 1]).toBeDefined();
    }
    expect(MATERIALS).toHaveLength(73);
    for (const list of Object.values(PHASE_MAIN)) {
      for (const id of list) expect(ids.has(id), id).toBe(true);
    }
    for (const id of OPTIONAL_MATERIALS) expect(ids.has(id), id).toBe(true);
    expect(FLUENT_CHAPTERS).toHaveLength(25);
    expect(FLUENT_CORE).toHaveLength(13);
  });
});

describe('system design in the plan', () => {
  it('studies the fundamentals (#35) at the end of phase 1, before #9', () => {
    expect(SKILLS[34]).toMatchObject({
      n: 35,
      name: 'System design fundamentals',
      phase: 1,
      hours: 15,
    });
    expect(STUDY_ORDER.map((s) => s.n).slice(0, 10)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 35, 9,
    ]);
    expect(studyRank(35)).toBe(8);
    expect(STUDY_ORDER).toHaveLength(SKILLS.length);
  });

  it('schedules #35 after #8 and before #9, inside phase 1', () => {
    const state = blankState();
    for (let n = 1; n <= 7; n++) state.done[n] = '2026-12-08';
    const model = trackModel(state, START);
    expect(currentSkill(model)).toBe(8);
    const end = model.plan.end;
    expect(end[35]).toBeGreaterThanOrEqual(end[8]);
    expect(end[9]).toBeGreaterThan(end[35]);
    // #8 is 20 h at 5 a day: #35 starts on the fifth study day.
    expect(model.plan.alloc[START + 4]).toEqual([[35, 5]]);
  });

  it('keeps the fundamentals when the plan runs late, with three milestones', () => {
    expect(NEVER_DROP).toContain(35);
    expect(MILESTONES.filter((m) => m.skill === 35)).toHaveLength(3);
    expect(MATERIALS.find((m) => m.id === 'sd-course')?.skills).toEqual([
      35, 20,
    ]);
  });
});

describe('the model', () => {
  it('plans 5 hours of skill #1 on the first day and ends near the target', () => {
    const model = trackModel(blankState(), START);
    expect(model.plan.alloc[START]).toEqual([[1, 5]]);
    expect(model.capacity(day('2026-12-12'))).toBe(0);
    expect(currentSkill(model)).toBe(1);
    expect(model.usesPace).toBe(false);
    expect(model.end).not.toBeNull();
    expect(model.gates).toHaveLength(4);
    expect(model.totalEstimate).toBe(
      SKILLS.reduce((sum, s) => sum + s.hours, 0),
    );
  });

  it('counts logged hours, done skills and the 5-hour rule over an estimate', () => {
    const state = withLogs([
      { d: '2026-12-07', s: 1, h: 4 },
      { d: '2026-12-08', s: 2, h: 25 },
    ]);
    state.done['3'] = '2026-12-08';
    const model = trackModel(state, day('2026-12-08'));
    expect(model.logged[1]).toBe(4);
    expect(model.remaining[1]).toBe(26);
    // #2 is 20 h; 25 logged and not done: 5 more.
    expect(model.remaining[2]).toBe(5);
    expect(model.remaining[3]).toBe(0);
    expect(model.earned).toBe(4 + 20 + 40);
    expect(model.loggedToday).toBe(25);
  });

  it('uses the 14-day pace after a week of data, unless set to the plan', () => {
    const logs = Array.from({ length: 10 }, (_, i) => ({
      d: isoDay(START + i),
      s: 1,
      h: 2,
    }));
    const state = withLogs(logs);
    const today = START + 10;
    const model = trackModel(state, today);
    expect(model.paceReady).toBe(true);
    expect(model.pace).toBeCloseTo(2);
    expect(model.usesPace).toBe(true);
    expect(model.end).toBe(model.endAtPace);
    expect(model.endAtPace as number).toBeGreaterThan(
      model.endAtPlan as number,
    );

    state.set.mode = 'plan';
    expect(trackModel(state, today).end).toBe(model.endAtPlan);
  });

  it('follows week overrides and study days', () => {
    const state = blankState();
    state.set.ov['2'] = 10;
    state.set.days = [1, 1, 0, 0, 0, 0, 0];
    const model = trackModel(state, START);
    expect(model.capacity(START)).toBe(12.5);
    expect(model.capacity(START + 2)).toBe(0);
    expect(model.capacity(START + 7)).toBe(5);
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
    expect(lateness(1911)).toBe('about 5 years late');
  });
});

describe('job odds', () => {
  it('expects 1.5 applications a week, then 3.5', () => {
    expect(applicationTarget(START + 13)).toBeCloseTo(3);
    expect(applicationTarget(START + 8 * 7 - 1)).toBeCloseTo(12);
  });

  it('counts missing applications at 5% until there are 20', () => {
    const state = blankState();
    const odds = jobOdds(state, trackModel(state, START));
    expect(odds.rate).toBeCloseTo(0.05);
    expect(odds.chance).toBeGreaterThan(0);
    expect(odds.chanceWithReferrals).toBeGreaterThan(odds.chance);
  });
});

describe('materials', () => {
  it("lists a skill's own materials, then Fluent Python, optional ones last", () => {
    const list = materialsFor(2, MATERIALS).map((m) => m.id);
    const own = MATERIALS.filter(
      (m) => m.skills[0] === 2 && !OPTIONAL_MATERIALS.has(m.id),
    ).map((m) => m.id);
    expect(list.slice(0, own.length)).toEqual(own);
    expect(list[own.length]).toBe('fluent');
    expect(list.at(-1)).toBe('fcc-api');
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
    const again = skillMaterials(state, 2, allMaterials(state), seen, 2);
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
        { id: 'b', d: '2026-12-07', s: 40, h: 2 },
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
    { d: '2026-12-08', s: 1, h: 3 },
  ]);
  state.set.wh = 22;
  state.set.ov['10'] = 15;
  state.est['14'] = 90;
  state.done['5'] = '2026-12-08';
  state.tasks['2026-12-08'] = [
    { id: 't1', t: 'Two applications', x: false },
    { id: 't2', t: 'No-AI session', x: true },
  ];
  state.ms['3'] = '2026-12-08';
  state.gc['2-1'] = '2026-12-08';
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
