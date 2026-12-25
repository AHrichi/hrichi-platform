import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  resource,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { type CaptureItem, LearnThis } from '@ah/learning/client';
import { APP_MODE } from '@ah/platform/app-mode';
import { isAppEnabled } from '@ah/shared/content';
import { map } from 'rxjs';
import {
  type ExplainRequest,
  LessonView,
  type LessonProgressState,
} from '@ah/products/studylm/learn';
import {
  type Block,
  CATALOG,
  loadBuiltInLessons,
} from '@ah/products/studylm/lessons';
import type { RoadmapSection } from '@ah/products/studylm/domain';
import { PagesNotice } from '../../components/pages-notice/pages-notice';
import { LessonGenerationService } from '../../services/lesson-generation.service';
import {
  type GeneratedLessonRecord,
  StudyLmStorageService,
} from '../../services/studylm-storage.service';
import { StudyLmSyncService } from '../../services/studylm-sync.service';
import {
  lessonCardItems,
  StudyLmReviews,
} from '../../services/studylm-reviews.service';
import { StudyLmStore } from '../../store/studylm.store';
import { StudyLmScreens } from '../../shell/studylm-screens';
import { PreferencesStore } from '@ah/shared/state';
import { injectStudyFlowWords } from '../../i18n/study-flow-words';
import { STUDYLM_COPY } from '../../i18n/studylm-copy';

/** One lesson, opened where the learner left it, or followed as it's written. */
@Component({
  selector: 'ah-studylm-lesson-screen',
  imports: [LearnThis, LessonView, PagesNotice, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="lesson-top-nav" aria-label="Lesson navigation">
      <a class="back" routerLink="..">{{ copy().learn.allLessonsBack }}</a>
    </nav>

    @if (job(); as j) {
      @if (j.status === 'planning' || j.status === 'writing') {
        <section
          class="progress"
          aria-live="polite"
          aria-label="Writing the lesson"
        >
          <p class="title">
            {{
              j.status === 'planning'
                ? copy().learn.planningLesson
                : copy().learn.writingBlockPrefix +
                  ' ' +
                  done() +
                  ' ' +
                  copy().learn.of +
                  ' ' +
                  planned().length +
                  '…'
            }}
          </p>
          @if (j.resumesAt) {
            <studylm-pages-notice [until]="j.resumesAt" />
          }
          @if (planned().length) {
            <p>{{ copy().learn.startReadingNow }}</p>
            <details>
              <summary>{{ copy().learn.seeParts }}</summary>
              <ol class="blocks">
                @for (b of planned(); track b.id) {
                  <li [class]="b.state">
                    <span aria-hidden="true">{{ icons[b.state] }}</span>
                    {{ b.label }}
                  </li>
                }
              </ol>
            </details>
          }
          <button type="button" class="ghost" (click)="cancel()">
            {{ copy().learn.cancel }}
          </button>
        </section>
      } @else if (j.status === 'failed' && j.pagesBusy) {
        <div class="progress">
          <studylm-pages-notice
            [until]="null"
            [canRetry]="true"
            (retry)="again(false)"
            (fromMemory)="again(true)"
          />
        </div>
      } @else if (j.status === 'failed') {
        <p class="error" role="alert">
          {{ copy().learn.errorWritingPrefix }} {{ j.error }}
          <a routerLink="../../roadmap">{{ copy().learn.backToRoadmap }}</a>
          {{ copy().learn.toTryAgain }}
        </p>
      } @else if (j.status === 'cancelled') {
        <p class="error" role="status">{{ copy().learn.writingCancelled }}</p>
      }
    }

    @if (skipped().length) {
      <section class="skipped" aria-label="Skipped blocks">
        <p>
          {{ skipped().length }}
          {{
            skipped().length === 1
              ? copy().learn.skippedBlockSingular
              : copy().learn.skippedBlockPlural
          }}
        </p>
        <ul>
          @for (s of skipped(); track s.id) {
            <li>
              <strong>{{ s.label }}</strong
              >: {{ s.reason }}
              <button
                type="button"
                class="ghost"
                (click)="retry(s.id)"
                [disabled]="busy()"
              >
                {{ copy().learn.tryBlockAgain }}
              </button>
            </li>
          }
        </ul>
      </section>
    }

    @if (lesson(); as current) {
      @if (origin(); as from) {
        <p class="origin">
          @if (from.length) {
            {{ flow().writtenFrom }}
            @for (page of from; track page.url) {
              <a [href]="page.url" target="_blank" rel="noopener noreferrer"
                ><bdi>{{ page.title }}</bdi>
                <span aria-hidden="true">↗</span></a
              >
            }
          } @else {
            {{ flow().fromMemory }}
          }
        </p>
      }
      <sl-lesson-view
        [lesson]="current"
        [progress]="data.value()?.progress ?? null"
        [writing]="busy()"
        [canExplain]="store.aiReady()"
        (progressChange)="save($event)"
        (explain)="explain($event)"
      >
        <div lessonAfter class="after">
          @if (data.value()?.next; as next) {
            <a class="next-lesson" [routerLink]="['..', next.id]">
              <span>{{ copy().learn.nextLesson }}</span>
              <strong>{{ next.title }}</strong>
            </a>
          }
          @if (learningOn && reviewItems().length) {
            <ah-learn-this
              [items]="reviewItems()"
              [label]="copy().learn.addToReviews"
              [demoLabel]="copy().reviews.tryInDemo"
              [standaloneHint]="copy().reviews.standaloneHint"
              [sentLabel]="copy().reviews.sentToReviews"
              variant="primary"
              size="md"
            />
          }
          @if (relatedSection(); as sec) {
            <div class="next-steps-buttons">
              <button
                type="button"
                class="next-step-btn"
                (click)="goToFlashcards(sec.id)"
              >
                {{ copy().learn.practiceFlashcardsBtn }} ({{
                  sectionCardsCount()
                }})
              </button>
              <button
                type="button"
                class="next-step-btn"
                (click)="goToQuiz(sec.id)"
              >
                {{ copy().learn.takeDiagnosticQuizBtn }} ({{
                  sectionQuizCount()
                }})
              </button>
              <button
                type="button"
                class="next-step-btn"
                (click)="goToRoadmap(sec.id)"
              >
                {{ copy().learn.backToRoadmapCardBtn }}
              </button>
            </div>
          }
        </div>
      </sl-lesson-view>
    } @else if (data.isLoading()) {
      <p role="status">{{ copy().learn.loadingLesson }}</p>
    } @else if (!job()) {
      <p role="alert">{{ copy().learn.noLessonAtAddress }}</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-4);
    }
    .lesson-top-nav,
    .origin,
    .progress,
    .skipped {
      inline-size: 100%;
      max-inline-size: 46rem;
      margin-inline: auto;
      box-sizing: border-box;
    }
    .back {
      display: inline-flex;
      align-items: center;
      min-block-size: 2.75rem;
      color: var(--color-accent-default);
      font-weight: var(--font-weight-semibold);
      text-decoration: none;
    }
    .origin {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--space-3);
      margin-block: 0;
      color: var(--color-text-default);
      font-size: var(--font-size-200);

      a {
        display: inline-flex;
        align-items: center;
        gap: var(--space-1);
        min-block-size: 1.5rem;
        color: var(--color-accent-default);
      }
    }
    .after {
      display: grid;
      gap: var(--space-4);
      justify-items: start;
    }
    .next-lesson {
      display: grid;
      gap: var(--space-1);
      inline-size: 100%;
      box-sizing: border-box;
      padding: var(--space-4);
      border: 1px solid var(--color-accent-default);
      border-radius: var(--radius-lg);
      color: var(--color-text-default);
      text-decoration: none;

      span {
        color: var(--color-accent-default);
        font-size: var(--font-size-200);
      }

      &:hover {
        background: var(--color-accent-subtle);
      }
    }
    .next-steps-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .next-step-btn {
      min-block-size: 2.75rem;
      padding-inline: var(--space-3);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--color-text-default);
      font: inherit;
      font-size: var(--font-size-200);
      cursor: pointer;

      &:hover {
        background: var(--color-bg-raised);
      }
    }
    .progress,
    .skipped {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-4);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
    }
    .title,
    .skipped p {
      margin: 0;
    }
    .title {
      font-weight: var(--font-weight-semibold);
    }
    .blocks {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: var(--font-size-200);
    }
    .blocks .pending {
      color: var(--color-text-muted);
    }
    .blocks .skipped {
      color: var(--color-warning-default);
    }
    .skipped ul {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding-inline-start: var(--space-4);
    }
    .error {
      color: var(--color-danger-default);
    }
    .ghost {
      min-block-size: 2.75rem;
      padding: 0 var(--space-3);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--color-text-default);
      font: inherit;
      cursor: pointer;
    }
    .progress .ghost {
      justify-self: start;
    }
  `,
})
export class LessonScreen {
  /** From the route, `learn/:lessonId`; read here so standalone works too. */
  private readonly lessonId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => params.get('lessonId') ?? ''),
    ),
    { initialValue: '' },
  );

  private readonly storage = inject(StudyLmStorageService);
  private readonly generation = inject(LessonGenerationService);
  private readonly sync = inject(StudyLmSyncService, { optional: true });
  protected readonly store = inject(StudyLmStore);
  protected readonly screens = inject(StudyLmScreens);
  private readonly preferences = inject(PreferencesStore, { optional: true });
  /**
   * The Learning Engine is reachable: always from standalone StudyLM (it
   * opens the learning app), and inside the portfolio only while the
   * learning app is visible there.
   */
  protected readonly learningOn =
    (inject(APP_MODE, { optional: true }) ?? 'standalone') === 'standalone' ||
    isAppEnabled('learning');

  /**
   * The lesson's card seeds as captures for the Learning Engine, so a
   * finished lesson can join the daily set (ADR-0024).
   */
  protected readonly reviewItems = computed<CaptureItem[]>(() => {
    const lesson = this.lesson();
    return lesson ? lessonCardItems(lesson) : [];
  });
  private readonly reviews = inject(StudyLmReviews);

  readonly copy = computed(
    () => STUDYLM_COPY[this.preferences?.language() ?? 'en'] ?? STUDYLM_COPY.en,
  );

  protected readonly flow = injectStudyFlowWords().flow;

  protected readonly icons: Record<string, string> = {
    pending: '○',
    writing: '…',
    ready: '✓',
    skipped: '!',
  };

  protected readonly data = resource({
    params: () => this.lessonId(),
    loader: async ({ params: id }) => {
      const generated = id.startsWith('gen-');
      const [record, builtIn, progress] = await Promise.all([
        generated ? this.storage.getGeneratedLesson(id) : null,
        generated ? [] : loadBuiltInLessons(),
        this.storage.getLessonProgress(id),
      ]);
      const at = builtIn.findIndex((l) => l.id === id);
      const next = record
        ? await this.nextGenerated(record)
        : at >= 0
          ? builtIn[at + 1]
          : undefined;
      return {
        lesson: record?.lesson ?? builtIn[at] ?? null,
        draft: record?.draft ?? null,
        progress,
        record,
        next: next ? { id: next.id, title: next.title } : null,
      };
    },
  });

  protected readonly relatedSection = computed<RoadmapSection | null>(() => {
    const rec = this.data.value()?.record;
    if (!rec) return null;
    return this.store.allSections().find((s) => s.id === rec.sectionId) ?? null;
  });

  protected readonly sectionCardsCount = computed(() => {
    const sec = this.relatedSection();
    if (!sec) return 0;
    return this.store.flashcards().filter((c) => c.sectionId === sec.id).length;
  });

  protected readonly sectionQuizCount = computed(() => {
    const sec = this.relatedSection();
    if (!sec) return 0;
    return this.store.quizQuestions().filter((q) => q.sectionId === sec.id)
      .length;
  });

  /** The lesson of the next roadmap section that has one. */
  private async nextGenerated(
    record: GeneratedLessonRecord,
  ): Promise<{ id: string; title: string } | undefined> {
    const lessons = await this.storage.listGeneratedLessons();
    const bySection = new Map(
      lessons
        .filter((l) => l.subjectId === record.subjectId)
        .map((l) => [l.sectionId, l]),
    );
    const subject = this.store
      .subjects()
      .find((s) => s.id === record.subjectId);
    const sections =
      subject?.roadmap?.branches.flatMap((branch) => branch.sections) ?? [];
    const at = sections.findIndex((s) => s.id === record.sectionId);
    if (at < 0) return undefined;
    const next = sections.slice(at + 1).find((s) => bySection.has(s.id));
    const found = next && bySection.get(next.id);
    return found && { id: found.id, title: found.lesson.title };
  }

  /** Asks the AI to say a screen again in simpler words. */
  protected explain(screen: ExplainRequest): void {
    void this.store.requestDeepDive({
      subject: this.store.activeSubject()?.title ?? this.lesson()?.title ?? '',
      conceptTitle: screen.title,
      difficultyTier: 'beginner',
      sectionCode: this.relatedSection()?.code,
      promptOrQuestion:
        'I read the text below and did not understand it. Explain the same idea again for a beginner: short sentences, everyday words, one real-life comparison, then one tiny example. Say what each technical word means.',
      answerOrExplanation: screen.text,
    });
  }

  protected goToRoadmap(sectionId: string): void {
    this.store.setSelectedSection(sectionId);
    void this.screens.goToSectionRoadmap(sectionId);
  }

  protected goToFlashcards(sectionId: string): void {
    this.store.setCardSectionFilter(sectionId);
    void this.screens.goToSectionFlashcards(sectionId);
  }

  protected goToQuiz(sectionId: string): void {
    this.store.setQuizSectionFilter(sectionId);
    void this.screens.goToSectionQuiz(sectionId);
  }

  protected readonly job = computed(
    () => this.generation.jobs()[this.lessonId()] ?? null,
  );
  protected readonly busy = computed(() => {
    const status = this.job()?.status;
    return status === 'planning' || status === 'writing';
  });

  /** While writing, the blocks done so far; afterwards, the saved lesson. */
  protected readonly lesson = computed(() =>
    this.busy()
      ? (this.job()?.lesson ?? null)
      : (this.data.value()?.lesson ?? null),
  );

  private readonly draft = computed(() =>
    this.busy()
      ? (this.job()?.draft ?? null)
      : (this.data.value()?.draft ?? null),
  );

  /**
   * The official pages an AI-written lesson comes from; empty when it was
   * written from memory, null for a built-in lesson.
   */
  protected readonly origin = computed(() => {
    const draft = this.draft();
    if (!draft) return null;
    const docs = this.store.allSections().flatMap((s) => s.officialDocs);
    return (draft.readPages ?? []).map((url) => ({
      url,
      title: docs.find((doc) => doc.url === url)?.title ?? url,
    }));
  });

  protected readonly planned = computed(() => {
    const draft = this.draft();
    if (!draft) return [];
    return draft.outline.sections.flatMap((section) =>
      section.blocks.map((b) => ({
        id: b.id,
        label: `${section.title}: ${CATALOG[b.kind].label}`,
        state: draft.blocks[b.id]?.state ?? 'pending',
      })),
    );
  });
  protected readonly done = computed(
    () =>
      this.planned().filter((b) => b.state === 'ready' || b.state === 'skipped')
        .length + 1,
  );
  protected readonly skipped = computed(() => {
    const draft = this.draft();
    if (!draft || this.busy()) return [];
    return this.planned().flatMap((b) => {
      const status = draft.blocks[b.id];
      return status?.state === 'skipped'
        ? [{ ...b, reason: status.reason }]
        : [];
    });
  });

  constructor() {
    if (this.sync) {
      let appliedLessonsRev = this.sync.lessonsPulledRevision();
      let appliedProgressRev = this.sync.progressPulledRevision();
      effect(() => {
        const lRev = this.sync?.lessonsPulledRevision() ?? 0;
        const pRev = this.sync?.progressPulledRevision() ?? 0;
        const lessonUpdated = lRev !== appliedLessonsRev;
        const progressUpdated = pRev !== appliedProgressRev;
        if (!lessonUpdated && !progressUpdated) return;
        appliedLessonsRev = lRev;
        appliedProgressRev = pRev;
        const id = this.lessonId();
        const busy = untracked(() => this.busy());
        const pulledLessons = untracked(
          () => this.sync?.lastPulledLessonIds() ?? new Set<string>(),
        );
        if (
          !busy &&
          (progressUpdated || (lessonUpdated && pulledLessons.has(id)))
        ) {
          this.data.reload();
        }
      });
    }

    const title = inject(Title);
    effect(() => {
      const name = this.lesson()?.title;
      if (name) title.setTitle(`${name} · StudyLM`);
    });
    // When writing finishes, show the saved lesson.
    effect(() => {
      if (this.job()?.status === 'ready') untracked(() => this.data.reload());
    });
  }

  protected cancel(): void {
    this.generation.cancel(this.lessonId());
  }

  /** Another go when the official pages couldn't be read. */
  protected again(fromMemory: boolean): void {
    this.generation.again(this.lessonId(), { fromMemory });
  }

  protected retry(blockId: string): void {
    void this.generation.retryBlock(this.lessonId(), blockId);
  }

  private reportedChecksLessonId = '';
  private reportedChecks = new Map<string, boolean>();

  protected save(progress: LessonProgressState): void {
    void this.storage.saveLessonProgress({
      lessonId: this.lessonId(),
      ...progress,
      updatedAt: new Date().toISOString(),
    });
    const lesson = this.lesson();
    if (lesson && !this.busy()) {
      if (this.reportedChecksLessonId !== lesson.id) {
        this.reportedChecksLessonId = lesson.id;
        this.reportedChecks = new Map(
          Object.entries(this.data.value()?.progress?.checks ?? {}).map(
            ([id, rec]) => [id, rec.correct],
          ),
        );
      }
      const blocksById = new Map<string, Block>();
      for (const s of lesson.sections) {
        for (const b of s.blocks) {
          blocksById.set(b.id, b);
        }
      }
      for (const [id, rec] of Object.entries(progress.checks)) {
        if (this.reportedChecks.get(id) === rec.correct) continue;
        this.reportedChecks.set(id, rec.correct);
        const block = blocksById.get(id);
        if (block) {
          this.reviews.lessonCheckAnswered(lesson, block, rec.correct);
        }
      }
      // A finished lesson's cards join the daily reviews once linked; each
      // card goes once, so saving again later sends nothing.
      if (progress.completedAt) {
        this.reviews.lessonFinished(lesson);
      }
    }
  }
}
