import { signal } from '@angular/core';
import type { CourseElement, Palm } from '@ah/products/gabes/domain';

/** Within this, changes with one merge key are one step, ms. */
const MERGE_MS = 1500;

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
  readonly before: T | null;
  after: T;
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
 */
export class EditHistory {
  private past: Step[] = [];
  private future: Step[] = [];
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  /** What the next undo and redo would take back or do again. */
  readonly undoLabel = signal('');
  readonly redoLabel = signal('');

  constructor(
    private readonly store: HistoryStore,
    private readonly depth = 50,
  ) {}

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
          step.elements.set(e.id, {
            before: this.store.elementNow(e.id),
            after: e,
          });
        }
        await this.store.record('element.saved', e);
      },
      palm: async (p) => {
        const had = step.palms.get(p.id);
        if (had) had.after = p;
        else {
          step.palms.set(p.id, { before: this.store.palmNow(p.id), after: p });
        }
        await this.store.record('palm.saved', p);
      },
    };
    await action(saver);
    if (joining) return;
    if (step.elements.size === 0 && step.palms.size === 0) return;
    this.past = [...this.past.slice(-(this.depth - 1)), step];
    this.future = [];
    this.sync();
  }

  /** Takes the last step back; its label, or null with nothing to undo. */
  async undo(): Promise<string | null> {
    const step = this.past.at(-1);
    if (!step) return null;
    this.past = this.past.slice(0, -1);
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
    return step.label;
  }

  /** Does the last undone step again; its label, or null. */
  async redo(): Promise<string | null> {
    const step = this.future.at(-1);
    if (!step) return null;
    this.future = this.future.slice(0, -1);
    for (const c of step.palms.values()) {
      await this.store.record('palm.saved', c.after);
    }
    for (const c of step.elements.values()) {
      await this.store.record('element.saved', c.after);
    }
    this.past = [...this.past, step];
    this.sync();
    return step.label;
  }

  clear(): void {
    this.past = [];
    this.future = [];
    this.sync();
  }

  private sync(): void {
    this.canUndo.set(this.past.length > 0);
    this.canRedo.set(this.future.length > 0);
    this.undoLabel.set(this.past.at(-1)?.label ?? '');
    this.redoLabel.set(this.future.at(-1)?.label ?? '');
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
