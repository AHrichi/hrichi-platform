import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import {
  applyParts,
  changedParts,
  isoDay,
  localToday,
  trackModel,
  type TrackState,
} from '@ah/products/studytrack/domain';
import { STATE_KEY, StudyLocal, TEXTS_KEY } from './study-local';

/** How many days of projected ends to keep. */
const HISTORY_DAYS = 200;

export interface Toast {
  readonly id: number;
  readonly text: string;
  /** The tracker before the change, when it can be undone. */
  readonly undo: TrackState | null;
}

/**
 * The tracker on this device: its state, today's date, and everything
 * worked out from them. Every change goes through `commit`, which saves it
 * (and queues it for sync) in one step and records the projected end.
 */
@Injectable({ providedIn: 'root' })
export class StudyStore {
  private readonly local = inject(StudyLocal);
  private readonly document = inject(DOCUMENT);

  readonly state = signal<TrackState>(this.local.load());
  readonly today = signal(localToday());
  readonly model = computed(() => trackModel(this.state(), this.today()));
  readonly toast = signal<Toast | null>(null);
  /** The browser refused to save: changes last only as long as the page. */
  readonly unsaved = signal(false);

  /** Set by the shell while sync is provided: a change to send soon. */
  onLocalChange: (() => void) | null = null;
  private toasts = 0;

  constructor() {
    const view = this.document.defaultView;
    if (!view) return;
    const refresh = () => {
      if (this.document.visibilityState === 'visible') {
        this.today.set(localToday());
      }
    };
    // Another tab saved: show it here too. A letter that came by sync
    // changes only the texts, and the tracker's own key says nothing.
    const onStorage = (event: StorageEvent) => {
      if (event.key === STATE_KEY || event.key === TEXTS_KEY) this.reload();
    };
    const tick = view.setInterval(refresh, 60_000);
    this.document.addEventListener('visibilitychange', refresh);
    view.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => {
      view.clearInterval(tick);
      this.document.removeEventListener('visibilitychange', refresh);
      view.removeEventListener('storage', onStorage);
    });
  }

  /**
   * Changes the tracker: `change` edits a copy. With `toast`, says what
   * happened; with `undoable`, offers to undo it.
   */
  commit(
    change: (draft: TrackState) => void,
    toast?: string,
    undoable = false,
  ): void {
    const before = this.state();
    const draft = structuredClone(before);
    change(draft);
    this.keepUndoCurrent(before, draft);
    this.save(before, draft);
    if (toast) this.say(toast, undoable ? before : null);
  }

  /**
   * A change made while a toast still offers Undo is put into what Undo
   * brings back: it takes back its own change, never a letter saved since.
   */
  private keepUndoCurrent(before: TrackState, after: TrackState): void {
    const toast = this.toast();
    if (!toast?.undo) return;
    const since = changedParts(before, after);
    this.toast.set({ ...toast, undo: applyParts(toast.undo, since) });
  }

  /** Puts back the tracker as it was before the toast's change. */
  undo(): void {
    const toast = this.toast();
    if (!toast?.undo) return;
    const restored = structuredClone(toast.undo);
    this.save(this.state(), restored);
    this.toast.set(null);
  }

  /** Replaces the whole tracker (a restored backup, erasing). */
  replace(next: TrackState, toast: string): void {
    const before = this.state();
    this.save(before, structuredClone(next));
    this.say(toast, before);
  }

  say(text: string, undo: TrackState | null = null): void {
    this.toast.set({ id: ++this.toasts, text, undo });
  }

  /** Reads the tracker again: another tab or device changed it. */
  reload(): void {
    this.state.set(this.local.load());
  }

  private save(before: TrackState, after: TrackState): void {
    after.updated = Date.now();
    this.recordEnd(after);
    this.unsaved.set(!this.local.save(before, after));
    this.state.set(after);
    this.onLocalChange?.();
  }

  /** Keeps the projected end of each day it changed, for Progress. */
  private recordEnd(state: TrackState): void {
    const model = trackModel(state, this.today());
    const today = model.todayIso;
    const end = model.end === null ? 'none' : isoDay(model.end);
    const days = Object.keys(state.hist).sort();
    const last = days.length ? state.hist[days[days.length - 1]] : null;
    if (state.hist[today] !== undefined || last !== end)
      state.hist[today] = end;
    const all = Object.keys(state.hist).sort();
    while (all.length > HISTORY_DAYS) delete state.hist[all.shift() as string];
  }
}
