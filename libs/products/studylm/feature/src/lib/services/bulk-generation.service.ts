import { computed, inject, Injectable, signal } from '@angular/core';
import { APP_MODE } from '@ah/platform/app-mode';
import type { RoadmapSection, StudySubject } from '@ah/products/studylm/domain';
import { StudyLmStore } from '../store/studylm.store';
import { type BulkJobStatus, type QueueJob, runBulkQueue } from './bulk-queue';
import { LessonGenerationService } from './lesson-generation.service';
import { isPagesBusy } from './pages-wait';

/**
 * Inside the portfolio (embedded-demo) a visitor shares the owner's free
 * model quota with everyone else, so one click writes at most this many
 * pieces. The standalone app has no cap.
 */
export const DEMO_BULK_LIMIT = 3;

export type BulkKind = 'lesson' | 'cards' | 'quiz';
export const BULK_KINDS: readonly BulkKind[] = ['lesson', 'cards', 'quiz'];

/** One request's worth of work: a lesson, or a section's cards and quiz. */
export interface BulkJob extends QueueJob {
  readonly id: string;
  readonly kinds: readonly BulkKind[];
  readonly section: Pick<RoadmapSection, 'id' | 'code' | 'title'>;
}

export interface BulkJobState {
  job: BulkJob;
  status: BulkJobStatus;
  error: string | null;
}

export type BulkOutcome = 'finished' | 'cancelled' | 'busy';

/** Whether a failure is worth waiting for (busy models, no connection). */
function passes(error: unknown): boolean {
  return (error as { passes?: boolean } | null)?.passes === true;
}

/**
 * Writes the missing lessons, flashcards and quizzes of a whole roadmap
 * (ADR-0062). Sections go in roadmap order, each one complete before the
 * next, so the learner can start on the first while the rest is written.
 * Everything is saved as it arrives: a run that stops is picked up where it
 * left off by starting it again.
 */
@Injectable({ providedIn: 'root' })
export class BulkGenerationService {
  private readonly lessons = inject(LessonGenerationService);
  private readonly store = inject(StudyLmStore);
  /** One click writes only a few pieces here. */
  readonly capped = inject(APP_MODE, { optional: true }) === 'embedded-demo';

  /** What the learner wants written. */
  readonly kinds = signal<ReadonlySet<BulkKind>>(new Set(BULK_KINDS));
  readonly isGenerating = signal(false);
  readonly jobs = signal<readonly BulkJobState[]>([]);
  /** When work goes on, while the AI is busy; null otherwise. */
  readonly resumesAt = signal<number | null>(null);
  /** How the last run ended; null before one, and during one. */
  readonly outcome = signal<BulkOutcome | null>(null);
  /**
   * What the last busy refusal was about: the official pages, which can be
   * done without, or every model.
   */
  readonly pagesBusy = signal(false);
  /** The subject being written, which may not be the open one. */
  readonly runSubject = signal<Pick<StudySubject, 'id' | 'title'> | null>(null);

  readonly done = computed(() => this.withStatus('done'));
  readonly failed = computed(() => this.withStatus('failed'));
  readonly writing = computed(() => this.withStatus('writing'));
  readonly percent = computed(() => {
    const total = this.jobs().length;
    if (total === 0) return 0;
    const over = this.done().length + this.failed().length;
    return Math.round((over / total) * 100);
  });

  private controller: AbortController | null = null;
  /** This run may write without the official pages. */
  private fromMemory = false;

  /** The open subject's sections that lack each kind. */
  readonly missing = computed<Record<BulkKind, readonly RoadmapSection[]>>(
    () => {
      const subject = this.store.activeSubject();
      if (!subject) return { lesson: [], cards: [], quiz: [] };
      const sections = this.store.allSections();
      const saved = this.lessons.saved();
      const written = (items: readonly { sectionId?: string }[]) =>
        new Set(items.map(({ sectionId }) => sectionId));
      const cards = written(
        subject.flashcards.filter((c) => c.sourceCitation !== 'Manual Note'),
      );
      const quiz = written(
        subject.quizQuestions.filter((q) => q.sourceCitation !== 'Manual Note'),
      );
      return {
        lesson: sections.filter(
          (s) => !saved.has(this.lessons.idFor(subject, s)),
        ),
        cards: sections.filter((s) => !cards.has(s.id)),
        quiz: sections.filter((s) => !quiz.has(s.id)),
      };
    },
  );

  /** What a run would write now, with the demo's cap applied. */
  readonly planned = computed<readonly BulkJob[]>(() => {
    const subject = this.store.activeSubject();
    if (!subject) return [];
    const wanted = this.kinds();
    const missing = this.missing();
    const lacks = (kind: BulkKind, section: RoadmapSection) =>
      wanted.has(kind) && missing[kind].includes(section);
    const jobs = this.store.allSections().flatMap((section) => {
      const practice = (['cards', 'quiz'] as const).filter((kind) =>
        lacks(kind, section),
      );
      return [
        ...(lacks('lesson', section) ? [this.lessonJob(subject, section)] : []),
        ...(practice.length > 0
          ? [this.practiceJob(subject, section, practice)]
          : []),
      ];
    });
    return this.capped ? jobs.slice(0, DEMO_BULK_LIMIT) : jobs;
  });

  toggle(kind: BulkKind): void {
    this.kinds.update((kinds) => {
      const next = new Set(kinds);
      if (!next.delete(kind)) next.add(kind);
      return next;
    });
  }

  /** Writes everything planned. */
  start(): Promise<BulkOutcome | null> {
    return this.run(this.planned(), this.store.activeSubject());
  }

  /** Another go at what the last run couldn't write. */
  retryFailed(): Promise<BulkOutcome | null> {
    return this.run(
      this.failed().map(({ job }) => job),
      this.runSubject(),
    );
  }

  /** What a run left when the pages stayed out of reach, without them. */
  writeRestFromMemory(): Promise<BulkOutcome | null> {
    return this.run(
      this.jobs()
        .filter(({ status }) => status !== 'done')
        .map(({ job }) => job),
      this.runSubject(),
      true,
    );
  }

  cancel(): void {
    this.controller?.abort();
  }

  /** Puts away the last run's report. */
  dismiss(): void {
    if (this.isGenerating()) return;
    this.jobs.set([]);
    this.outcome.set(null);
  }

  private async run(
    jobs: readonly BulkJob[],
    subject: Pick<StudySubject, 'id' | 'title'> | null,
    fromMemory = false,
  ): Promise<BulkOutcome | null> {
    if (this.isGenerating() || jobs.length === 0) return null;
    const controller = new AbortController();
    this.controller = controller;
    this.fromMemory = fromMemory;
    this.pagesBusy.set(false);
    this.isGenerating.set(true);
    this.outcome.set(null);
    this.runSubject.set(subject);
    this.jobs.set(
      jobs.map((job) => ({ job, status: 'waiting' as const, error: null })),
    );
    try {
      const outcome = await runBulkQueue(
        jobs,
        {
          status: (job, status, error) =>
            this.jobs.update((all) =>
              all.map((state) =>
                state.job === job
                  ? {
                      job,
                      status,
                      error: error instanceof Error ? error.message : null,
                    }
                  : state,
              ),
            ),
          paused: (until) => this.resumesAt.set(until),
        },
        {
          signal: controller.signal,
          passes: (error) => {
            if (!passes(error)) return false;
            this.pagesBusy.set(isPagesBusy(error));
            return true;
          },
        },
      );
      this.outcome.set(outcome);
      return outcome;
    } finally {
      this.resumesAt.set(null);
      this.isGenerating.set(false);
      this.controller = null;
    }
  }

  private lessonJob(subject: StudySubject, section: RoadmapSection): BulkJob {
    return {
      id: `lesson:${section.id}`,
      kinds: ['lesson'],
      section,
      // A lesson writes two blocks at a time, so it takes both lanes.
      lanes: 2,
      run: async (_lane, signal) => {
        // Written by hand while the run was waiting or busy elsewhere.
        if (this.lessons.saved().has(this.lessons.idFor(subject, section))) {
          return;
        }
        await this.lessons.generateLesson(subject, section, {
          signal,
          fromMemory: this.fromMemory,
          waits: false,
        });
      },
    };
  }

  private practiceJob(
    subject: StudySubject,
    section: RoadmapSection,
    kinds: readonly BulkKind[],
  ): BulkJob {
    return {
      id: `practice:${section.id}`,
      kinds,
      section,
      lanes: 1,
      run: (lane, signal) =>
        this.store.generatePractice(
          section.id,
          { cards: kinds.includes('cards'), quiz: kinds.includes('quiz') },
          {
            subjectId: subject.id,
            lane,
            cancel: signal,
            fromMemory: this.fromMemory,
            waits: false,
          },
        ),
    };
  }

  private withStatus(status: BulkJobStatus): readonly BulkJobState[] {
    return this.jobs().filter((state) => state.status === status);
  }
}
