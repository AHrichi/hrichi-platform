import { effect, inject, Injectable, signal } from '@angular/core';
import {
  pagesFor,
  type RoadmapSection,
  type StudySubject,
} from '@ah/products/studylm/domain';
import type {
  AnswerEvaluationRequest,
  AnswerEvaluationResult,
  FeedbackRequest,
} from '@ah/products/studylm/learn';
import type { Lesson, SelfExplainFeedback } from '@ah/products/studylm/lessons';
import { StudyLmStore } from '../store/studylm.store';
import {
  assembleLesson,
  formatId,
  type LessonDraft,
  LessonGenerator,
  lessonIdFor,
} from './lesson-generator';
import { isPagesBusy, whenPagesOpen } from './pages-wait';
import { StudyLmApiService, WORKFLOW_FEATURES } from './studylm-api.service';
import {
  type GeneratedLessonRecord,
  StudyLmStorageService,
} from './studylm-storage.service';
import { StudyLmSyncService } from './studylm-sync.service';

/** A lesson being written, as the screens follow it. */
export interface LessonJob {
  status: 'planning' | 'writing' | 'ready' | 'failed' | 'cancelled';
  draft: LessonDraft | null;
  /** The lesson so far: the blocks finished, in order. */
  lesson: Lesson | null;
  error: string | null;
  /** While planning waits for the official pages: when they are tried again. */
  resumesAt?: number | null;
  /** Failed because the pages stayed out of reach: memory is an offer. */
  pagesBusy?: boolean;
}

export interface LessonWriting {
  signal?: AbortSignal;
  /** Write without the official pages when they can't be read. */
  fromMemory?: boolean;
  /** False in a bulk run, which waits for all its jobs at once. */
  waits?: boolean;
}

/**
 * Writes lessons for roadmap sections on demand and keeps them on the
 * device. Jobs live here, not in a screen, so writing carries on while
 * the learner moves around StudyLM.
 */
@Injectable({ providedIn: 'root' })
export class LessonGenerationService {
  private readonly api = inject(StudyLmApiService);
  private readonly storage = inject(StudyLmStorageService);
  private readonly store = inject(StudyLmStore);
  private readonly sync = inject(StudyLmSyncService, { optional: true });
  private readonly running = new Map<string, AbortController>();
  /** What each lesson was asked for, to ask again. */
  private readonly asked = new Map<
    string,
    { subject: StudySubject; section: RoadmapSection }
  >();

  readonly jobs = signal<Record<string, LessonJob>>({});
  /** Lesson ids already saved, so the roadmap can offer to open them. */
  readonly saved = signal<ReadonlySet<string>>(new Set());

  private readonly generator = new LessonGenerator((request, cancel) =>
    this.api.generateLessonPart(
      request,
      this.store.n8nConfig().activeEndpoint,
      cancel,
    ),
  );

  constructor() {
    this.refreshSaved();
    if (this.sync) {
      let appliedPullRev = 0;
      effect(() => {
        const rev = this.sync?.lessonsPulledRevision() ?? 0;
        if (rev === 0 || rev === appliedPullRev) return;
        appliedPullRev = rev;
        this.refreshSaved();
      });
    }
  }

  refreshSaved(): void {
    void this.storage
      .listGeneratedLessons()
      .then((records) => this.saved.set(new Set(records.map((r) => r.id))));
  }

  idFor(subject: StudySubject, section: RoadmapSection): string {
    return lessonIdFor(subject.id, section.id);
  }

  /** Starts writing; returns the lesson id at once, so a screen can follow. */
  start(subject: StudySubject, section: RoadmapSection): string {
    const id = this.idFor(subject, section);
    void this.generateLesson(subject, section).catch(() => undefined);
    return id;
  }

  /** Writes a lesson that failed once more, from memory if need be. */
  again(id: string, { fromMemory = false } = {}): void {
    const asked = this.asked.get(id);
    if (!asked) return;
    void this.generateLesson(asked.subject, asked.section, {
      fromMemory,
    }).catch(() => undefined);
  }

  /**
   * Generates a lesson and returns a Promise that resolves when finished,
   * or throws if generation failed (so retry mechanisms can retry it).
   */
  async generateLesson(
    subject: StudySubject,
    section: RoadmapSection,
    { signal, fromMemory = false, waits = true }: LessonWriting = {},
  ): Promise<Lesson> {
    const id = this.idFor(subject, section);
    this.asked.set(id, { subject, section });
    this.running.get(id)?.abort();
    const controller = new AbortController();
    this.running.set(id, controller);

    if (signal) {
      if (signal.aborted) {
        controller.abort();
      } else {
        signal.addEventListener('abort', () => controller.abort(), {
          once: true,
        });
      }
    }

    const planning = (resumesAt: number | null) =>
      this.setJob(id, {
        status: 'planning',
        draft: null,
        lesson: null,
        error: null,
        resumesAt,
      });
    planning(null);

    try {
      const outline = () =>
        this.generator.outline(
          {
            subject: subject.title,
            sectionTitle: section.title,
            sectionSummary: section.summary,
            subtopics: section.subtopics,
            tier: section.difficultyTier,
            pages: this.readsPages()
              ? pagesFor(
                  section,
                  subject.roadmap?.branches.flatMap((b) => b.sections) ?? [],
                ).map(({ url }) => url)
              : [],
            fromMemory,
          },
          controller.signal,
        );
      const plan = await (waits
        ? whenPagesOpen(outline, {
            signal: controller.signal,
            waiting: planning,
          })
        : outline());
      const draft = await this.generator.write(
        plan,
        section.difficultyTier,
        controller.signal,
        (current) =>
          this.setJob(id, {
            status: 'writing',
            draft: current,
            lesson: assembleLesson(id, formatId(section.id), current),
            error: null,
          }),
      );
      const lesson = assembleLesson(id, formatId(section.id), draft);
      await this.finish(id, subject.id, section.id, draft);
      return lesson;
    } catch (error) {
      // Asked for again meanwhile: the job now tells how that one is going.
      if (this.running.get(id) !== controller) throw error;
      const job = this.jobs()[id];
      const { aborted } = controller.signal;
      this.setJob(id, {
        status: aborted ? 'cancelled' : 'failed',
        draft: job?.draft ?? null,
        lesson: job?.lesson ?? null,
        error: aborted ? null : messageOf(error),
        pagesBusy: !aborted && waits && isPagesBusy(error),
      });
      throw error;
    } finally {
      if (this.running.get(id) === controller) {
        this.running.delete(id);
      }
    }
  }

  private readsPages(): boolean {
    return (this.store.n8nConfig().features ?? []).includes(
      WORKFLOW_FEATURES.pages,
    );
  }

  /** AI feedback on a self-explanation, for the lesson checks. */
  feedback(request: FeedbackRequest): Promise<SelfExplainFeedback> {
    return this.generator.feedback(request, new AbortController().signal);
  }

  /** AI evaluation on a learner's answer, tolerant of typos and variations. */
  async evaluateAnswer(
    request: AnswerEvaluationRequest,
  ): Promise<AnswerEvaluationResult> {
    try {
      const response = await this.api.evaluateAnswer(
        request,
        this.store.n8nConfig().activeEndpoint,
      );
      return {
        correct: response.correct,
        isTypo: response.isTypo,
        feedback: response.feedback,
      };
    } catch {
      return {
        correct: false,
        isTypo: false,
        feedback: `Expected: "${request.expected}".`,
      };
    }
  }

  cancel(id: string): void {
    this.running.get(id)?.abort();
  }

  /** Writes one skipped block again, and puts it in its place. */
  async retryBlock(id: string, blockId: string): Promise<void> {
    const record = await this.storage.getGeneratedLesson(id);
    if (!record) return;
    const section = record.draft.outline.sections.find((s) =>
      s.blocks.some((b) => b.id === blockId),
    );
    const planned = section?.blocks.find((b) => b.id === blockId);
    if (!section || !planned) return;
    const draft: LessonDraft = {
      ...record.draft,
      blocks: { ...record.draft.blocks, [blockId]: { state: 'writing' } },
    };
    this.setJob(id, {
      status: 'writing',
      draft,
      lesson: record.lesson,
      error: null,
    });
    try {
      draft.blocks[blockId] = await this.generator.block(
        record.draft,
        section,
        planned,
        new AbortController().signal,
      );
    } catch (error) {
      draft.blocks[blockId] = { state: 'skipped', reason: messageOf(error) };
    }
    await this.finish(id, record.subjectId, record.sectionId, draft);
  }

  private async finish(
    id: string,
    subjectId: string,
    sectionId: string,
    draft: LessonDraft,
  ): Promise<void> {
    const lesson = assembleLesson(id, formatId(sectionId), draft);
    const record: GeneratedLessonRecord = {
      id,
      subjectId,
      sectionId,
      draft,
      lesson,
      generatedAt: new Date().toISOString(),
    };
    await this.storage.saveGeneratedLesson(record);
    this.saved.update((ids) => new Set([...ids, id]));
    this.setJob(id, { status: 'ready', draft, lesson, error: null });
  }

  private setJob(id: string, job: LessonJob): void {
    this.jobs.update((jobs) => ({ ...jobs, [id]: job }));
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Writing the lesson failed.';
}
