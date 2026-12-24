import { START } from './dates';
import { allMaterials } from './materials';
import { gateChecks, trackModel } from './model';
import { PHASES, SKILLS } from './plan.data';
import { milestonesOf } from './roadmap';
import { parseBackup, type TrackState } from './state';
import { applyParts, changedParts } from './sync';

/**
 * A backup as the version before ADR-0059 wrote it: every kind of record it
 * had, on skills that are now in the plan, parked or moved to another phase.
 */
const BEFORE = {
  v: 1,
  set: {
    wh: 30,
    days: [1, 1, 1, 1, 1, 1, 0],
    ov: { 10: 15 },
    mode: 'plan',
    refm: 2,
  },
  est: { 14: 90, 24: 40 },
  done: { 5: '2026-12-16' },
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
    { id: 'l2', d: '2026-12-10', s: 14, h: 6, n: '', at: 2 },
    { id: 'l3', d: '2026-12-12', s: 24, h: 5, n: 'CAP model', at: 3 },
    { id: 'l4', d: '2026-12-14', s: 5, h: 10, n: '', at: 4 },
  ],
  tasks: {
    '2026-12-08': [{ id: 't1', t: 'Two applications', x: true }],
    '2026-12-15': [{ id: 't2', t: 'Mock interview', x: false }],
  },
  ms: {
    0: '2026-12-09',
    9: '2026-12-10',
    18: '2026-12-11',
    28: '2026-12-12',
    46: '2026-12-13',
  },
  gc: {
    '1-0': '2026-12-09',
    '1-1': '2026-12-10',
    '2-2': '2026-12-11',
    '4-0': '2026-12-12',
  },
  hab: { 1: { noai: true, bug: true, talk: true }, 2: { noai: true } },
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
  hist: { '2026-12-08': '2027-08-20', '2026-12-09': 'none' },
  res: { fluent: 'doing', aie: 'doing', 'cap-learn': 'done', u1: 'doing' },
  myres: [
    {
      id: 'u1',
      s: 24,
      t: 'A talk on CAP',
      u: 'https://example.com/cap',
      k: 'yt',
    },
  ],
  fp: { 1: '2026-12-08', 7: '2026-12-09' },
  pl: { fluent: 42, 'docker-2026': 600 },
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

const restore = (backup: unknown): TrackState => {
  const state = parseBackup(JSON.stringify(backup));
  if (!state) throw new Error('not a backup');
  return state;
};

/** The same backup with a record on every number that version knew. */
function everyNumber() {
  const day = '2026-12-20';
  const numbers = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const days = (ids: readonly (string | number)[]) =>
    Object.fromEntries(ids.map((id) => [id, day]));
  return {
    ...BEFORE,
    est: Object.fromEntries(numbers(1, 35).map((n) => [n, n + 1])),
    done: days(numbers(1, 35)),
    logs: numbers(1, 35).map((n) => ({
      id: `l${n}`,
      d: day,
      s: n,
      h: 1,
      n: '',
      at: n,
    })),
    ms: days(numbers(0, 46)),
    gc: days(
      [3, 4, 3, 4].flatMap((count, i) =>
        numbers(0, count - 1).map((j) => `${i + 1}-${j}`),
      ),
    ),
    fp: days(numbers(1, 24)),
  };
}

describe('a backup from before the job-first plan', () => {
  it('restores with nothing lost and nothing changed', () => {
    expect(restore(BEFORE)).toMatchObject(BEFORE);
    const all = everyNumber();
    expect(restore(all)).toMatchObject(all);
    // What is new starts empty.
    expect(restore(BEFORE)).toMatchObject({ can: {}, park: {} });
  });

  it('keeps every record on the skill, step or check it was made for', () => {
    const state = restore(BEFORE);
    const model = trackModel(state, START + 17);
    // Hours: in the plan, moved to another phase, and parked.
    expect(model.logged).toMatchObject({ 1: 4, 14: 6, 24: 5, 5: 10 });
    expect(model.estimate).toMatchObject({ 14: 90, 24: 40 });
    // Ticks: seen where they were made, even on what the plan has dropped.
    const ticked = SKILLS.flatMap((s) => milestonesOf(state, s.n))
      .filter((m) => m.done)
      .map((m) => Number(m.id))
      .sort((a, b) => a - b);
    expect(ticked).toEqual([0, 9, 18, 28, 46]);
    const checks = PHASES.flatMap((p) => gateChecks(state, p))
      .filter((c) => c.done)
      .map((c) => c.id);
    expect(checks).toEqual(['1-0', '1-1', '2-2', '4-0']);
    // Materials in use stay in sight, a paid one and their own included.
    const shown = allMaterials(state).map((m) => m.id);
    expect(shown).toEqual(expect.arrayContaining(['fluent', 'aie', 'u1']));
  });

  it("counts from the new plan's dates, and keeps the earlier ones", () => {
    const state = restore(BEFORE);
    expect(state.re).toEqual(BEFORE.re);
    expect(trackModel(state, START + 17).targets.moved).toBe(false);
  });

  it('goes to another device whole', () => {
    const state = restore(everyNumber());
    const blank = restore({ v: 1, logs: [] });
    const other = applyParts(blank, changedParts(blank, state));
    // When it was last changed belongs to each device.
    expect({ ...other, updated: 0 }).toEqual({ ...state, updated: 0 });
  });
});
