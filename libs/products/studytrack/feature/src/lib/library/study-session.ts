import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import {
  isMaterialId,
  isPage,
  type Material,
} from '@ah/products/studytrack/domain';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';

/** How a material is studied in the app. */
export type StudyKind = 'read' | 'watch' | 'open';

/** One study session: a material being timed. Kept on this device only. */
export interface StudySessionState {
  readonly id: string;
  readonly skill: number;
  readonly title: string;
  readonly kind: StudyKind;
  /** Milliseconds counted before the current run. */
  readonly banked: number;
  /** When the current run started; null while paused. */
  readonly since: number | null;
  /** The last moment the app saw the session running. */
  readonly seen: number;
  /** For a PDF: the pages it covered. */
  readonly fromPage: number | null;
  readonly toPage: number | null;
  /** What the learner typed for the log, if anything. */
  readonly note: string;
}

export const SESSION_KEY = 'studytrack:session';
/** Closed longer than this, a running session is paused where it was last seen. */
export const AWAY_MS = 10 * 60_000;
/** Under a minute isn't worth a session. */
export const MIN_MS = 60_000;
/** A study session can't be logged past this. */
const MAX_MS = 12 * 3_600_000;

/** Hours to log for `ms` of study: to the nearest 0.05 h, three minutes. */
export function hoursFor(ms: number): number {
  return Math.max(0.05, Math.round(Math.min(ms, MAX_MS) / 180_000) / 20);
}

/** `ms` as `m:ss`, or `h:mm:ss` past an hour. */
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** The note a session logs when the learner wrote none. */
export function autoNote(session: StudySessionState): string {
  const { fromPage: a, toPage: b } = session;
  switch (session.kind) {
    case 'read':
      if (a && b) {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        return `Read ${session.title}, ${lo === hi ? `p. ${lo}` : `pp. ${lo}–${hi}`}`;
      }
      return `Read ${session.title}`;
    case 'watch':
      return `Watched ${session.title}`;
    default:
      return `Studied ${session.title}`;
  }
}

function restore(raw: string | null, now: number): StudySessionState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<StudySessionState>;
    if (
      !isMaterialId(v.id) ||
      !Number.isInteger(v.skill) ||
      typeof v.title !== 'string' ||
      !['read', 'watch', 'open'].includes(v.kind as string)
    ) {
      return null;
    }
    let banked = Math.max(0, Number(v.banked) || 0);
    let since = typeof v.since === 'number' ? v.since : null;
    const seen = Number(v.seen) || now;
    // The app was closed with the timer running: stop it where it was last seen.
    if (since !== null && now - seen > AWAY_MS) {
      banked += Math.max(0, seen - since);
      since = null;
    }
    return {
      id: v.id,
      skill: v.skill as number,
      title: v.title.slice(0, 200),
      kind: v.kind as StudyKind,
      banked: Math.min(banked, MAX_MS),
      since,
      seen: since === null ? seen : now,
      fromPage: isPage(v.fromPage) ? v.fromPage : null,
      toPage: isPage(v.toPage) ? v.toPage : null,
      note: typeof v.note === 'string' ? v.note.slice(0, 500) : '',
    };
  } catch {
    return null;
  }
}

/**
 * The study session (ADR-0036): one material timed at a time, wherever the
 * learner goes in the app, and after a reload. Opening a book, a video or
 * a link starts it; Log turns it into a study session on the material's
 * skill through StudyActions.logSession, so StudyStore.commit. The timer
 * itself is device state, like the theme: it is not synced.
 */
@Injectable({ providedIn: 'root' })
export class StudySession {
  private readonly actions = inject(StudyActions);
  private readonly store = inject(StudyStore);
  private readonly view = inject(DOCUMENT).defaultView;

  private readonly now = signal(Date.now());
  readonly current = signal<StudySessionState | null>(
    restore(this.read(), Date.now()),
  );
  readonly running = computed(() => this.current()?.since != null);
  readonly elapsed = computed(() => {
    const s = this.current();
    if (!s) return 0;
    return Math.min(
      MAX_MS,
      s.banked + (s.since === null ? 0 : Math.max(0, this.now() - s.since)),
    );
  });
  readonly shown = computed(() => clock(this.elapsed()));
  readonly hours = computed(() => hoursFor(this.elapsed()));
  readonly canLog = computed(() => this.elapsed() >= MIN_MS);
  readonly note = computed(() => {
    const s = this.current();
    return s ? autoNote(s) : '';
  });

  constructor() {
    const tick = setInterval(() => {
      this.now.set(Date.now());
      // Every minute or so, note that the session is still running.
      const s = this.current();
      if (s?.since != null && Date.now() - s.seen > 30_000) {
        this.update({ seen: Date.now() });
      }
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
  }

  /** Whether `id` is the material being timed. */
  isOn(id: string): boolean {
    return this.current()?.id === id;
  }

  /**
   * Starts timing `material`, or resumes it. Returns false, and changes
   * nothing, while another material is being timed: the learner chooses.
   */
  start(material: Material, kind: StudyKind, page?: number): boolean {
    const s = this.current();
    const now = Date.now();
    this.now.set(now);
    if (s && s.id !== material.id) return false;
    if (s) {
      if (s.since === null) this.update({ since: now, seen: now });
      return true;
    }
    this.write({
      id: material.id,
      skill: material.skills[0] ?? 1,
      title: material.title,
      kind,
      banked: 0,
      since: now,
      seen: now,
      fromPage: page ?? null,
      toPage: page ?? null,
      note: '',
    });
    // Opening something for the first time puts it in progress.
    if (!this.store.state().res[material.id]) {
      this.actions.setMaterial(material.id, 'doing');
    }
    return true;
  }

  pause(): void {
    const s = this.current();
    if (!s || s.since === null) return;
    const now = Date.now();
    this.now.set(now);
    this.update({ banked: s.banked + now - s.since, since: null, seen: now });
  }

  resume(): void {
    const s = this.current();
    if (!s || s.since !== null) return;
    const now = Date.now();
    this.now.set(now);
    this.update({ since: now, seen: now });
  }

  /** The reader reports the page it shows. */
  setPage(id: string, page: number): void {
    const s = this.current();
    if (!s || s.id !== id || !isPage(page)) return;
    this.update({ fromPage: s.fromPage ?? page, toPage: page });
  }

  setNote(note: string): void {
    if (this.current()) this.update({ note: note.slice(0, 500) });
  }

  /**
   * Logs the session on its skill and ends it. False when it is under a
   * minute; the store says why when it refuses.
   */
  log(): boolean {
    const s = this.current();
    if (!s || !this.canLog()) return false;
    this.now.set(Date.now());
    const logged = this.actions.logSession({
      skill: s.skill,
      hours: this.hours(),
      day: this.store.model().todayIso,
      note: s.note.trim() || autoNote(s),
      finishes: false,
    });
    if (logged) this.write(null);
    return logged;
  }

  /** Ends the session without logging it. */
  discard(): void {
    this.write(null);
  }

  private update(change: Partial<StudySessionState>): void {
    const s = this.current();
    if (s) this.write({ ...s, ...change });
  }

  private write(next: StudySessionState | null): void {
    this.current.set(next);
    try {
      if (next) {
        this.view?.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      } else {
        this.view?.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Storage refused: the session lasts as long as the page.
    }
  }

  private read(): string | null {
    try {
      return this.view?.localStorage.getItem(SESSION_KEY) ?? null;
    } catch {
      return null;
    }
  }
}
