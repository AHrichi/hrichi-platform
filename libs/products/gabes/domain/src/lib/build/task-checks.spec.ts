import { describe, expect, it } from 'vitest';
import type { ForecastPoint } from '../weather';
import { GUIDES } from './guides';
import type {
  CourseElement,
  LibraryItem,
  Movement,
  MovementKind,
  Permit,
  TaskLimits,
} from './models';
import type { PalmState } from './palms';
import { STARTER_LIBRARY } from './starter-library';
import { stockLevels } from './stock';
import {
  busyPeople,
  canAgree,
  clashDays,
  conflictsOf,
  freeStart,
  GUIDE_WORK,
  planConflicts,
  type TaskChecks,
  taskChecks,
  weatherGap,
  workOf,
} from './task-checks';
import {
  blankTask,
  type TaskProgressEntry,
  taskProblems,
  taskViews,
  type WorkTask,
} from './tasks';

const DAY = '2027-01-10';
/** 07:00 in Tunis, an hour ahead of UTC. */
const NOW = new Date('2027-01-10T06:00:00Z');

const task = (id: string, extra: Partial<WorkTask> = {}): WorkTask => ({
  ...blankTask(id, DAY),
  title: `Task ${id}`,
  ...extra,
});
const at = (
  id: string,
  start: string,
  minutes: number | null,
  extra: Partial<WorkTask> = {},
) => task(id, { start, minutes, ...extra });

const element = (id: string, palmIds: readonly string[] = []): CourseElement =>
  ({ id, code: id.toUpperCase(), name: '', palmIds }) as CourseElement;

const tool = STARTER_LIBRARY.find((i) => i.category === 'tool') as LibraryItem;
const shackle = STARTER_LIBRARY.find(
  (i) => i.category === 'connector',
) as LibraryItem;

let move = 0;
const moved = (
  itemId: string,
  kind: MovementKind,
  quantity: number,
): Movement => ({
  id: `m${++move}`,
  itemId,
  kind,
  quantity,
  storeId: 's',
  toStoreId: null,
  elementId: null,
  batchId: null,
  at: `2027-01-0${1 + (move % 8)}T08:00:00Z`,
  note: '',
  photoIds: [],
});

const hour = (
  utc: string,
  extra: Partial<ForecastPoint> = {},
): ForecastPoint => ({
  at: utc,
  hours: 1,
  temperatureC: 20,
  windKmh: 10,
  gustKmh: null,
  fromDegrees: null,
  rainMm: 0,
  symbol: null,
  ...extra,
});

const permit = (extra: Partial<Permit> = {}): Permit => ({
  id: 'p',
  kind: 'height',
  elementId: null,
  place: 'Z-01',
  startsAt: '2027-01-10T06:00:00Z',
  endsAt: '2027-01-10T16:00:00Z',
  checks: [],
  issuedBy: '',
  closedAt: null,
  closeNote: '',
  ...extra,
});

interface World {
  readonly progress?: readonly TaskProgressEntry[];
  readonly elements?: readonly CourseElement[];
  readonly palms?: Readonly<Record<string, PalmState>>;
  readonly closed?: Readonly<Record<string, readonly ('fault' | 'upkeep')[]>>;
  readonly permits?: readonly Permit[];
  readonly limits?: readonly TaskLimits[];
  readonly movements?: readonly Movement[];
  readonly forecast?: readonly ForecastPoint[];
  readonly now?: Date;
}

function world(tasks: readonly WorkTask[], w: World = {}): TaskChecks {
  return taskChecks(
    {
      views: taskViews(
        new Map(tasks.map((t) => [t.id, t])),
        w.progress ?? [],
        DAY,
      ).values(),
      elements: new Map((w.elements ?? []).map((e) => [e.id, e])),
      palmStates: new Map(Object.entries(w.palms ?? {})),
      closed: new Map(Object.entries(w.closed ?? {})),
      permits: w.permits ?? [],
      limits: new Map((w.limits ?? []).map((l) => [l.task, l])),
      items: new Map(STARTER_LIBRARY.map((i) => [i.id, i])),
      levels: stockLevels(w.movements ?? []),
      movements: w.movements ?? [],
      forecast: w.forecast ?? [],
    },
    w.now ?? NOW,
  );
}

const kinds = (t: WorkTask, all: readonly WorkTask[], w?: World) =>
  conflictsOf(t, world(all, w)).map((c) => c.kind);

const step = (taskId: string, s: TaskProgressEntry['step']) => ({
  id: `${taskId}-${s}`,
  taskId,
  step: s,
  note: '',
  at: '2027-01-10T05:00:00Z',
  by: 'u',
});

describe('the same person twice', () => {
  const a = at('a', '08:00', 120, { people: ['ali', 'sami'] });

  it('is a clash when the hours meet, on both tasks', () => {
    const b = at('b', '09:30', 60, { people: ['ali'] });
    const w = world([a, b]);
    const [one] = conflictsOf(a, w);
    const [two] = conflictsOf(b, w);
    expect(one).toMatchObject({
      kind: 'person',
      level: 'clash',
      people: ['ali'],
      other: { id: 'b' },
    });
    expect(two).toMatchObject({ kind: 'person', other: { id: 'a' } });
    // One clash, said twice: it is counted and agreed once.
    expect(one?.key).toBe(two?.key);
    expect(clashDays([a, b], planConflicts(w))).toEqual([
      { day: DAY, count: 1 },
    ]);
  });

  it('is not one end to end, on another day, or once done', () => {
    const after = at('b', '10:00', 60, { people: ['ali'] });
    expect(kinds(a, [a, after])).toEqual([]);
    const tomorrow = { ...at('b', '08:00', 60), day: '2027-01-11' };
    expect(kinds(a, [a, { ...tomorrow, people: ['ali'] }])).toEqual([]);
    const b = at('b', '08:00', 60, { people: ['ali'] });
    expect(kinds(a, [a, b], { progress: [step('b', 'done')] })).toEqual([]);
  });

  it('with no length, holds only its start; with no start, never clashes', () => {
    const open = at('b', '09:00', null, { people: ['ali'] });
    expect(kinds(a, [a, open])).toEqual(['person']);
    const before = at('b', '07:00', null, { people: ['ali'] });
    expect(kinds(a, [a, before])).toEqual([]);
    const anytime = task('b', { people: ['ali'], minutes: 60 });
    expect(kinds(a, [a, anytime])).toEqual([]);
    expect(kinds(anytime, [a, anytime])).toEqual([]);
  });

  it('leaves out days that have passed: those tasks are late', () => {
    const old = { ...a, day: '2027-01-09' };
    const b = { ...at('b', '08:00', 60), day: '2027-01-09', people: ['ali'] };
    expect(kinds(old, [old, b])).toEqual([]);
  });

  it('checks a task still being typed against the rest, not itself', () => {
    const b = at('b', '09:00', 60, { people: ['ali'] });
    const typed = { ...a, start: '10:00' };
    expect(kinds(typed, [a, b])).toEqual([]);
    expect(kinds({ ...a, id: 'new' }, [b])).toEqual(['person']);
  });
});

describe('the same place twice', () => {
  const elements = [element('z1', ['p1', 'p2']), element('z2', ['p3'])];

  it('is one element, one palm, or an element and a palm it hangs on', () => {
    const a = at('a', '08:00', 60, { elementId: 'z1' });
    const same = at('b', '08:30', 60, { elementId: 'z1' });
    const palm = at('b', '08:30', 60, { palmId: 'p2' });
    const other = at('b', '08:30', 60, { elementId: 'z2', palmId: 'p3' });
    expect(kinds(a, [a, same], { elements })).toEqual(['place']);
    expect(kinds(a, [a, palm], { elements })).toEqual(['place']);
    expect(kinds(palm, [a, palm], { elements })).toEqual(['place']);
    expect(kinds(a, [a, other], { elements })).toEqual([]);
  });

  it('is said once when it is also the same person', () => {
    const a = at('a', '08:00', 60, { elementId: 'z1', people: ['ali'] });
    const b = at('b', '08:30', 60, { elementId: 'z1', people: ['ali'] });
    expect(kinds(a, [a, b], { elements })).toEqual(['person']);
  });
});

describe('the wrong order', () => {
  const dig = at('dig', '09:00', 120);

  it('says so when what comes first ends later', () => {
    const pour = at('pour', '10:00', 60, { after: ['dig'] });
    expect(kinds(pour, [dig, pour])).toEqual(['order']);
    // Said on the one that waits, not on both.
    expect(kinds(dig, [dig, pour])).toEqual([]);
    const tomorrow = { ...dig, day: '2027-01-11' };
    expect(kinds(pour, [tomorrow, pour])).toEqual(['order']);
  });

  it('is fine once what comes first is done, or ends in time', () => {
    const pour = at('pour', '11:00', 60, { after: ['dig'] });
    expect(kinds(pour, [dig, pour])).toEqual([]);
    const early = at('pour', '10:00', 60, { after: ['dig'] });
    expect(
      kinds(early, [dig, early], { progress: [step('dig', 'done')] }),
    ).toEqual([]);
  });

  it('is not also a clash of people', () => {
    const d = { ...dig, people: ['ali'] };
    const pour = at('pour', '10:00', 60, { after: ['dig'], people: ['ali'] });
    expect(kinds(pour, [d, pour])).toEqual(['order']);
  });
});

describe('tools and materials', () => {
  const needs = (itemId: string, quantity: number) => ({
    needs: [{ itemId, quantity }],
  });

  it('adds up a tool needed at once, at the busiest moment', () => {
    const movements = [moved(tool.id, 'counted', 2)];
    const a = at('a', '08:00', 240, needs(tool.id, 1));
    const b = at('b', '08:00', 60, needs(tool.id, 1));
    const c = at('c', '10:00', 60, needs(tool.id, 1));
    // b and c never overlap: two are enough.
    expect(kinds(a, [a, b, c], { movements })).toEqual([]);
    const d = at('d', '08:30', 60, needs(tool.id, 1));
    const w = world([a, b, c, d], { movements });
    expect(conflictsOf(a, w)).toMatchObject([
      { kind: 'tool', needed: 3, have: 2, level: 'clash' },
    ]);
    // The three of them, one clash.
    expect(clashDays([a, b, c, d], planConflicts(w))).toEqual([
      { day: DAY, count: 1 },
    ]);
  });

  it('counts a tool out on site as the park’s', () => {
    const movements = [
      moved(tool.id, 'received', 1),
      moved(tool.id, 'issued', 1),
    ];
    const a = at('a', '08:00', 60, needs(tool.id, 1));
    expect(kinds(a, [a], { movements })).toEqual([]);
    expect(
      kinds(at('a', '08:00', 60, needs(tool.id, 2)), [], { movements }),
    ).toEqual(['tool']);
  });

  it('says nothing about what was never counted', () => {
    const a = at('a', '08:00', 60, {
      needs: [
        { itemId: tool.id, quantity: 5 },
        { itemId: shackle.id, quantity: 50 },
      ],
    });
    expect(kinds(a, [a])).toEqual([]);
  });

  it('hands material out in the order of the plan', () => {
    const movements = [moved(shackle.id, 'received', 10)];
    const a = at('a', '08:00', 60, needs(shackle.id, 6));
    const b = at('b', '10:00', 60, needs(shackle.id, 6));
    expect(kinds(a, [a, b], { movements })).toEqual([]);
    expect(conflictsOf(b, world([a, b], { movements }))).toMatchObject([
      { kind: 'material', level: 'first', needed: 6, have: 4 },
    ]);
    // Under way, it has taken its own, and the store says so by itself.
    const progress = [step('a', 'started')];
    expect(kinds(b, [a, b], { movements, progress })).toEqual([]);
    expect(
      kinds(b, [a, b], { movements, progress: [step('b', 'started')] }),
    ).toEqual([]);
  });

  it('refuses a line with no item or no number', () => {
    const t = task('a', { needs: [{ itemId: '', quantity: 1 }] });
    expect(taskProblems(t, new Map())).toEqual(['needs']);
    expect(
      taskProblems({ ...t, needs: [{ itemId: 'x', quantity: 0 }] }, new Map()),
    ).toEqual(['needs']);
    expect(taskProblems({ ...t, needs: [] }, new Map())).toEqual([]);
  });
});

describe('the weather', () => {
  const windy = [
    hour('2027-01-10T08:00:00Z'),
    hour('2027-01-10T09:00:00Z', { windKmh: 60 }),
    hour('2027-01-10T10:00:00Z', { windKmh: 70 }),
    hour('2027-01-10T11:00:00Z'),
  ];

  it('is a clash only while the task is done, in park time', () => {
    const t = at('a', '09:00', 120, { work: ['height'] });
    const permits = [permit()];
    expect(
      conflictsOf(t, world([t], { forecast: windy, permits })),
    ).toMatchObject([
      {
        kind: 'weather',
        level: 'clash',
        reasons: ['wind'],
        work: ['height'],
        from: '10:00',
        to: '11:00',
      },
    ]);
    const after = at('a', '12:00', 60, { work: ['height'] });
    expect(kinds(after, [after], { forecast: windy, permits })).toEqual([]);
  });

  it('looks at the working day when the task has no hour', () => {
    const t = task('a', { work: ['height'] });
    const permits = [permit()];
    expect(
      conflictsOf(t, world([t], { forecast: windy, permits })),
    ).toMatchObject([{ kind: 'weather', from: '10:00', to: '12:00' }]);
    const night = [hour('2027-01-10T21:00:00Z', { windKmh: 90 })];
    expect(kinds(t, [t], { forecast: night, permits })).toEqual([]);
  });

  it('follows a long step past midnight', () => {
    const t = { ...at('a', '06:00', 60, { work: ['painting'] as const }) };
    const day = { ...t, day: '2027-01-11' };
    // 01:00 to 07:00 in Tunis on the 11th; then 23:00 to 05:00.
    const wet = hour('2027-01-11T00:00:00Z', { hours: 6, rainMm: 6 });
    expect(kinds(day, [day], { forecast: [wet] })).toEqual(['weather']);
    const over = hour('2027-01-10T22:00:00Z', { hours: 6, rainMm: 6 });
    expect(kinds(day, [day], { forecast: [over] })).toEqual([]);
    const early = { ...day, start: '04:00' };
    expect(kinds(early, [early], { forecast: [over] })).toEqual(['weather']);
  });

  it('reads the owner’s limits before the norms', () => {
    const t = at('a', '10:00', 60, { work: ['lifting'] });
    const forecast = windy;
    // No norm gives a wind for lifting: it depends on the load chart.
    expect(kinds(t, [t], { forecast })).toEqual([]);
    expect(weatherGap(t, world([t], { forecast }))).toEqual({
      why: 'no-limits',
      work: ['lifting'],
    });
    const limits: TaskLimits[] = [
      {
        task: 'lifting',
        maxWindKmh: 30,
        maxRainMm: null,
        minTempC: null,
        maxTempC: null,
        source: 'Load chart',
      },
    ];
    expect(kinds(t, [t], { forecast, limits })).toEqual(['weather']);
  });

  it('says when no forecast reaches the day', () => {
    const t = task('a', { work: ['height'] });
    expect(weatherGap(t, world([t]))).toEqual({ why: 'no-forecast' });
    expect(weatherGap(t, world([t], { forecast: windy }))).toBeNull();
    expect(weatherGap(task('a'), world([]))).toBeNull();
  });
});

describe('before starting', () => {
  it('asks for a permit that covers the hours and the place', () => {
    const t = at('a', '09:00', 60, { work: ['height'], elementId: 'z1' });
    expect(kinds(t, [t])).toEqual(['permit']);
    expect(kinds(t, [t], { permits: [permit()] })).toEqual([]);
    expect(kinds(t, [t], { permits: [permit({ elementId: 'z1' })] })).toEqual(
      [],
    );
    for (const wrong of [
      permit({ kind: 'hot-work' }),
      permit({ elementId: 'z2' }),
      permit({ closedAt: '2027-01-10T07:00:00Z' }),
      // 09:00 to 09:30 in Tunis: it ends before the task does.
      permit({
        startsAt: '2027-01-10T08:00:00Z',
        endsAt: '2027-01-10T08:30:00Z',
      }),
    ]) {
      expect(kinds(t, [t], { permits: [wrong] })).toEqual(['permit']);
    }
  });

  it('asks for a late task’s permit today', () => {
    const t = { ...at('a', '09:00', 60), day: '2027-01-08' };
    const late: WorkTask = { ...t, work: ['welding'] };
    expect(kinds(late, [late])).toEqual(['permit']);
    expect(
      kinds(late, [late], { permits: [permit({ kind: 'hot-work' })] }),
    ).toEqual([]);
  });

  it('names the palms a pull would load before their sign-off', () => {
    const elements = [element('z1', ['p1', 'p2'])];
    const t = task('a', { guideId: 'guide-tensioning', elementId: 'z1' });
    const palms = { p1: 'signed', p2: 'over-accepted' } as const;
    expect(conflictsOf(t, world([t], { elements, palms }))).toMatchObject([
      { kind: 'palm', level: 'first', palmIds: ['p2'] },
    ]);
    // Testing or wrapping a palm is how it gets signed off.
    const test_ = { ...t, guideId: 'guide-pull-test' };
    expect(kinds(test_, [test_], { elements, palms })).toEqual([]);
  });

  it('says an element is closed, and why', () => {
    const t = task('a', { elementId: 'z1' });
    expect(
      conflictsOf(t, world([t], { closed: { z1: ['fault'] } })),
    ).toMatchObject([{ kind: 'closed', level: 'first', why: ['fault'] }]);
  });

  it('is not counted as a clash of the plan', () => {
    const t = task('a', { work: ['height'], elementId: 'z1' });
    const w = world([t], { closed: { z1: ['upkeep'] } });
    expect(clashDays([t], planConflicts(w))).toEqual([]);
  });
});

describe('what the owner is fine with', () => {
  const a = at('a', '08:00', 60, { elementId: 'z1' });
  const b = at('b', '08:00', 60, { elementId: 'z1' });

  it('is agreed on both tasks, and comes back on another day', () => {
    const [c] = conflictsOf(a, world([a, b]));
    const fine = { ...a, agreed: [c?.key ?? ''] };
    const w = world([fine, b]);
    expect(conflictsOf(fine, w)[0]?.agreed).toBe(true);
    expect(conflictsOf(b, w)[0]?.agreed).toBe(true);
    expect(clashDays([fine, b], planConflicts(w))).toEqual([]);
    const moved_ = [fine, b].map((t) => ({ ...t, day: '2027-01-12' }));
    expect(conflictsOf(moved_[0] as WorkTask, world(moved_))[0]?.agreed).toBe(
      false,
    );
  });

  it('is never the weather, a permit, a palm or the order', () => {
    const t = at('t', '10:00', 60, { work: ['height'], after: ['late'] });
    const late = at('late', '10:00', 60);
    const found = conflictsOf(
      t,
      world([t, late], {
        forecast: [hour('2027-01-10T09:00:00Z', { windKmh: 90 })],
      }),
    );
    expect(found.map((c) => c.kind)).toEqual(['order', 'weather', 'permit']);
    expect(found.some(canAgree)).toBe(false);
    expect(conflictsOf(a, world([a, b])).every(canAgree)).toBe(true);
  });
});

describe('putting it right', () => {
  it('says who is busy at those hours, and with what', () => {
    const a = at('a', '08:00', 60, { people: ['ali'] });
    const b = at('b', '08:30', 60);
    const busy = busyPeople(b, world([a, b]));
    expect([...busy].map(([p, t]) => [p, t.id])).toEqual([['ali', 'a']]);
    expect(busyPeople(task('b'), world([a])).size).toBe(0);
  });

  it('finds the nearest free start, later first', () => {
    const a = at('a', '08:00', 120, { people: ['ali'] });
    const b = at('b', '09:00', 60, { people: ['ali'] });
    expect(freeStart(b, world([a, b]))).toBe('10:00');
    // Nothing to put right.
    expect(freeStart(at('b', '10:00', 60), world([a]))).toBeNull();
    // The rest of the day is taken: before it, but not in the past.
    const long = at('a', '09:00', 660, { people: ['ali'] });
    expect(freeStart(b, world([long, b]))).toBe('08:00');
    const noon = new Date('2027-01-10T11:00:00Z');
    expect(freeStart(b, world([long, b], { now: noon }))).toBeNull();
  });

  it('waits for the wind to drop as well', () => {
    const t = at('a', '10:00', 60, { work: ['height'] });
    const forecast = [
      hour('2027-01-10T09:00:00Z', { windKmh: 60 }),
      hour('2027-01-10T10:00:00Z', { windKmh: 60 }),
      hour('2027-01-10T11:00:00Z'),
    ];
    expect(freeStart(t, world([t], { forecast }))).toBe('12:00');
  });
});

describe('what a guide’s work involves', () => {
  it('names real guides, and adds what is ticked', () => {
    const ids = new Set(GUIDES.map((g) => g.id));
    for (const id of Object.keys(GUIDE_WORK)) expect(ids).toContain(id);
    expect(
      workOf({ guideId: 'guide-harness', work: ['welding', 'height'] }),
    ).toEqual(['welding', 'height']);
    expect(workOf({ guideId: null })).toEqual([]);
  });

  it('asks for a permit wherever the guide itself does', () => {
    const asks = GUIDES.filter((g) =>
      g.before.some((b) => /permit is open/i.test(b.en)),
    ).map((g) => g.id);
    expect(asks.sort()).toEqual(['guide-harness', 'guide-stick-welding']);
    for (const id of asks) {
      const t = task('a', { guideId: id });
      expect(kinds(t, [t])).toEqual(['permit']);
    }
  });
});
