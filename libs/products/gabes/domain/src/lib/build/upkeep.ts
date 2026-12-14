import type { CourseElement } from './models';
import { dayAfter, localDay } from './site-records';

/**
 * Upkeep after the first load: new cables stretch and rope clips settle, so
 * the maker's instructions ask for re-checks at set days. The app never
 * suggests an interval: the owner types each from the instructions, with
 * where it came from. An overdue task closes the element, like a fault.
 */
export type UpkeepKind = 'clips-torque' | 'cable-tension' | 'bolts' | 'other';

export const UPKEEP_KINDS: readonly UpkeepKind[] = [
  'clips-torque',
  'cable-tension',
  'bolts',
  'other',
];

export interface UpkeepTask {
  readonly id: string;
  readonly elementId: string;
  readonly kind: UpkeepKind;
  /** What to do, in the owner's words ("re-torque all clips to 45 N·m"). */
  readonly label: string;
  /** Days after the first load for the first check; null when none. */
  readonly firstAfterDays: number | null;
  /** Days between checks after that; null for a one-off. */
  readonly everyDays: number | null;
  /** Where the interval comes from: the maker's instructions, page. */
  readonly source: string;
  readonly deletedAt?: string | null;
}

/** A check of a task done on site. A failed one doesn't count as done. */
export interface UpkeepDone {
  readonly id: string;
  readonly taskId: string;
  readonly elementId: string;
  /** The day it was done, YYYY-MM-DD. */
  readonly on: string;
  readonly ok: boolean;
  readonly note: string;
  readonly photoIds: readonly string[];
}

export type UpkeepStatus =
  /** The element hasn't been loaded yet: nothing is counting. */
  | 'not-loaded'
  /** No interval typed: the owner has to add one from the instructions. */
  | 'no-interval'
  | 'ok'
  /** Due within the next 3 days. */
  | 'soon'
  | 'overdue'
  /** A one-off check, done. */
  | 'finished';

export interface UpkeepView {
  readonly task: UpkeepTask;
  readonly status: UpkeepStatus;
  /** The day it is due, or null. */
  readonly due: string | null;
  readonly last: UpkeepDone | null;
  /** Newest first. */
  readonly history: readonly UpkeepDone[];
}

const SOON_DAYS = 3;

export function upkeepView(
  task: UpkeepTask,
  firstLoadOn: string | null | undefined,
  dones: Iterable<UpkeepDone>,
  now: Date,
): UpkeepView {
  const history = [...dones]
    .filter((d) => d.taskId === task.id)
    .sort((a, b) => b.on.localeCompare(a.on) || b.id.localeCompare(a.id));
  const last = history.find((d) => d.ok) ?? null;
  const view = (status: UpkeepStatus, due: string | null): UpkeepView => ({
    task,
    status,
    due,
    last,
    history,
  });
  if (!firstLoadOn) return view('not-loaded', null);
  let due: string | null;
  if (last) {
    if (task.everyDays === null) return view('finished', null);
    due = dayAfter(last.on, task.everyDays);
  } else if (task.firstAfterDays !== null) {
    due = dayAfter(firstLoadOn, task.firstAfterDays);
  } else if (task.everyDays !== null) {
    due = dayAfter(firstLoadOn, task.everyDays);
  } else {
    return view('no-interval', null);
  }
  const today = localDay(now);
  if (today > due) return view('overdue', due);
  if (dayAfter(today, SOON_DAYS) >= due) return view('soon', due);
  return view('ok', due);
}

/** The element's tasks still in use, soonest first. */
export function upkeepOf(
  element: CourseElement,
  tasks: Iterable<UpkeepTask>,
  dones: Iterable<UpkeepDone>,
  now: Date,
): UpkeepView[] {
  const all = [...dones];
  return [...tasks]
    .filter((t) => t.elementId === element.id && !t.deletedAt)
    .map((t) => upkeepView(t, element.firstLoadOn, all, now))
    .sort(
      (a, b) =>
        (a.due ?? '9999').localeCompare(b.due ?? '9999') ||
        a.task.label.localeCompare(b.task.label),
    );
}

/** Overdue upkeep closes the element until the check is done. */
export function upkeepClosed(views: readonly UpkeepView[]): boolean {
  return views.some((v) => v.status === 'overdue');
}
