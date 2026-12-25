import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import {
  currentSkill,
  isMaterialId,
  isPage,
  type Material,
  materialSkill,
} from '@ah/products/studytrack/domain';
import { type DraftCard, StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import {
  blockMs,
  breakMs,
  chime,
  type FocusMode,
  focusSpec,
  isFocusMode,
} from './focus';

/**
 * How a material is studied: its PDF read, its video watched, its site
 * shown in the app (ADR-0060), or its link opened in another tab.
 */
export type StudyKind = 'read' | 'watch' | 'site' | 'open';

const KINDS: readonly string[] = ['read', 'watch', 'site', 'open'];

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
  /** Study time (ms) when the current focus block started. */
  readonly blockAt: number;
  /** Focus blocks finished in this session. */
  readonly blocks: number;
  /** When the current break ends; null while not on a break. */
  readonly breakEnd: number | null;
  /** Whether the end of the break was announced. */
  readonly rang: boolean;
  /**
   * The learner studies outside the app too (a paper book, another tab):
   * leaving Study Track doesn't stop the timer. On by default for a link
   * studied in another tab, off for what is studied in the app.
   */
  readonly outside: boolean;
  /** When the learner left the app with the timer running; null while here. */
  readonly awayAt: number | null;
  /** Time away to ask about: the timer was stopped where they left. */
  readonly away: { readonly at: number; readonly ms: number } | null;
  /** Focus lock: the material fills the screen and leaving asks first. */
  readonly locked: boolean;
}

/**
 * Away for less than this, the timer runs on: a glance at a message
 * isn't worth a question.
 */
export const AWAY_GRACE_MS = 60_000;

/** The focus mode and the chime: device choices, like the theme. */
export const FOCUS_KEY = 'studytrack:focus';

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
      !KINDS.includes(v.kind as string)
    ) {
      return null;
    }
    let banked = Math.max(0, Number(v.banked) || 0);
    let since = typeof v.since === 'number' ? v.since : null;
    const seen = Number(v.seen) || now;
    const kind = v.kind as StudyKind;
    const outside =
      typeof v.outside === 'boolean' ? v.outside : kind === 'open';
    const awayAt = typeof v.awayAt === 'number' ? v.awayAt : null;
    let away =
      v.away && typeof v.away.at === 'number' && typeof v.away.ms === 'number'
        ? { at: v.away.at, ms: Math.max(0, v.away.ms) }
        : null;
    if (since !== null && awayAt !== null && !outside && awayAt >= since) {
      // The app was left, then closed: stop where it was left, and ask.
      banked += awayAt - since;
      since = null;
      if (now - awayAt >= AWAY_GRACE_MS)
        away = { at: awayAt, ms: now - awayAt };
    } else if (since !== null && now - seen > AWAY_MS) {
      // The app was closed with the timer running: stop it where it was last seen.
      banked += Math.max(0, seen - since);
      since = null;
    }
    return {
      id: v.id,
      skill: v.skill as number,
      title: v.title.slice(0, 200),
      kind,
      banked: Math.min(banked, MAX_MS),
      since,
      seen: since === null ? seen : now,
      fromPage: isPage(v.fromPage) ? v.fromPage : null,
      toPage: isPage(v.toPage) ? v.toPage : null,
      note: typeof v.note === 'string' ? v.note.slice(0, 500) : '',
      blockAt: Math.min(Math.max(0, Number(v.blockAt) || 0), banked),
      blocks: Math.max(0, Math.floor(Number(v.blocks) || 0)),
      breakEnd: typeof v.breakEnd === 'number' ? v.breakEnd : null,
      rang: v.rang === true,
      outside,
      awayAt: null,
      away,
      locked: v.locked === true,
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

  // Focus blocks and breaks (ADR-0038).
  private readonly focusPrefs = this.readFocus();
  readonly mode = signal<FocusMode>(this.focusPrefs.mode);
  readonly sound = signal(this.focusPrefs.sound);
  readonly spec = computed(() => focusSpec(this.mode()));
  /** Study time in the current block. */
  readonly inBlock = computed(() =>
    Math.max(0, this.elapsed() - (this.current()?.blockAt ?? 0)),
  );
  /** Time left in the block, for a mode with fixed blocks. */
  readonly blockLeft = computed(() => {
    const len = blockMs(this.mode());
    return len === null ? null : Math.max(0, len - this.inBlock());
  });
  readonly onBreak = computed(() => this.current()?.breakEnd != null);
  readonly breakLeft = computed(() => {
    const end = this.current()?.breakEnd;
    return end == null ? 0 : Math.max(0, end - this.now());
  });
  readonly breakOver = computed(() => this.onBreak() && !this.breakLeft());
  /** Where the focus rhythm stands, in a few words; '' in Free mode. */
  readonly focusLine = computed(() => {
    const s = this.current();
    if (!s) return '';
    if (this.onBreak()) {
      return this.breakOver()
        ? 'Break over'
        : `Break · ${clock(this.breakLeft())} left`;
    }
    const left = this.blockLeft();
    const block = `Block ${s.blocks + 1}`;
    if (left !== null) return `${block} · ${clock(left)} left`;
    return this.mode() === 'flow' ? `${block} · ${clock(this.inBlock())}` : '';
  });

  /** Log asked: the recall step is open (ADR-0038). */
  readonly wrapping = signal(false);
  /**
   * The site session past its first minute, told once: its material is in
   * progress from then on. Restored past it, it was told before.
   */
  private begun = this.canLog() ? (this.current()?.id ?? null) : null;

  /** Time away waiting for an answer: counted or not (ADR-0038). */
  readonly away = computed(() => this.current()?.away ?? null);
  readonly locked = computed(() => this.current()?.locked === true);
  readonly outside = computed(() => this.current()?.outside === true);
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
      this.focusTick();
      this.beginSite();
    }, 1000);
    const document = inject(DOCUMENT);
    const onVisibility = () =>
      document.visibilityState === 'hidden' ? this.left() : this.back();
    // Locked, closing the tab or reloading asks first.
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!this.locked()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    document.addEventListener('visibilitychange', onVisibility);
    this.view?.addEventListener('beforeunload', onUnload);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
      this.view?.removeEventListener('beforeunload', onUnload);
    });
  }

  /** The app went out of sight: note when, unless studying outside it. */
  left(now = Date.now()): void {
    const s = this.current();
    if (!s || s.since === null || s.outside || s.awayAt !== null) return;
    this.update({ awayAt: now });
  }

  /**
   * The app is back. A short absence counts; a longer one stops the timer
   * where the learner left and asks whether they were studying.
   */
  back(now = Date.now()): void {
    const s = this.current();
    if (!s || s.awayAt === null) return;
    this.now.set(now);
    const ms = now - s.awayAt;
    if (s.since === null || ms < AWAY_GRACE_MS) {
      this.update({ awayAt: null });
      return;
    }
    this.update({
      banked: Math.min(MAX_MS, s.banked + Math.max(0, s.awayAt - s.since)),
      since: null,
      seen: now,
      awayAt: null,
      away: { at: s.awayAt, ms },
    });
  }

  /**
   * The answer about the time away: `count` adds it (they were studying),
   * `drop` leaves it out and times on from now, `stop` leaves the timer
   * paused. `outside` stops asking for the rest of the session. Time counted
   * past the end of a fixed block finishes it, and a new block starts.
   */
  answerAway(answer: 'count' | 'drop' | 'stop', outside = false): void {
    const s = this.current();
    if (!s?.away) return;
    const now = Date.now();
    this.now.set(now);
    const banked =
      answer === 'count' ? Math.min(MAX_MS, s.banked + s.away.ms) : s.banked;
    // Otherwise the next tick would end the block at its length and cut the
    // time just counted.
    const len = blockMs(this.mode());
    const past =
      answer === 'count' && len !== null && banked - s.blockAt >= len;
    this.update({
      banked,
      ...(past ? { blockAt: banked, blocks: s.blocks + 1 } : {}),
      away: null,
      outside: outside && !s.locked ? true : s.outside,
      ...(answer === 'stop' ? {} : { since: now, seen: now }),
    });
  }

  /** Whether leaving the app stops the timer; locked, it always does. */
  setOutside(on: boolean): void {
    const s = this.current();
    if (s && !s.locked) this.update({ outside: on });
  }

  /**
   * Focus lock: the session's view fills the screen, the rest of the app
   * steps aside, leaving it or closing the tab asks first, and time away
   * is always asked about. A web page can't block other apps; the phone's
   * screen pinning can.
   */
  lock(): void {
    const s = this.current();
    if (!s) return;
    this.update({ locked: true, outside: false });
    const root = this.view?.document.documentElement;
    if (root?.requestFullscreen && !this.view?.document.fullscreenElement) {
      root.requestFullscreen().catch(() => undefined);
    }
  }

  unlock(): void {
    const s = this.current();
    if (!s?.locked) return;
    this.update({ locked: false });
    const doc = this.view?.document;
    if (doc?.fullscreenElement && doc.exitFullscreen) {
      doc.exitFullscreen().catch(() => undefined);
    }
  }

  /** Whether `id` is the material being timed. */
  isOn(id: string): boolean {
    return this.current()?.id === id;
  }

  /**
   * Starts timing `material`, or resumes it, in the view it is opened in.
   * Returns false, and changes nothing, while another material is being
   * timed: the learner chooses. A site only looked at gives way.
   */
  start(material: Material, kind: StudyKind, page?: number): boolean {
    const s = this.current();
    const now = Date.now();
    this.now.set(now);
    if (s && s.id !== material.id && !this.onlyLooked(s)) return false;
    if (s && s.id === material.id) {
      if (s.kind !== kind) {
        this.update({
          kind,
          // In another tab it times on; back in the app, the choice stays.
          outside: kind === 'open' ? !s.locked : s.outside,
        });
      }
      // A break, or the question about time away, ends when it's answered.
      if (s.since === null && s.breakEnd === null && !s.away) {
        this.update({ since: now, seen: now });
      }
      return true;
    }
    this.write({
      id: material.id,
      skill: materialSkill(
        this.store.state(),
        material,
        currentSkill(this.store.model()),
      ),
      title: material.title,
      kind,
      banked: 0,
      since: now,
      seen: now,
      fromPage: page ?? null,
      toPage: page ?? null,
      note: '',
      blockAt: 0,
      blocks: 0,
      breakEnd: null,
      rang: false,
      outside: kind === 'open',
      awayAt: null,
      away: null,
      locked: false,
    });
    this.begun = null;
    // Opening something for the first time puts it in progress; a site,
    // which is easily opened for a look, after its first minute.
    if (kind !== 'site') this.begin(material.id);
    return true;
  }

  /**
   * A site opened for under a minute, with nothing typed and no lock: a
   * look at it, which couldn't be logged anyway.
   */
  private onlyLooked(s: StudySessionState): boolean {
    return s.kind === 'site' && !s.locked && !s.note.trim() && !this.canLog();
  }

  /** Each second: a site studied for a minute is in progress, said once. */
  private beginSite(): void {
    const s = this.current();
    if (s?.kind !== 'site' || this.begun === s.id || !this.canLog()) return;
    this.begun = s.id;
    this.begin(s.id);
  }

  private begin(id: string): void {
    if (!this.store.state().res[id]) this.actions.setMaterial(id, 'doing');
  }

  pause(): void {
    const s = this.current();
    if (!s || s.since === null) return;
    const now = Date.now();
    this.now.set(now);
    this.update({ banked: s.banked + now - s.since, since: null, seen: now });
  }

  /** Resumes the timer; on a break, ends it and starts the next block. */
  resume(): void {
    const s = this.current();
    if (!s || s.since !== null) return;
    // Resuming past the question about time away leaves that time out.
    if (s.away) {
      this.answerAway('drop');
      return;
    }
    const now = Date.now();
    this.now.set(now);
    if (s.breakEnd !== null) {
      this.update({
        since: now,
        seen: now,
        breakEnd: null,
        rang: false,
        blockAt: this.elapsed(),
      });
      return;
    }
    // A block that ran out while the app was closed starts afresh.
    const len = blockMs(this.mode());
    const fresh = len !== null && this.inBlock() >= len;
    this.update({
      since: now,
      seen: now,
      ...(fresh ? { blockAt: this.elapsed() } : {}),
    });
  }

  /** Stops for a break now: its length follows the mode and the work done. */
  takeBreak(): void {
    const s = this.current();
    if (!s || s.breakEnd !== null) return;
    const now = Date.now();
    this.now.set(now);
    const banked = s.since === null ? s.banked : s.banked + now - s.since;
    const blocks = s.blocks + 1;
    this.update({
      banked,
      since: null,
      seen: now,
      blocks,
      breakEnd: now + breakMs(this.mode(), blocks, banked - s.blockAt),
      rang: false,
    });
  }

  /** Picks the focus mode; a block under way starts again from now. */
  setMode(mode: FocusMode): void {
    if (!isFocusMode(mode)) return;
    this.mode.set(mode);
    this.saveFocus();
    const s = this.current();
    if (s && s.breakEnd === null) this.update({ blockAt: this.elapsed() });
  }

  setSound(on: boolean): void {
    this.sound.set(on);
    this.saveFocus();
  }

  /**
   * Each second: a fixed block that has run its length stops for a break,
   * counted from the moment it ended (a background tab ticks late), and a
   * break that is over says so once. While the learner is away the block
   * waits: whether that time counts is theirs to say (`back`).
   */
  private focusTick(): void {
    const s = this.current();
    if (!s) return;
    const len = blockMs(this.mode());
    if (
      s.since !== null &&
      s.awayAt === null &&
      len !== null &&
      this.inBlock() >= len
    ) {
      const now = Date.now();
      const banked = Math.min(MAX_MS, s.blockAt + len);
      const ended = now - (this.elapsed() - banked);
      const blocks = s.blocks + 1;
      this.update({
        banked,
        since: null,
        seen: now,
        blocks,
        breakEnd: ended + breakMs(this.mode(), blocks, len),
        rang: false,
      });
      this.ring();
      return;
    }
    if (s.breakEnd !== null && !s.rang && Date.now() >= s.breakEnd) {
      this.update({ rang: true });
      this.ring();
    }
  }

  private ring(): void {
    if (this.sound()) chime(this.view);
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
   * Log, from a button: opens the recall step first, where the learner
   * writes what they remember before the session is logged (ADR-0038).
   */
  wrapUp(): void {
    if (this.canLog()) this.wrapping.set(true);
  }

  /**
   * Logs the session on its skill and ends it, with what the learner
   * recalled and the cards they wrote. False when it is under a minute;
   * the store says why when it refuses.
   */
  log(extra: { recall?: string; cards?: readonly DraftCard[] } = {}): boolean {
    const s = this.current();
    if (!s || !this.canLog()) return false;
    this.now.set(Date.now());
    const logged = this.actions.logSession({
      skill: s.skill,
      hours: this.hours(),
      day: this.store.model().todayIso,
      note: s.note.trim() || autoNote(s),
      finishes: false,
      recall: extra.recall,
      cards: extra.cards,
      material: s.id,
    });
    if (logged) {
      this.unlock();
      this.write(null);
      this.wrapping.set(false);
    }
    return logged;
  }

  /** Ends the session without logging it. */
  discard(): void {
    this.unlock();
    this.write(null);
    this.wrapping.set(false);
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

  private readFocus(): { mode: FocusMode; sound: boolean } {
    try {
      const v = JSON.parse(
        this.view?.localStorage.getItem(FOCUS_KEY) ?? '{}',
      ) as Record<string, unknown>;
      return {
        mode: isFocusMode(v['mode']) ? v['mode'] : 'free',
        sound: v['sound'] !== false,
      };
    } catch {
      return { mode: 'free', sound: true };
    }
  }

  private saveFocus(): void {
    try {
      this.view?.localStorage.setItem(
        FOCUS_KEY,
        JSON.stringify({ mode: this.mode(), sound: this.sound() }),
      );
    } catch {
      // Storage refused: the choice lasts as long as the page.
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
