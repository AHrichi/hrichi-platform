import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import {
  AhBadge,
  AhButton,
  AhCodeBlock,
  AhEmptyState,
  AhSegmentedControl,
  AhSelect,
  type AhSelectOption,
} from '@ah/ui';
import { StudyLmStore } from '../../store/studylm.store';
import { StudyLmScreens } from '../../shell/studylm-screens';
import { LessonGenerationService } from '../../services/lesson-generation.service';
import { PreferencesStore } from '@ah/shared/state';
import { STUDYLM_COPY } from '../../i18n/studylm-copy';
import { injectStudyFlowWords } from '../../i18n/study-flow-words';
import { QuizResult } from '../quiz-result/quiz-result';
import {
  COMPETENCY_TIERS,
  type CompetencyTier,
  type RoadmapSection,
  type StudyQuizQuestion,
} from '@ah/products/studylm/domain';

@Component({
  selector: 'ah-quiz-arena',
  standalone: true,
  imports: [
    QuizResult,
    CommonModule,
    AhCodeBlock,
    AhButton,
    AhBadge,
    AhEmptyState,
    AhSegmentedControl,
    AhSelect,
  ],
  templateUrl: './quiz-arena.component.html',
  styleUrl: './quiz-arena.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizArenaComponent {
  readonly store = inject(StudyLmStore);
  protected readonly screens = inject(StudyLmScreens);
  private readonly preferences = inject(PreferencesStore, { optional: true });
  readonly copy = computed(
    () => STUDYLM_COPY[this.preferences?.language() ?? 'en'] ?? STUDYLM_COPY.en,
  );
  protected readonly flow = injectStudyFlowWords().flow;
  private readonly lessonService = inject(LessonGenerationService);
  private readonly route = inject(ActivatedRoute);
  private readonly queryParams = toSignal(this.route.queryParamMap);
  readonly tiersInfo = COMPETENCY_TIERS;

  constructor() {
    effect(() => {
      const qSec = this.queryParams()?.get('section');
      if (qSec && qSec !== this.store.quizFilter().sectionId) {
        this.store.setQuizSectionFilter(qSec);
      }
    });
  }

  readonly activeSection = computed<RoadmapSection | null>(() => {
    const filterSecId = this.store.quizFilter().sectionId;
    if (filterSecId && filterSecId !== 'all') {
      return this.store.allSections().find((s) => s.id === filterSecId) ?? null;
    }
    const current = this.store.currentQuizQuestion();
    if (current?.sectionId) {
      return (
        this.store.allSections().find((s) => s.id === current.sectionId) ?? null
      );
    }
    return null;
  });

  goToLesson(section: RoadmapSection): void {
    const subject = this.store.activeSubject();
    if (!subject) return;
    const lessonId = this.lessonService.idFor(subject, section);
    if (!this.lessonService.saved().has(lessonId)) {
      this.lessonService.start(subject, section);
    }
    void this.screens.goToLesson(lessonId);
  }

  goToFlashcards(section: RoadmapSection): void {
    this.store.setCardSectionFilter(section.id);
    void this.screens.goToSectionFlashcards(section.id);
  }

  goToRoadmap(section: RoadmapSection): void {
    this.store.setSelectedSection(section.id);
    void this.screens.goToSectionRoadmap(section.id);
  }

  readonly tierOptions = computed<
    { label: string; value: CompetencyTier | 'all' }[]
  >(() => {
    const q = this.copy().quiz;
    return [
      { label: q.allTiers, value: 'all' },
      { label: q.beginner, value: 'beginner' },
      { label: q.intermediate, value: 'intermediate' },
      { label: q.expert, value: 'expert' },
    ];
  });

  readonly sectionOptions = computed<AhSelectOption[]>(() => {
    const q = this.copy().quiz;
    return [
      {
        value: 'all',
        label: `${q.allSections} (${this.store.activeQuizQuestions().length} ${q.questionsUnit})`,
      },
      ...this.store.allSections().map((sec) => ({
        value: sec.id,
        label: `${sec.code} - ${sec.title}`,
        hint: `${sec.difficultyTier.toUpperCase()}${sec.officialDocs[0] ? ' · ' + sec.officialDocs[0].title : ''}`,
      })),
    ];
  });

  onSectionSelect(sectionId: string | null): void {
    this.store.setQuizSectionFilter(sectionId || 'all');
  }

  getQuestionDocLink(
    q: StudyQuizQuestion | null,
  ): { title: string; url: string } | null {
    if (!q) return null;

    const citation = q.sourceCitation?.trim() || '';
    if (citation.startsWith('http://') || citation.startsWith('https://')) {
      const doc = this.store
        .allSections()
        .flatMap((s) => s.officialDocs)
        .find((d) => d.url === citation);
      return { title: doc?.title ?? citation, url: citation };
    }

    if (q.sectionId) {
      const section = this.store
        .allSections()
        .find((s) => s.id === q.sectionId);
      if (section?.officialDocs && section.officialDocs.length > 0) {
        return {
          title: citation || section.officialDocs[0].title,
          url: section.officialDocs[0].url,
        };
      }
    }

    const activeSubject = this.store.activeSubject();
    if (activeSubject?.sources) {
      const matchingSource = activeSubject.sources.find(
        (s) =>
          s.type === 'link' &&
          (s.title === citation || s.content.startsWith('http')),
      );
      if (matchingSource && matchingSource.content.startsWith('http')) {
        return {
          title: citation || matchingSource.title,
          url: matchingSource.content,
        };
      }
    }

    const portal = activeSubject?.roadmap?.officialDocPortal;
    if (portal) {
      return {
        title: citation || 'Official Documentation Reference',
        url: portal,
      };
    }

    return null;
  }

  selectOption(index: number): void {
    const question = this.store.currentQuizQuestion();
    if (!question || question.isAnswered) return;
    this.store.selectQuizAnswer(question.id, index);
  }

  setTier(tier: CompetencyTier | 'all'): void {
    this.store.setActiveTier(tier);
  }

  onSectionChange(event: Event): void {
    const sel = event.target as HTMLSelectElement;
    this.store.setQuizSectionFilter(sel.value);
  }

  getOptionLetter(index: number): string {
    return String.fromCharCode(65 + index);
  }

  openAddQuestionModal(): void {
    this.store.setShowAddQuizModal(true);
  }

  openImportModal(): void {
    this.store.setShowJsonImportModal(true);
  }

  onResetQuiz(): void {
    this.store.resetQuiz(this.store.filteredQuiz().map((q) => q.id));
  }

  onSubmitQuiz(): void {
    this.store.submitQuizSession();
  }

  onPrevQuestion(): void {
    this.store.prevQuizQuestion(this.store.filteredQuiz().length);
  }

  onNextQuestion(): void {
    this.store.nextQuizQuestion(this.store.filteredQuiz().length);
  }

  requestHint(q: StudyQuizQuestion): void {
    const subj = this.store.activeSubject()?.title || 'Software Engineering';
    this.store.requestHint({
      subject: subj,
      conceptTitle: q.sectionCode ? `Section ${q.sectionCode}` : 'Quiz Concept',
      difficultyTier: q.tier,
      sectionCode: q.sectionCode,
      // Not the explanation: a hint must not give the answer away.
      promptOrQuestion: q.question,
      codeSnippet: q.codeSnippet,
    });
  }

  requestDeepDive(q: StudyQuizQuestion): void {
    const subj = this.store.activeSubject()?.title || 'Software Engineering';
    this.store.requestDeepDive({
      subject: subj,
      conceptTitle: q.sectionCode
        ? `Section ${q.sectionCode} Invariants`
        : 'Architecture & Invariants',
      difficultyTier: q.tier,
      sectionCode: q.sectionCode,
      promptOrQuestion: q.question,
      answerOrExplanation: q.explanation,
      codeSnippet: q.codeSnippet,
    });
  }
}
