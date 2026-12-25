import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
} from '@angular/core';
import { AhButton } from '@ah/ui';
import type { RoadmapSection } from '@ah/products/studylm/domain';
import { injectStudyFlowWords } from '../../i18n/study-flow-words';
import { StudyLmStore } from '../../store/studylm.store';

/** What a quiz showed, and the way back to what was missed. */
@Component({
  selector: 'studylm-quiz-result',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quiz-result.html',
  styleUrl: './quiz-result.scss',
})
export class QuizResult {
  protected readonly store = inject(StudyLmStore);
  protected readonly words = injectStudyFlowWords();
  protected readonly copy = computed(() => this.words.flow().quizResult);
  readonly studyCards = output<RoadmapSection>();
  readonly readLesson = output<RoadmapSection>();

  protected readonly score = computed(() => {
    const { correctCount, answeredCount } = this.store.quizSummary();
    return this.words.fill(this.copy().score, {
      correct: correctCount,
      answered: answeredCount,
    });
  });
  protected readonly unanswered = computed(() => {
    const { totalQuestions, answeredCount } = this.store.quizSummary();
    return totalQuestions - answeredCount;
  });

  /** The missed questions, under the section that explains them. */
  protected readonly missed = computed(() => {
    const mistakes = this.store.quizMistakes();
    const groups = this.store
      .allSections()
      .map((section) => ({
        section: section as RoadmapSection | null,
        questions: mistakes.filter((q) => q.sectionId === section.id),
      }))
      .filter(({ questions }) => questions.length > 0);
    const placed = new Set(groups.flatMap(({ questions }) => questions));
    const others = mistakes.filter((q) => !placed.has(q));
    return others.length > 0
      ? [...groups, { section: null, questions: others }]
      : groups;
  });

  protected retry(): void {
    this.store.retryQuizMistakes(this.store.quizMistakes().map((q) => q.id));
  }
}
