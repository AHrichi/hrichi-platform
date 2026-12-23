import type {
  Batch,
  CourseElement,
  GuideApproval,
  Handover,
  LibraryItem,
  Movement,
  Palm,
  PalmLoad,
  Permit,
  PullTest,
  Reading,
  SafetyTalk,
  SavedCalc,
  SignOff,
  Store,
  TaskLimits,
} from './models';
import type { DiaryDay } from './site-diary';
import type { Inspection, Pour } from './site-records';
import type { UpkeepDone, UpkeepTask } from './upkeep';
import { STARTER_LIBRARY } from './starter-library';
import type { TaskProgress, TaskProgressEntry, WorkTask } from './tasks';

/**
 * Everything the construction module records is an event (ADR-0037): made
 * on the phone with its own id, saved there first, sent when there is a
 * signal, never edited. A "saved" event replaces the earlier version of the
 * same record (the latest wins); a movement adds to the others. So the
 * phone works for days without signal, and a resend is stored once.
 */
export interface BuildEventData {
  readonly 'item.saved': LibraryItem;
  readonly 'store.saved': Store;
  readonly 'batch.saved': Batch;
  readonly 'movement.recorded': Movement;
  readonly 'element.saved': CourseElement;
  readonly 'palm.saved': Palm;
  readonly 'load.saved': PalmLoad;
  readonly 'pulltest.saved': PullTest;
  readonly 'signoff.saved': SignOff;
  readonly 'reading.saved': Reading;
  readonly 'calc.saved': SavedCalc;
  readonly 'limits.saved': TaskLimits;
  readonly 'talk.saved': SafetyTalk;
  readonly 'permit.saved': Permit;
  readonly 'guide.approved': GuideApproval;
  readonly 'handover.done': Handover;
  readonly 'pour.saved': Pour;
  readonly 'inspection.saved': Inspection;
  readonly 'upkeep.saved': UpkeepTask;
  readonly 'upkeep.done': UpkeepDone;
  readonly 'diary.saved': DiaryDay;
  readonly 'task.saved': WorkTask;
  readonly 'task.progress': TaskProgress;
}

export type BuildEventKind = keyof BuildEventData;

export const BUILD_EVENT_KINDS: readonly BuildEventKind[] = [
  'item.saved',
  'store.saved',
  'batch.saved',
  'movement.recorded',
  'element.saved',
  'palm.saved',
  'load.saved',
  'pulltest.saved',
  'signoff.saved',
  'reading.saved',
  'calc.saved',
  'limits.saved',
  'talk.saved',
  'permit.saved',
  'guide.approved',
  'handover.done',
  'pour.saved',
  'inspection.saved',
  'upkeep.saved',
  'upkeep.done',
  'diary.saved',
  'task.saved',
  'task.progress',
];

interface EventOf<K extends BuildEventKind> {
  readonly id: string;
  readonly kind: K;
  /** When it was made, on the phone. */
  readonly at: string;
  /** Who made it: their staff id, or null in the demo. */
  readonly by: string | null;
  readonly data: BuildEventData[K];
  /**
   * The event this edit replaced: the record's latest save on this phone
   * when it was made, or null for a new record. Absent on older events. Two
   * edits made from the same version on two phones are a conflict.
   */
  readonly base?: string | null;
}

export type BuildEvent = { [K in BuildEventKind]: EventOf<K> }[BuildEventKind];

/** An event of one kind, typed by it. */
export function buildEvent<K extends BuildEventKind>(
  id: string,
  kind: K,
  at: string,
  by: string | null,
  data: BuildEventData[K],
  base?: string | null,
): BuildEvent {
  return (
    base === undefined
      ? { id, kind, at, by, data }
      : { id, kind, at, by, data, base }
  ) as BuildEvent;
}

const KINDS = new Set<string>(BUILD_EVENT_KINDS);

/** An event as the server or the phone's database hands it back. */
export function isBuildEvent(value: unknown): value is BuildEvent {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v['id'] === 'string' &&
    typeof v['kind'] === 'string' &&
    KINDS.has(v['kind']) &&
    typeof v['at'] === 'string' &&
    !Number.isNaN(Date.parse(v['at'])) &&
    (v['by'] === null || typeof v['by'] === 'string') &&
    typeof v['data'] === 'object' &&
    v['data'] !== null &&
    (v['base'] === undefined ||
      v['base'] === null ||
      typeof v['base'] === 'string')
  );
}

/** Where the construction work stands, from every event so far. */
export interface BuildState {
  readonly items: ReadonlyMap<string, LibraryItem>;
  readonly stores: ReadonlyMap<string, Store>;
  readonly batches: ReadonlyMap<string, Batch>;
  /** Oldest first. */
  readonly movements: readonly Movement[];
  readonly elements: ReadonlyMap<string, CourseElement>;
  readonly palms: ReadonlyMap<string, Palm>;
  readonly loads: ReadonlyMap<string, PalmLoad>;
  readonly pullTests: ReadonlyMap<string, PullTest>;
  readonly signOffs: ReadonlyMap<string, SignOff>;
  readonly readings: ReadonlyMap<string, Reading>;
  readonly calcs: ReadonlyMap<string, SavedCalc>;
  readonly limits: ReadonlyMap<string, TaskLimits>;
  readonly talks: ReadonlyMap<string, SafetyTalk>;
  readonly permits: ReadonlyMap<string, Permit>;
  /** Keyed `guideId:lang`. */
  readonly approvals: ReadonlyMap<string, GuideApproval>;
  readonly handovers: ReadonlyMap<string, Handover>;
  /** Pours still in the log (deleted ones drop out). */
  readonly pours: ReadonlyMap<string, Pour>;
  readonly inspections: ReadonlyMap<string, Inspection>;
  readonly upkeep: ReadonlyMap<string, UpkeepTask>;
  readonly upkeepDone: ReadonlyMap<string, UpkeepDone>;
  /** Keyed by day. */
  readonly diary: ReadonlyMap<string, DiaryDay>;
  /** Tasks still planned (deleted ones drop out). */
  readonly tasks: ReadonlyMap<string, WorkTask>;
  /** Every step on a task, with who and when; oldest first. */
  readonly taskProgress: readonly TaskProgressEntry[];
}

/** The order events apply in: by time, then by id, the same on every phone. */
export function eventOrder(a: BuildEvent, b: BuildEvent): number {
  return a.at.localeCompare(b.at) || a.id.localeCompare(b.id);
}

/**
 * The state after these events, in any order and with repeats: they're
 * sorted and each id counts once. The starter library is there from the
 * start; an item saved with the same id replaces it.
 */
export function foldBuild(events: readonly BuildEvent[]): BuildState {
  const seen = new Set<string>();
  const items = new Map(STARTER_LIBRARY.map((i) => [i.id, i] as const));
  const stores = new Map<string, Store>();
  const batches = new Map<string, Batch>();
  const movements: Movement[] = [];
  const elements = new Map<string, CourseElement>();
  const palms = new Map<string, Palm>();
  const loads = new Map<string, PalmLoad>();
  const pullTests = new Map<string, PullTest>();
  const signOffs = new Map<string, SignOff>();
  const readings = new Map<string, Reading>();
  const calcs = new Map<string, SavedCalc>();
  const limits = new Map<string, TaskLimits>();
  const talks = new Map<string, SafetyTalk>();
  const permits = new Map<string, Permit>();
  const approvals = new Map<string, GuideApproval>();
  const handovers = new Map<string, Handover>();
  const pours = new Map<string, Pour>();
  const inspections = new Map<string, Inspection>();
  const upkeep = new Map<string, UpkeepTask>();
  const upkeepDone = new Map<string, UpkeepDone>();
  const diary = new Map<string, DiaryDay>();
  const tasks = new Map<string, WorkTask>();
  const taskProgress: TaskProgressEntry[] = [];

  for (const e of [...events].sort(eventOrder)) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    switch (e.kind) {
      case 'item.saved':
        items.set(e.data.id, e.data);
        break;
      case 'store.saved':
        stores.set(e.data.id, e.data);
        break;
      case 'batch.saved':
        batches.set(e.data.id, e.data);
        break;
      case 'movement.recorded':
        movements.push(e.data);
        break;
      case 'element.saved':
        if (e.data.deletedAt) elements.delete(e.data.id);
        else elements.set(e.data.id, e.data);
        break;
      case 'palm.saved':
        if (e.data.deletedAt) palms.delete(e.data.id);
        else palms.set(e.data.id, e.data);
        break;
      case 'load.saved':
        loads.set(e.data.id, e.data);
        break;
      case 'pulltest.saved':
        pullTests.set(e.data.id, e.data);
        break;
      case 'signoff.saved':
        signOffs.set(e.data.id, e.data);
        break;
      case 'reading.saved':
        readings.set(e.data.id, e.data);
        break;
      case 'calc.saved':
        calcs.set(e.data.id, e.data);
        break;
      case 'limits.saved':
        limits.set(e.data.task, e.data);
        break;
      case 'talk.saved':
        talks.set(e.data.id, e.data);
        break;
      case 'permit.saved':
        permits.set(e.data.id, e.data);
        break;
      case 'guide.approved':
        approvals.set(`${e.data.guideId}:${e.data.lang}`, e.data);
        break;
      case 'handover.done':
        handovers.set(e.data.elementId, e.data);
        break;
      case 'pour.saved':
        if (e.data.deletedAt) pours.delete(e.data.id);
        else pours.set(e.data.id, e.data);
        break;
      case 'inspection.saved':
        inspections.set(e.data.id, e.data);
        break;
      case 'upkeep.saved':
        if (e.data.deletedAt) upkeep.delete(e.data.id);
        else upkeep.set(e.data.id, e.data);
        break;
      case 'upkeep.done':
        upkeepDone.set(e.data.id, e.data);
        break;
      case 'diary.saved':
        diary.set(e.data.id, e.data);
        break;
      case 'task.saved':
        if (e.data.deletedAt) tasks.delete(e.data.id);
        else tasks.set(e.data.id, e.data);
        break;
      case 'task.progress':
        taskProgress.push({ ...e.data, at: e.at, by: e.by });
        break;
    }
  }
  movements.sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );
  return {
    items,
    stores,
    batches,
    movements,
    elements,
    palms,
    loads,
    pullTests,
    signOffs,
    readings,
    calcs,
    limits,
    talks,
    permits,
    approvals,
    handovers,
    pours,
    inspections,
    upkeep,
    upkeepDone,
    diary,
    tasks,
    taskProgress,
  };
}

/** Records still in use, newest first by a date field: for lists. */
export function newestFirst<T>(
  values: Iterable<T>,
  date: (value: T) => string,
): T[] {
  return [...values].sort((a, b) => date(b).localeCompare(date(a)));
}
