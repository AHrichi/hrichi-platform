import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { type TourDefinition, TourService } from '@ah/platform/tour';
import { GABES_FOCUS } from '../park/focus';
import { canBuild } from '../park/guards';
import { ParkSession } from '../park/park-session';
import {
  type ChapterId,
  chaptersFor,
  WIZARD_VERSION,
  type WizardChapter,
  wizardTour,
} from './gabes-wizard';

const KEY = 'gabes.wizard';

interface Kept {
  readonly version: number;
  /** Chapters walked to their last step. */
  readonly done: readonly ChapterId[];
  /** The board's invitation was answered (taken or "Not now"). */
  readonly answered: boolean;
}

const EMPTY: Kept = { version: WIZARD_VERSION, done: [], answered: false };

function read(): Kept {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    const kept = raw ? (JSON.parse(raw) as Partial<Kept>) : null;
    if (!kept || kept.version !== WIZARD_VERSION) return EMPTY;
    return {
      version: WIZARD_VERSION,
      done: Array.isArray(kept.done) ? kept.done : [],
      answered: kept.answered === true,
    };
  } catch {
    return EMPTY;
  }
}

/**
 * The wizard on this phone: which chapters this person can take, which
 * they've seen, and running all of them or a chosen few. A chapter counts
 * as seen once every one of its steps has been shown, whether the tour was
 * finished or skipped after it.
 */
@Injectable({ providedIn: 'root' })
export class WizardService {
  private readonly tour = inject(TourService);
  private readonly session = inject(ParkSession);
  private readonly focus = inject(GABES_FOCUS);
  /** As the shell decides it: the build-only app, for whoever may build. */
  private readonly viewer = computed(() => ({
    can: (p: Parameters<ParkSession['can']>[0]) => this.session.can(p),
    focused: this.focus === 'build' && canBuild(this.session),
  }));
  private readonly kept = signal<Kept>(read());
  /** Steps shown in the tour running now. */
  private seen = new Set<string>();
  private running: readonly WizardChapter[] = [];
  private definition: TourDefinition | null = null;

  /** The chapters this person can take, in the app's order. */
  readonly chapters = computed(() => chaptersFor(this.viewer()));

  readonly done = computed(() => new Set(this.kept().done));

  /** The wizard's step on screen now, or null. */
  readonly current = signal<string | null>(null);

  /** Worth inviting to: never answered, nothing seen yet. */
  readonly isNew = computed(
    () => !this.kept().answered && this.kept().done.length === 0,
  );

  constructor() {
    effect(() => {
      const step = this.tour.step();
      const active = this.tour.active();
      // The step on screen, for the video player and the recordings.
      this.current.set(
        active?.definition.id === 'wizard' && step ? step.id : null,
      );
      if (active?.definition.id === 'wizard' && step) {
        this.seen.add(step.id);
      } else if (!active && this.running.length > 0) {
        this.finish();
      }
    });
  }

  /** Runs the chosen chapters (all of them when none are given). */
  start(chosen?: readonly ChapterId[], opener: HTMLElement | null = null) {
    const ids = chosen ?? this.chapters().map((c) => c.id);
    const definition = wizardTour(ids, this.viewer());
    if (definition.steps.length === 0) return;
    this.running = this.chapters().filter((c) => ids.includes(c.id));
    this.definition = definition;
    this.seen = new Set();
    this.save({ ...this.kept(), answered: true });
    this.tour.start(definition, opener);
  }

  /**
   * Help for the page at `url`: the chapter that covers it, from its step
   * (the longest matching screen wins, so /build/plan beats /build). False
   * when no step covers the page.
   */
  startHere(url: string, opener: HTMLElement | null = null): boolean {
    const path = url.split(/[?#]/)[0]?.replace(/^\/+/, '') ?? '';
    let best: { chapter: ChapterId; step: string; length: number } | null =
      null;
    for (const chapter of this.chapters()) {
      for (const step of chapter.steps) {
        const route = step.route?.path;
        if (route === undefined) continue;
        const covers =
          route === path || (route !== '' && path.startsWith(route + '/'));
        if (covers && (!best || route.length > best.length)) {
          best = { chapter: chapter.id, step: step.id, length: route.length };
        }
      }
    }
    if (!best) return false;
    const definition = wizardTour([best.chapter], this.viewer());
    const at = definition.steps.findIndex((s) => s.id === best?.step);
    this.running = this.chapters().filter((c) => c.id === best?.chapter);
    this.definition = definition;
    this.seen = new Set();
    this.save({ ...this.kept(), answered: true });
    this.tour.start(definition, opener, Math.max(0, at));
    return true;
  }

  /**
   * The chapter that holds `stepId`, from that step: a guide's "Show me".
   * False when this person can't take that step.
   */
  startAt(stepId: string, opener: HTMLElement | null = null): boolean {
    const chapter = this.chapters().find((c) =>
      c.steps.some((s) => s.id === stepId),
    );
    if (!chapter) return false;
    const definition = wizardTour([chapter.id], this.viewer());
    const at = definition.steps.findIndex((s) => s.id === stepId);
    this.running = [chapter];
    this.definition = definition;
    this.seen = new Set();
    this.save({ ...this.kept(), answered: true });
    this.tour.start(definition, opener, Math.max(0, at));
    return true;
  }

  /** "Not now" on the board's invitation. */
  dismiss(): void {
    this.save({ ...this.kept(), answered: true });
  }

  /** Forget what was seen here: every chapter is new again. */
  reset(): void {
    this.save(EMPTY);
  }

  /** Steps in a chapter, and in the whole wizard, for this person. */
  stepCount(ids?: readonly ChapterId[]): number {
    return this.chapters()
      .filter((c) => !ids || ids.includes(c.id))
      .reduce((n, c) => n + c.steps.length, 0);
  }

  private finish(): void {
    const done = new Set(this.kept().done);
    // Walked to the end: every chapter in it was seen.
    const finished =
      this.definition !== null &&
      this.tour.record(this.definition)?.status === 'finished';
    for (const chapter of this.running) {
      if (finished || chapter.steps.every((s) => this.seen.has(s.id))) {
        done.add(chapter.id);
      }
    }
    this.definition = null;
    this.running = [];
    this.save({ ...this.kept(), done: [...done] });
  }

  private save(kept: Kept): void {
    this.kept.set(kept);
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(kept));
    } catch {
      // Storage blocked: it holds for this visit only.
    }
  }
}
