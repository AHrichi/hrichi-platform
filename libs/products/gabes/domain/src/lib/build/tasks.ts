import type { BuildTask, PlanLine } from './models';
import { localDay } from './site-records';

/**
 * Tasks (ADR-0054): who does what, on which day, where, and with which guide.
 * The owner plans them; anyone on the team can start one, follow its guide
 * step by step and mark it done, so the work is never stuck on the one
 * person who knows it. Each change is an event, like the rest of the build
 * log: a task's plan is `task.saved` (the latest wins), and each step on it
 * is a `task.progress` added to the others, with who and when.
 */
export interface WorkTask {
  readonly id: string;
  /** What to do, in the owner's words ("Tension Z-01 to the design value"). */
  readonly title: string;
  readonly note: string;
  /** The day it is planned for, YYYY-MM-DD. */
  readonly day: string;
  /** When it starts, HH:MM; null for "during the day". */
  readonly start: string | null;
  /** How long it should take; null when not known. */
  readonly minutes: number | null;
  /** Where: an element, a palm, or words; any may be empty. */
  readonly elementId: string | null;
  readonly palmId: string | null;
  readonly where: string;
  /** Who it is for (staff ids); empty means whoever is free. */
  readonly people: readonly string[];
  /** The guide to follow (a procedure id, ADR-0040), or null. */
  readonly guideId: string | null;
  /** Tasks to finish first. */
  readonly after: readonly string[];
  /**
   * The kinds of work in it, for the weather limits and the permits
   * (ADR-0057), besides what its guide already says. Absent on tasks
   * planned before the checks existed.
   */
  readonly work?: readonly BuildTask[];
  /** The tools and materials it needs, by library item. */
  readonly needs?: readonly PlanLine[];
  /** Clashes the owner looked at and is fine with (their keys). */
  readonly agreed?: readonly string[];
  readonly deletedAt?: string | null;
}

export type TaskStep = 'started' | 'done' | 'stuck' | 'reopened';

export const TASK_STEPS: readonly TaskStep[] = [
  'started',
  'done',
  'stuck',
  'reopened',
];

/** One step on a task, as recorded on site. */
export interface TaskProgress {
  readonly id: string;
  readonly taskId: string;
  readonly step: TaskStep;
  /** Why it is stuck, or anything worth knowing. */
  readonly note: string;
}

/** A step with who took it and when, from its event. */
export interface TaskProgressEntry extends TaskProgress {
  readonly at: string;
  readonly by: string | null;
}

export type TaskStatus =
  /** Planned, nothing done yet. */
  | 'planned'
  /** A task it comes after is not done yet. */
  | 'waiting'
  | 'started'
  | 'stuck'
  | 'done'
  /** Its day has passed and it isn't done. */
  | 'late';

export interface TaskView {
  readonly task: WorkTask;
  readonly status: TaskStatus;
  /** Oldest first. */
  readonly history: readonly TaskProgressEntry[];
  /** The last step, if any. */
  readonly last: TaskProgressEntry | null;
  /** The tasks it waits for that are not done yet. */
  readonly waitingFor: readonly WorkTask[];
}

/** What a step leaves the task as. */
function stepStatus(step: TaskStep): TaskStatus {
  switch (step) {
    case 'started':
      return 'started';
    case 'done':
      return 'done';
    case 'stuck':
      return 'stuck';
    case 'reopened':
      return 'planned';
  }
}

/**
 * Every task with where it stands on `today`. Done is done whatever the
 * day; the order of tasks is only a wait while what comes first isn't done.
 */
export function taskViews(
  tasks: ReadonlyMap<string, WorkTask>,
  progress: readonly TaskProgressEntry[],
  today: string = localDay(new Date()),
): ReadonlyMap<string, TaskView> {
  const byTask = new Map<string, TaskProgressEntry[]>();
  for (const p of [...progress].sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  )) {
    const list = byTask.get(p.taskId) ?? [];
    list.push(p);
    byTask.set(p.taskId, list);
  }
  const own = new Map<string, TaskStatus>();
  for (const t of tasks.values()) {
    const last = byTask.get(t.id)?.at(-1);
    own.set(t.id, last ? stepStatus(last.step) : 'planned');
  }
  const views = new Map<string, TaskView>();
  for (const t of tasks.values()) {
    const history = byTask.get(t.id) ?? [];
    const waitingFor = t.after
      .map((id) => tasks.get(id))
      .filter((x): x is WorkTask => !!x && own.get(x.id) !== 'done');
    let status = own.get(t.id) ?? 'planned';
    if (status === 'planned' && waitingFor.length > 0) status = 'waiting';
    if ((status === 'planned' || status === 'waiting') && t.day < today) {
      status = 'late';
    }
    views.set(t.id, {
      task: t,
      status,
      history,
      last: history.at(-1) ?? null,
      waitingFor,
    });
  }
  return views;
}

/** A day's tasks: timed ones by start, then the rest by title. */
export function tasksOn(
  views: Iterable<TaskView>,
  day: string,
): readonly TaskView[] {
  return [...views]
    .filter((v) => v.task.day === day)
    .sort(
      (a, b) =>
        (a.task.start ?? '99:99').localeCompare(b.task.start ?? '99:99') ||
        a.task.title.localeCompare(b.task.title),
    );
}

/** Tasks for this person, or for whoever is free. */
export function isFor(task: WorkTask, staffId: string | null): boolean {
  return (
    task.people.length === 0 || (!!staffId && task.people.includes(staffId))
  );
}

/**
 * What still needs someone: late tasks, stuck ones, and today's not done,
 * oldest day first. For the overview.
 */
export function openTasks(
  views: Iterable<TaskView>,
  today: string,
): readonly TaskView[] {
  return [...views]
    .filter(
      (v) =>
        v.status === 'late' ||
        v.status === 'stuck' ||
        (v.task.day === today && v.status !== 'done') ||
        (v.status === 'started' && v.task.day <= today),
    )
    .sort(
      (a, b) =>
        a.task.day.localeCompare(b.task.day) ||
        (a.task.start ?? '99:99').localeCompare(b.task.start ?? '99:99'),
    );
}

/** The steps someone can take on a task as it stands. */
export function nextSteps(status: TaskStatus): readonly TaskStep[] {
  switch (status) {
    case 'planned':
    case 'late':
      return ['started', 'done'];
    case 'waiting':
      return [];
    case 'started':
      return ['done', 'stuck'];
    case 'stuck':
      return ['started', 'done'];
    case 'done':
      return ['reopened'];
  }
}

export type TaskProblem =
  | 'title'
  | 'day'
  | 'start'
  | 'minutes'
  | 'after-self'
  | 'after-loop'
  /** A tool or material with no number, or a number of nothing. */
  | 'needs';

export const TITLE_MAX = 120;

/**
 * What is wrong with a task before it is saved. `others` are the tasks
 * already planned, for the order: a task can't wait for itself, nor for a
 * task that waits for it.
 */
export function taskProblems(
  t: WorkTask,
  others: ReadonlyMap<string, WorkTask>,
): readonly TaskProblem[] {
  const out: TaskProblem[] = [];
  const title = t.title.trim();
  if (title.length === 0 || title.length > TITLE_MAX) out.push('title');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.day) || Number.isNaN(Date.parse(t.day))) {
    out.push('day');
  }
  if (t.start !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.start)) {
    out.push('start');
  }
  if (
    t.minutes !== null &&
    (!Number.isInteger(t.minutes) || t.minutes < 5 || t.minutes > 12 * 60)
  ) {
    out.push('minutes');
  }
  if (t.after.includes(t.id)) out.push('after-self');
  else if (waitsFor(t.id, t.after, others)) out.push('after-loop');
  if (t.needs?.some((n) => !n.itemId || !(n.quantity > 0))) out.push('needs');
  return out;
}

/** Whether following `after` from these tasks comes back to `id`. */
function waitsFor(
  id: string,
  after: readonly string[],
  tasks: ReadonlyMap<string, WorkTask>,
): boolean {
  const seen = new Set<string>();
  const queue = [...after];
  while (queue.length > 0) {
    const next = queue.shift() as string;
    if (next === id) return true;
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...(tasks.get(next)?.after ?? []));
  }
  return false;
}

/** A new task, for the form. */
export function blankTask(id: string, day: string): WorkTask {
  return {
    id,
    title: '',
    note: '',
    day,
    start: null,
    minutes: null,
    elementId: null,
    palmId: null,
    where: '',
    people: [],
    guideId: null,
    after: [],
  };
}

/** When a task ends, HH:MM, if it has a start and a length. */
export function taskEnd(t: WorkTask): string | null {
  if (t.start === null || t.minutes === null) return null;
  const [h, m] = t.start.split(':').map(Number) as [number, number];
  const total = Math.min(h * 60 + m + t.minutes, 24 * 60 - 1);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
