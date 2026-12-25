import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AhButton } from '@ah/ui';
import { injectStudyFlowWords } from '../../i18n/study-flow-words';
import { LessonGenerationService } from '../../services/lesson-generation.service';
import {
  type LessonProgress,
  StudyLmStorageService,
} from '../../services/studylm-storage.service';
import { StudyLmScreens } from '../../shell/studylm-screens';
import { StudyLmStore } from '../../store/studylm.store';

interface TodayStep {
  id: 'review' | 'mistakes' | 'lesson' | 'write' | 'new';
  icon: string;
  title: string;
  hint: string;
  go(): void;
}

/**
 * What to study now, in the order that helps most: cards about to be
 * forgotten, then quiz mistakes, then something new. It answers "where do I
 * start?" so opening the app is enough.
 */
@Component({
  selector: 'studylm-today-panel',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today-panel.html',
  styleUrl: './today-panel.scss',
})
export class TodayPanel {
  protected readonly store = inject(StudyLmStore);
  private readonly lessons = inject(LessonGenerationService);
  private readonly screens = inject(StudyLmScreens);
  private readonly words = injectStudyFlowWords();
  protected readonly copy = computed(() => this.words.flow().today);

  /** Null until read, so a finished lesson never flashes up as the next. */
  private readonly progress = signal<ReadonlyMap<
    string,
    LessonProgress
  > | null>(null);

  constructor() {
    void this.loadProgress(inject(StudyLmStorageService));
  }

  private async loadProgress(storage: StudyLmStorageService): Promise<void> {
    const all: LessonProgress[] = await storage
      .getAllLessonProgress()
      .catch(() => []);
    this.progress.set(
      new Map(all.map((p): [string, LessonProgress] => [p.lessonId, p])),
    );
  }

  protected readonly steps = computed<readonly TodayStep[]>(() => {
    const copy = this.copy();
    const { fill } = this.words;
    const { dueCount, newCount } = this.store.cardPlan();
    const mistakes = this.store.allQuizMistakes();
    const steps: TodayStep[] = [];
    if (dueCount > 0) {
      steps.push({
        id: 'review',
        icon: '🔁',
        title: fill(copy.review, { n: dueCount }),
        hint: copy.reviewHint,
        go: () => this.studyCards(),
      });
    }
    if (mistakes.length > 0) {
      steps.push({
        id: 'mistakes',
        icon: '🎯',
        title: fill(copy.mistakes, { n: mistakes.length }),
        hint: copy.mistakesHint,
        go: () => {
          this.store.setActiveTier('all');
          this.store.setQuizSectionFilter('all');
          this.store.retryQuizMistakes(mistakes.map(({ id }) => id));
          void this.screens.go('quiz');
        },
      });
    }
    const lesson = this.lessonStep();
    if (lesson) steps.push(lesson);
    // Reviewing brings the day's new cards along.
    if (dueCount === 0 && newCount > 0) {
      steps.push({
        id: 'new',
        icon: '🃏',
        title: fill(copy.newCards, { n: newCount }),
        hint: copy.newCardsHint,
        go: () => this.studyCards(),
      });
    }
    return steps;
  });

  protected readonly nextCards = computed(() => {
    const at = this.store.cardPlan().nextAt;
    return at
      ? this.words.fill(this.copy().nextCards, { date: this.words.day(at) })
      : null;
  });

  private studyCards(): void {
    this.store.startCardSession();
    void this.screens.go('flashcards');
  }

  /** The first section whose lesson isn't finished: read it, or write it. */
  private lessonStep(): TodayStep | null {
    const subject = this.store.activeSubject();
    const progress = this.progress();
    if (!subject || !progress) return null;
    const section = this.store
      .allSections()
      .find((s) => !progress.get(this.lessons.idFor(subject, s))?.completedAt);
    if (!section) return null;
    const id = this.lessons.idFor(subject, section);
    const copy = this.copy();
    const values = { title: section.title };
    if (this.lessons.saved().has(id)) {
      return {
        id: 'lesson',
        icon: '🧭',
        title: this.words.fill(
          progress.has(id) ? copy.continueLesson : copy.lesson,
          values,
        ),
        hint: copy.lessonHint,
        go: () => void this.screens.goToLesson(id),
      };
    }
    if (!this.store.aiReady()) return null;
    return {
      id: 'write',
      icon: '✍️',
      title: this.words.fill(copy.writeLesson, values),
      hint: copy.writeLessonHint,
      go: () => {
        const status = this.lessons.jobs()[id]?.status;
        if (status !== 'planning' && status !== 'writing') {
          this.lessons.start(subject, section);
        }
        void this.screens.goToLesson(id);
      },
    };
  }
}
