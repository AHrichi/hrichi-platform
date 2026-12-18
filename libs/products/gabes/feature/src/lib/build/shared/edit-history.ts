import { signal } from '@angular/core';
import type { CourseElement, Palm } from '@ah/products/gabes/domain';

/** Within this, changes with one merge key are one step, ms. */
const MERGE_MS = 1500;
/** Steps older than this are dropped when a page opens again, ms. */
export const UNDO_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Where a page's history is kept between reloads: the phone's local
 * storage. Only this phone, and only this person, sees it.
 */
export interface UndoShelf {
  load(key: string): string | null;
  save(key: string, value: string): boolean;
}

/** The phone's local storage, or nothing where there is none. */
export function localShelf(): UndoShelf | null {
  let ls: Storage | undefined;
  try {
    ls = globalThis.localStorage;
  } catch {
    return null;
  }
  if (!ls) return null;
  return {
    load: (key) => {
      try {
        return ls.getItem(key);
      } catch {
        return null;
      }
    },
    save: (key, value) => {
      try {
        ls.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** The key a page's history is kept under, for one person; null: nobody. */
export function undoShelfKey(page: string, who: string | null): string | null {
  return who ? `ga-build-undo:${page}:${who}` : null;
}

/**
 * Whether two saved records are the same, whatever the order of their
 * fields; a field left empty (null) is the same as one not there.
 */
export function sameRecord(a: unknown, b: unknown): boolean {
  return stable(a) === stable(b);
}

function stable(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== null && o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

/** What an action saves through, so its changes can be undone. */
export interface Saver {
  element(e: CourseElement): Promise<void>;
  palm(p: Palm): Promise<void>;
}

/** Where a page's saves go, and what is there now. */
export interface HistoryStore {
  record(kind: 'element.saved', data: CourseElement): Promise<void>;
  record(kind: 'palm.saved', data: Palm): Promise<void>;
  elementNow(id: string): CourseElement | null;
  palmNow(id: string): Palm | null;
}

interface Change<T> {
  /** As it was before the step (null: it wasn't there). */
  readonly before: T | null;
  /** What the step saved. */
  after: T;
  /** As it was once the step was done (null: deleted). */
  now: T | null;
}

/** What an undo or a redo did. */
export interface StepOutcome {
  readonly label: string;
  /**
   * False when something the step touches was changed since (on another
   * phone or page): nothing was saved, and the step is dropped.
   */
  readonly done: boolean;
}

interface Step {
  readonly label: string;
  /** Typing in one field is one step: see `track`'s `merge`. */
  readonly merge: string | null;
  at: number;
  readonly elements: Map<string, Change<CourseElement>>;
  readonly palms: Map<string, Change<Palm>>;
}

/**
 * Undo and redo for a page that saves palms and elements (ADR-0037, undo
 * addendum). Each action runs through `track`: what it saves, palm or
 * element, is kept with how it was before, as one step. Undo saves each
 * thing back as it was (a new one is deleted); redo saves it again as it
 * was after. The log is never edited: an undo is more saves, so it syncs
 * and other phones see it like any change.
 *
 * The history is kept on the phone (`attach`), so it is still there after
 * a reload. Because of that, an undo first checks that what it would put
 * back hasn't been changed since by someone else; if it has, it leaves it
 * alone and says so.
 */
export class EditHistory {
  private past: Step[] = [];
  private future: Step[] = [];
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  /** What the next undo and redo would take back or do again. */
  readonly undoLabel = signal('');
  readonly redoLabel = signal('');

  private key: string | null = null;

  constructor(
    private readonly store: HistoryStore,
    private readonly depth = 50,
    private readonly shelf: UndoShelf | null = localShelf(),
  ) {}

  /**
   * Keeps this history under `key` (a page and a person), bringing back
   * what was kept there; null keeps nothing. A new key starts afresh.
   */
  attach(key: string | null, now = Date.now()): void {
    if (key === this.key) return;
    this.key = key;
    this.past = [];
    this.future = [];
    const kept = key && this.shelf ? this.shelf.load(key) : null;
    if (kept) {
      const steps = readSteps(kept, now - UNDO_KEEP_MS);
      this.past = steps.past.slice(-this.depth);
      this.future = steps.future.slice(-this.depth);
    }
    this.sync(false);
  }

  /**
   * Runs `action`; what it saves becomes one step (if it saved anything).
   * Changes with the same `merge` key soon after one another (typing
   * 4, 4., 4.2 in a size) join the last step, so one undo takes them all.
   */
  async track(
    label: string,
    action: (save: Saver) => Promise<void>,
    merge: string | null = null,
  ): Promise<void> {
    const now = Date.now();
    const last = this.past.at(-1);
    const joining =
      merge !== null &&
      this.future.length === 0 &&
      last?.merge === merge &&
      now - last.at < MERGE_MS;
    const step: Step = joining
      ? last
      : { label, merge, at: now, elements: new Map(), palms: new Map() };
    step.at = now;
    const saver: Saver = {
      element: async (e) => {
        const had = step.elements.get(e.id);
        if (had) had.after = e;
        else {
          const before = this.store.elementNow(e.id);
          step.elements.set(e.id, { before, after: e, now: before });
        }
        await this.store.record('element.saved', e);
        const c = step.elements.get(e.id);
        if (c) c.now = this.store.elementNow(e.id);
      },
      palm: async (p) => {
        const had = step.palms.get(p.id);
        if (had) had.after = p;
        else {
          const before = this.store.palmNow(p.id);
          step.palms.set(p.id, { before, after: p, now: before });
        }
        await this.store.record('palm.saved', p);
        const c = step.palms.get(p.id);
        if (c) c.now = this.store.palmNow(p.id);
      },
    };
    await action(saver);
    if (joining) {
      this.persist();
      return;
    }
    if (step.elements.size === 0 && step.palms.size === 0) return;
    this.past = [...this.past.slice(-(this.depth - 1)), step];
    this.future = [];
    this.sync();
  }

  /**
   * Takes the last step back; null with nothing to undo. If something it
   * touches was changed since, nothing is saved and the step is dropped.
   */
  async undo(): Promise<StepOutcome | null> {
    const step = this.past.at(-1);
    if (!step) return null;
    this.past = this.past.slice(0, -1);
    if (!this.unchanged(step, 'now')) {
      // Earlier steps on the same things can't be undone either.
      this.past = this.past.filter((s) => !touchesSame(s, step));
      this.sync();
      return { label: step.label, done: false };
    }
    const at = new Date().toISOString();
    // Palms first: an element put back may hang on a palm put back.
    for (const c of step.palms.values()) {
      await this.store.record(
        'palm.saved',
        c.before ?? { ...c.after, deletedAt: at },
      );
    }
    for (const c of [...step.elements.values()].reverse()) {
      await this.store.record(
        'element.saved',
        c.before ?? { ...c.after, deletedAt: at },
      );
    }
    this.future = [...this.future, step];
    this.sync();
    return { label: step.label, done: true };
  }

  /** Does the last undone step again; null with nothing to redo. */
  async redo(): Promise<StepOutcome | null> {
    const step = this.future.at(-1);
    if (!step) return null;
    this.future = this.future.slice(0, -1);
    if (!this.unchanged(step, 'before')) {
      this.future = this.future.filter((s) => !touchesSame(s, step));
      this.sync();
      return { label: step.label, done: false };
    }
    for (const c of step.palms.values()) {
      await this.store.record('palm.saved', c.after);
    }
    for (const c of step.elements.values()) {
      await this.store.record('element.saved', c.after);
    }
    this.past = [...this.past, step];
    this.sync();
    return { label: step.label, done: true };
  }

  /** Whether everything a step touches is as the step left it (or found it). */
  private unchanged(step: Step, as: 'now' | 'before'): boolean {
    for (const [id, c] of step.palms) {
      if (!sameRecord(live(this.store.palmNow(id)), live(c[as]))) return false;
    }
    for (const [id, c] of step.elements) {
      const now = live(this.store.elementNow(id));
      if (!sameRecord(now, live(c[as]))) return false;
    }
    return true;
  }

  clear(): void {
    this.past = [];
    this.future = [];
    this.sync();
  }

  private sync(keep = true): void {
    this.canUndo.set(this.past.length > 0);
    this.canRedo.set(this.future.length > 0);
    this.undoLabel.set(this.past.at(-1)?.label ?? '');
    this.redoLabel.set(this.future.at(-1)?.label ?? '');
    if (keep) this.persist();
  }

  /** Keeps the history on the phone; if it's full, keeps the newest half. */
  private persist(): void {
    if (!this.key || !this.shelf) return;
    let past = this.past;
    for (let i = 0; i < 4; i++) {
      const text = JSON.stringify({
        v: 1,
        past: past.map(writeStep),
        future: this.future.map(writeStep),
      });
      if (this.shelf.save(this.key, text)) return;
      if (past.length === 0) return;
      past = past.slice(Math.ceil(past.length / 2));
    }
  }
}

/** Whether two steps change any one same palm or element. */
function touchesSame(a: Step, b: Step): boolean {
  for (const id of a.palms.keys()) if (b.palms.has(id)) return true;
  for (const id of a.elements.keys()) if (b.elements.has(id)) return true;
  return false;
}

/** A deleted record counts as not there. */
function live<T extends { deletedAt?: string | null }>(r: T | null): T | null {
  return r && !r.deletedAt ? r : null;
}

// ------------------------------------------------ kept on the phone --

interface KeptStep {
  label: string;
  merge: string | null;
  at: number;
  elements: [string, Change<CourseElement>][];
  palms: [string, Change<Palm>][];
}

function writeStep(s: Step): KeptStep {
  return {
    label: s.label,
    merge: s.merge,
    at: s.at,
    elements: [...s.elements],
    palms: [...s.palms],
  };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null;

function isChange(v: unknown): boolean {
  return isObj(v) && isObj(v['after']) && typeof v['after']['id'] === 'string';
}

function readChanges<T>(v: unknown): Map<string, Change<T>> | null {
  if (!Array.isArray(v)) return null;
  const out = new Map<string, Change<T>>();
  for (const pair of v) {
    if (!Array.isArray(pair) || typeof pair[0] !== 'string') return null;
    if (!isChange(pair[1])) return null;
    const c = pair[1] as Record<string, unknown>;
    out.set(pair[0], {
      before: (c['before'] ?? null) as T | null,
      after: c['after'] as T,
      now: (c['now'] ?? null) as T | null,
    });
  }
  return out;
}

function readStep(v: unknown, since: number): Step | null {
  if (!isObj(v)) return null;
  const at = v['at'];
  if (typeof v['label'] !== 'string' || typeof at !== 'number') return null;
  if (at < since) return null;
  const elements = readChanges<CourseElement>(v['elements']);
  const palms = readChanges<Palm>(v['palms']);
  if (!elements || !palms) return null;
  return {
    label: v['label'],
    merge: typeof v['merge'] === 'string' ? v['merge'] : null,
    at,
    elements,
    palms,
  };
}

/** Steps kept on the phone; anything unreadable or too old is left out. */
function readSteps(
  text: string,
  since: number,
): { past: Step[]; future: Step[] } {
  try {
    const v: unknown = JSON.parse(text);
    if (!isObj(v) || v['v'] !== 1) return { past: [], future: [] };
    const list = (x: unknown) =>
      (Array.isArray(x) ? x : [])
        .map((s) => readStep(s, since))
        .filter((s): s is Step => s !== null);
    return { past: list(v['past']), future: list(v['future']) };
  } catch {
    return { past: [], future: [] };
  }
}

/** The construction store as a history's store. */
export function historyStoreOf(store: {
  record(kind: 'element.saved', data: CourseElement): Promise<void>;
  record(kind: 'palm.saved', data: Palm): Promise<void>;
  state(): {
    elements: ReadonlyMap<string, CourseElement>;
    palms: ReadonlyMap<string, Palm>;
  };
}): HistoryStore {
  return {
    record: ((kind: 'element.saved' | 'palm.saved', data: never) =>
      store.record(kind as 'element.saved', data)) as HistoryStore['record'],
    elementNow: (id) => store.state().elements.get(id) ?? null,
    palmNow: (id) => store.state().palms.get(id) ?? null,
  };
}

/** Whether a key press is undo or redo (Ctrl or ⌘ with Z, Y). */
export function undoKey(ev: KeyboardEvent): 'undo' | 'redo' | null {
  if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return null;
  const k = ev.key.toLowerCase();
  if (k === 'z') return ev.shiftKey ? 'redo' : 'undo';
  if (k === 'y') return 'redo';
  return null;
}

/** Typing in a field keeps the field's own undo. */
export function typingIn(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  return !!el.closest('input, textarea, select, [contenteditable="true"]');
}
