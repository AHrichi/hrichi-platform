import { addDays } from '../dates';
import { parkDay } from '../status';
import { type ForecastPoint, parkClock } from '../weather';
import { limitsFor, hasLimits, stepVerdict } from './build-weather';
import {
  BUILD_TASKS,
  type BuildTask,
  type CourseElement,
  type LibraryItem,
  type Movement,
  type Permit,
  type PermitKind,
  type TaskLimits,
} from './models';
import { palmUsable, type PalmState } from './palms';
import { type Levels, totalOf } from './stock';
import type { TaskView, WorkTask } from './tasks';

/**
 * Conflict checks (ADR-0057): what would go wrong with the plan, said
 * before anyone is on site. Nothing here is recorded: it is worked out from
 * the tasks and what the app already knows (the elements, the palms, the
 * permits, the stock, the forecast), so it is right again as soon as one of
 * them changes, and it works with no signal.
 *
 * It only ever says; it never stops anyone from planning or starting.
 */

/**
 * - `clash`: the plan can't happen as written; change it.
 * - `first`: something to have, to open or to know before starting.
 */
export type ConflictLevel = 'clash' | 'first';

interface Found {
  /** The same on both tasks of a pair, so it is counted and agreed once. */
  readonly key: string;
  readonly level: ConflictLevel;
  /** The owner looked at it and is fine with it. */
  readonly agreed: boolean;
}

export type TaskConflict =
  /** Someone is on two tasks at once. */
  | (Found & {
      readonly kind: 'person';
      readonly people: readonly string[];
      readonly other: WorkTask;
    })
  /** Two tasks at one element or palm at once. */
  | (Found & { readonly kind: 'place'; readonly other: WorkTask })
  /** More of a tool needed at once than there is. */
  | (Found & {
      readonly kind: 'tool';
      readonly itemId: string;
      readonly needed: number;
      readonly have: number;
      readonly others: readonly WorkTask[];
    })
  /** What it comes after ends later than it starts. */
  | (Found & { readonly kind: 'order'; readonly other: WorkTask })
  /** The forecast is past a limit while it is done. */
  | (Found & {
      readonly kind: 'weather';
      readonly work: readonly BuildTask[];
      readonly reasons: readonly WeatherReason[];
      /** HH:MM, inside the task's own hours. */
      readonly from: string;
      readonly to: string;
    })
  /** Not enough left once the tasks before it have taken theirs. */
  | (Found & {
      readonly kind: 'material';
      readonly itemId: string;
      readonly needed: number;
      readonly have: number;
    })
  /** The work needs a permit, and none open covers it. */
  | (Found & { readonly kind: 'permit'; readonly permit: PermitKind })
  /** It loads a palm nobody has signed off. */
  | (Found & { readonly kind: 'palm'; readonly palmIds: readonly string[] })
  /** The element is closed: a fault, or upkeep overdue. */
  | (Found & {
      readonly kind: 'closed';
      readonly why: readonly ('fault' | 'upkeep')[];
    });

export type TaskConflictKind = TaskConflict['kind'];
export type WeatherReason = 'wind' | 'rain' | 'cold' | 'heat';

/** Clashes that can be right on purpose: two people working side by side. */
const CAN_AGREE: ReadonlySet<TaskConflictKind> = new Set<TaskConflictKind>([
  'person',
  'place',
  'tool',
]);

/** The owner may call it fine. Never the weather, a permit or a palm. */
export function canAgree(c: TaskConflict): boolean {
  return CAN_AGREE.has(c.kind);
}

// ------------------------------------------------------ what a guide says --

interface GuideWork {
  readonly work?: readonly BuildTask[];
  /** It puts a pull on a palm. */
  readonly loadsPalms?: boolean;
}

/**
 * What a guide's work involves, from the guide's own "before you start":
 * the welding guide asks for a hot-work permit, the harness guide for a
 * height permit, tensioning and the cable puller for palms signed off.
 * Nothing is added to what they say; the owner ticks the rest on the task.
 */
export const GUIDE_WORK: Readonly<Record<string, GuideWork>> = {
  'guide-stick-welding': { work: ['welding'] },
  'guide-harness': { work: ['height'] },
  'guide-timber-treatment': { work: ['painting'] },
  'guide-tensioning': { loadsPalms: true },
  'guide-cable-puller': { loadsPalms: true },
};

/** The permit a kind of work needs. */
const PERMIT_FOR: Partial<Record<BuildTask, PermitKind>> = {
  welding: 'hot-work',
  height: 'height',
};

/** The kinds of work in a task: its guide's, and those ticked. */
export function workOf(
  t: Pick<WorkTask, 'guideId' | 'work'>,
): readonly BuildTask[] {
  const all = new Set<BuildTask>([
    ...((t.guideId && GUIDE_WORK[t.guideId]?.work) || []),
    ...(t.work ?? []),
  ]);
  return BUILD_TASKS.filter((w) => all.has(w));
}

/** Things used and given back, unlike what a job uses up. */
export function isReusable(item: Pick<LibraryItem, 'category'>): boolean {
  return item.category === 'tool' || item.category === 'ppe';
}

// ----------------------------------------------------------- what is known --

/** What the checks read, all of it already on the phone. */
export interface TaskChecksInput {
  readonly views: Iterable<TaskView>;
  readonly elements: ReadonlyMap<string, CourseElement>;
  readonly palmStates: ReadonlyMap<string, PalmState>;
  /** Elements closed until someone acts, and why. */
  readonly closed: ReadonlyMap<string, readonly ('fault' | 'upkeep')[]>;
  readonly permits: Iterable<Permit>;
  readonly limits: ReadonlyMap<string, TaskLimits>;
  readonly items: ReadonlyMap<string, LibraryItem>;
  readonly levels: Levels;
  readonly movements: readonly Movement[];
  /** The forecast's steps; empty when there is none. */
  readonly forecast: readonly ForecastPoint[];
}

export interface TaskChecks {
  readonly today: string;
  /** Minutes since midnight, park time. */
  readonly nowMinute: number;
  /** Tasks not done, in the order they are planned. */
  readonly open: readonly TaskView[];
  readonly input: TaskChecksInput;
  readonly permits: readonly {
    readonly permit: Permit;
    readonly from: string;
    readonly to: string;
  }[];
  readonly weather: readonly {
    readonly point: ForecastPoint;
    readonly day: string;
    readonly minute: number;
  }[];
  /** How many of each item the park has; absent when never counted. */
  readonly owned: ReadonlyMap<string, number>;
}

const clockMinute = (clock: string): number => {
  const [h, m] = clock.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

const minuteClock = (minute: number): string => {
  const m = Math.max(0, Math.min(24 * 60, minute));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Readies what every check shares, so a page works it out once. */
export function taskChecks(input: TaskChecksInput, now: Date): TaskChecks {
  const stamp = (iso: string) => {
    const at = new Date(iso);
    return `${parkDay(at)} ${parkClock(at)}`;
  };
  return {
    today: parkDay(now),
    nowMinute: clockMinute(parkClock(now)),
    open: [...input.views]
      .filter((v) => v.status !== 'done')
      .sort((a, b) => byPlan(a.task, b.task)),
    input,
    permits: [...input.permits]
      .filter((p) => !p.closedAt)
      .map((permit) => ({
        permit,
        from: stamp(permit.startsAt),
        to: stamp(permit.endsAt),
      })),
    weather: input.forecast
      .filter(
        (p) => new Date(p.at).getTime() + p.hours * 3_600_000 > now.getTime(),
      )
      .map((point) => {
        const at = new Date(point.at);
        return {
          point,
          day: parkDay(at),
          minute: clockMinute(parkClock(at)),
        };
      }),
    owned: ownedItems(input),
  };
}

/** By day, then hour (no hour last), then id so every phone agrees. */
function byPlan(a: WorkTask, b: WorkTask): number {
  return (
    a.day.localeCompare(b.day) ||
    (a.start ?? '99:99').localeCompare(b.start ?? '99:99') ||
    a.id.localeCompare(b.id)
  );
}

/** Under way: what it needs has left the store. */
const underWay = (v: TaskView): boolean =>
  v.status === 'started' || v.status === 'stuck';

/**
 * What the park has of each item, where anyone ever counted or received
 * some. A tool out on site is still the park's, so what was issued and not
 * returned counts for things used again.
 */
function ownedItems(input: TaskChecksInput): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  const away = new Map<string, number>();
  for (const m of input.movements) {
    out.set(m.itemId, 0);
    if (m.kind === 'issued' || m.kind === 'returned') {
      const sign = m.kind === 'issued' ? 1 : -1;
      away.set(m.itemId, (away.get(m.itemId) ?? 0) + sign * m.quantity);
    }
  }
  for (const id of out.keys()) {
    const item = input.items.get(id);
    const lent = item && isReusable(item) ? Math.max(0, away.get(id) ?? 0) : 0;
    out.set(id, Math.max(0, totalOf(input.levels, id)) + lent);
  }
  return out;
}

// ---------------------------------------------------------------- the hours --

interface Span {
  readonly from: number;
  readonly to: number;
}

/**
 * The minutes a task takes. With no length known it holds only its start,
 * so another task is a clash when it is going on at that moment; with no
 * start it fits around the others and is never one.
 */
function spanOf(t: Pick<WorkTask, 'start' | 'minutes'>): Span | null {
  if (!t.start) return null;
  const from = clockMinute(t.start);
  return { from, to: from + (t.minutes ?? 1) };
}

function together(a: WorkTask, b: WorkTask): boolean {
  if (a.day !== b.day) return false;
  const x = spanOf(a);
  const y = spanOf(b);
  return !!x && !!y && x.from < y.to && y.from < x.to;
}

/** The hours looked at when a task has none of its own. */
const DAY_FROM = 7 * 60;
const DAY_TO = 18 * 60;

// ------------------------------------------------------------ the conflicts --

const pair = (a: WorkTask, b: WorkTask) => [a.id, b.id].sort().join('+');

/**
 * Everything wrong with one task, clashes first. `task` may be one being
 * typed: it is read as given, and its saved version is left out.
 */
export function conflictsOf(
  task: WorkTask,
  checks: TaskChecks,
): readonly TaskConflict[] {
  const others = checks.open.map((v) => v.task).filter((t) => t.id !== task.id);
  const out: TaskConflict[] = [];
  const agreed = (key: string, ...with_: readonly WorkTask[]): boolean =>
    [task, ...with_].some((t) => t.agreed?.includes(key));

  // A day that has passed is late, not a clash.
  if (task.day >= checks.today) {
    for (const other of others) {
      if (task.after.includes(other.id) && isAfter(other, task)) {
        out.push({
          kind: 'order',
          key: `order:${pair(task, other)}`,
          level: 'clash',
          agreed: false,
          other,
        });
        continue;
      }
      // One that waits for this one has the wrong order said on itself.
      if (other.after.includes(task.id) && isAfter(task, other)) continue;
      if (!together(task, other)) continue;
      const people = task.people.filter((p) => other.people.includes(p));
      if (people.length > 0) {
        const key = `person:${pair(task, other)}:${task.day}:${[...people].sort().join('+')}`;
        out.push({
          kind: 'person',
          key,
          level: 'clash',
          agreed: agreed(key, other),
          people,
          other,
        });
      } else if (samePlace(task, other, checks.input.elements)) {
        const key = `place:${pair(task, other)}:${task.day}`;
        out.push({
          kind: 'place',
          key,
          level: 'clash',
          agreed: agreed(key, other),
          other,
        });
      }
    }
    out.push(...toolClashes(task, others, checks, agreed));
    const weather = weatherClash(task, checks);
    if (weather) out.push(weather);
  }

  out.push(...materialShort(task, checks));
  out.push(...permitsMissing(task, checks));
  out.push(...palmsNotReady(task, checks));
  const why = task.elementId ? checks.input.closed.get(task.elementId) : null;
  if (why) {
    out.push({
      kind: 'closed',
      key: `closed:${task.id}`,
      level: 'first',
      agreed: false,
      why,
    });
  }
  return out;
}

/** `first` is planned for later than `then` begins. */
function isAfter(first: WorkTask, then: WorkTask): boolean {
  if (first.day !== then.day) return first.day > then.day;
  const a = spanOf(first);
  const b = spanOf(then);
  return !!a && !!b && a.to > b.from;
}

/** One element, one palm, or an element and a palm it hangs on. */
function samePlace(
  a: WorkTask,
  b: WorkTask,
  elements: ReadonlyMap<string, CourseElement>,
): boolean {
  if (a.elementId && a.elementId === b.elementId) return true;
  if (a.palmId && a.palmId === b.palmId) return true;
  const hangs = (t: WorkTask, palmId: string | null) =>
    !!palmId &&
    !!t.elementId &&
    !!elements.get(t.elementId)?.palmIds.includes(palmId);
  return hangs(a, b.palmId) || hangs(b, a.palmId);
}

const needOf = (t: WorkTask, itemId: string): number =>
  (t.needs ?? [])
    .filter((n) => n.itemId === itemId)
    .reduce((sum, n) => sum + n.quantity, 0);

const itemsOf = (t: WorkTask): readonly string[] => [
  ...new Set((t.needs ?? []).map((n) => n.itemId).filter(Boolean)),
];

function toolClashes(
  task: WorkTask,
  others: readonly WorkTask[],
  checks: TaskChecks,
  agreed: (key: string, ...with_: readonly WorkTask[]) => boolean,
): readonly TaskConflict[] {
  const out: TaskConflict[] = [];
  for (const itemId of itemsOf(task)) {
    const item = checks.input.items.get(itemId);
    const have = checks.owned.get(itemId);
    // Never counted: nothing is known, so nothing is said.
    if (!item || have === undefined || !isReusable(item)) continue;
    const mine = needOf(task, itemId);
    const beside = others.filter(
      (o) => needOf(o, itemId) > 0 && together(task, o),
    );
    // The busiest moment of this task: use only grows when one starts.
    const moments = [task, ...beside]
      .map((t) => spanOf(t)?.from ?? 0)
      .filter((m) => {
        const s = spanOf(task);
        return !s || (m >= s.from && m < s.to);
      });
    let needed = mine;
    let with_: readonly WorkTask[] = [];
    for (const m of moments) {
      const on = beside.filter((o) => {
        const s = spanOf(o);
        return !!s && s.from <= m && m < s.to;
      });
      const sum = mine + on.reduce((n, o) => n + needOf(o, itemId), 0);
      if (sum > needed) {
        needed = sum;
        with_ = on;
      }
    }
    if (needed <= have) continue;
    const ids = [task, ...with_].map((t) => t.id).sort();
    const key = `tool:${itemId}:${ids.join('+')}:${task.day}`;
    out.push({
      kind: 'tool',
      key,
      level: 'clash',
      agreed: agreed(key, ...with_),
      itemId,
      needed,
      have,
      others: with_,
    });
  }
  return out;
}

function weatherClash(task: WorkTask, checks: TaskChecks): TaskConflict | null {
  const work = workOf(task);
  if (work.length === 0) return null;
  const own = spanOf(task);
  const span: Span = own
    ? { from: own.from, to: own.from + (task.minutes ?? 60) }
    : { from: DAY_FROM, to: DAY_TO };
  const reasons = new Set<WeatherReason>();
  const kinds = new Set<BuildTask>();
  let from = Infinity;
  let to = -Infinity;
  for (const w of checks.weather) {
    // A step can begin the evening before and last past midnight.
    const start =
      w.day === task.day
        ? w.minute
        : w.day === addDays(task.day, -1)
          ? w.minute - 24 * 60
          : null;
    if (start === null) continue;
    const end = start + w.point.hours * 60;
    if (start >= span.to || end <= span.from) continue;
    for (const kind of work) {
      const { limits } = limitsFor(kind, checks.input.limits.get(kind));
      const verdict = stepVerdict(w.point, limits);
      if (verdict.state !== 'off') continue;
      kinds.add(kind);
      for (const r of verdict.reasons) reasons.add(r);
      from = Math.min(from, Math.max(start, span.from));
      to = Math.max(to, Math.min(end, span.to));
    }
  }
  if (kinds.size === 0) return null;
  return {
    kind: 'weather',
    key: `weather:${task.id}`,
    level: 'clash',
    agreed: false,
    work: work.filter((w) => kinds.has(w)),
    reasons: [...reasons],
    from: minuteClock(from),
    to: minuteClock(to),
  };
}

/**
 * Materials, handed out in the order the tasks are planned: a task is
 * short when what is left after the ones before it isn't enough. Once
 * started, a task has taken its own from the store.
 */
function materialShort(
  task: WorkTask,
  checks: TaskChecks,
): readonly TaskConflict[] {
  if (checks.open.some((v) => v.task.id === task.id && underWay(v))) return [];
  const before = checks.open.filter(
    (v) => v.task.id !== task.id && !underWay(v) && byPlan(v.task, task) < 0,
  );
  const out: TaskConflict[] = [];
  for (const itemId of itemsOf(task)) {
    const item = checks.input.items.get(itemId);
    const owned = checks.owned.get(itemId);
    if (!item || owned === undefined || isReusable(item)) continue;
    const taken = before.reduce((n, v) => n + needOf(v.task, itemId), 0);
    // Never a floating-point leftover: a millimetre on a reel is enough.
    const have = Math.max(0, Math.round((owned - taken) * 1000) / 1000);
    const needed = needOf(task, itemId);
    if (needed <= have) continue;
    out.push({
      kind: 'material',
      key: `material:${itemId}:${task.id}`,
      level: 'first',
      agreed: false,
      itemId,
      needed,
      have,
    });
  }
  return out;
}

function permitsMissing(
  task: WorkTask,
  checks: TaskChecks,
): readonly TaskConflict[] {
  const kinds = new Set(
    workOf(task)
      .map((w) => PERMIT_FOR[w])
      .filter((k): k is PermitKind => !!k),
  );
  // A late task would be done today, at any hour.
  const late = task.day < checks.today;
  const day = late ? checks.today : task.day;
  const start = late ? null : task.start;
  const end = start ? clockMinute(start) + (task.minutes ?? 0) : 0;
  const from = `${day} ${start ?? '00:00'}`;
  const to = `${day} ${start ? minuteClock(end) : '23:59'}`;
  return [...kinds]
    .filter(
      (kind) =>
        !checks.permits.some(
          (p) =>
            p.permit.kind === kind &&
            // A permit for another element says nothing about this one.
            (!p.permit.elementId || p.permit.elementId === task.elementId) &&
            (start
              ? p.from <= from && p.to >= to
              : p.from <= to && p.to >= from),
        ),
    )
    .map((permit) => ({
      kind: 'permit',
      key: `permit:${permit}:${task.id}`,
      level: 'first',
      agreed: false,
      permit,
    }));
}

function palmsNotReady(
  task: WorkTask,
  checks: TaskChecks,
): readonly TaskConflict[] {
  if (!task.guideId || !GUIDE_WORK[task.guideId]?.loadsPalms) return [];
  const element = task.elementId
    ? checks.input.elements.get(task.elementId)
    : null;
  const ids = new Set([
    ...(element?.palmIds ?? []),
    ...(task.palmId ? [task.palmId] : []),
  ]);
  const palmIds = [...ids].filter(
    (id) => !palmUsable(checks.input.palmStates.get(id) ?? 'not-verified'),
  );
  return palmIds.length === 0
    ? []
    : [
        {
          kind: 'palm',
          key: `palm:${task.id}`,
          level: 'first',
          agreed: false,
          palmIds,
        },
      ];
}

// ------------------------------------------------------- over the whole plan --

/** What is wrong with every task not done, by task id; the rest are left out. */
export function planConflicts(
  checks: TaskChecks,
): ReadonlyMap<string, readonly TaskConflict[]> {
  const out = new Map<string, readonly TaskConflict[]>();
  for (const { task } of checks.open) {
    const found = conflictsOf(task, checks);
    if (found.length > 0) out.set(task.id, found);
  }
  return out;
}

/**
 * How many clashes each day still has, soonest day first. A pair counts
 * once, and what the owner is fine with doesn't count.
 */
export function clashDays(
  tasks: Iterable<WorkTask>,
  found: ReadonlyMap<string, readonly TaskConflict[]>,
): readonly { readonly day: string; readonly count: number }[] {
  const days = new Map<string, Set<string>>();
  for (const t of tasks) {
    for (const c of found.get(t.id) ?? []) {
      if (c.level !== 'clash' || c.agreed) continue;
      const keys = days.get(t.day) ?? new Set<string>();
      keys.add(c.key);
      days.set(t.day, keys);
    }
  }
  return [...days]
    .map(([day, keys]) => ({ day, count: keys.size }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

// --------------------------------------------------------- how to put it right --

/** Who already has something at this task's hours, and what. */
export function busyPeople(
  task: WorkTask,
  checks: TaskChecks,
): ReadonlyMap<string, WorkTask> {
  const out = new Map<string, WorkTask>();
  for (const { task: other } of checks.open) {
    if (other.id === task.id || !together(task, other)) continue;
    for (const p of other.people) if (!out.has(p)) out.set(p, other);
  }
  return out;
}

const STEP = 15;
const EARLIEST = 6 * 60;
const LATEST = 20 * 60;

/**
 * The nearest start, the same day, with no clash left: later first, then
 * earlier. Null when it has none now, or when the day has no room.
 */
export function freeStart(task: WorkTask, checks: TaskChecks): string | null {
  const own = spanOf(task);
  const clashes = (t: WorkTask) =>
    conflictsOf(t, checks).some((c) => c.level === 'clash' && !c.agreed);
  if (!own || !clashes(task)) return null;
  const length = task.minutes ?? STEP;
  const soonest =
    task.day === checks.today ? Math.max(EARLIEST, checks.nowMinute) : EARLIEST;
  const free = (minute: number) =>
    minute >= soonest &&
    minute + length <= LATEST &&
    !clashes({ ...task, start: minuteClock(minute) });
  const first = Math.ceil((own.from + 1) / STEP) * STEP;
  for (let m = first; m <= LATEST; m += STEP) {
    if (free(m)) return minuteClock(m);
  }
  for (let m = first - STEP; m >= EARLIEST; m -= STEP) {
    if (free(m)) return minuteClock(m);
  }
  return null;
}

/** Why the weather couldn't be checked for a task. */
export type WeatherGap =
  | { readonly why: 'no-forecast' }
  | { readonly why: 'no-limits'; readonly work: readonly BuildTask[] };

/**
 * What couldn't be checked, so that "no conflict" never says more than it
 * knows: nobody set a limit for the work, or no forecast reaches that day.
 */
export function weatherGap(
  task: WorkTask,
  checks: TaskChecks,
): WeatherGap | null {
  const work = workOf(task);
  if (work.length === 0 || task.day < checks.today) return null;
  const without = work.filter(
    (w) => !hasLimits(limitsFor(w, checks.input.limits.get(w)).limits),
  );
  if (without.length < work.length) {
    if (!checks.weather.some((w) => w.day === task.day)) {
      return { why: 'no-forecast' };
    }
  }
  return without.length > 0 ? { why: 'no-limits', work: without } : null;
}
