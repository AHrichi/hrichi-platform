import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AhAccordionItem,
  AhAlert,
  AhBadge,
  AhButton,
  AhEmptyState,
  AhProgressBar,
} from '@ah/ui';
import { StudyLmStore } from '../../store/studylm.store';
import { StudyLmScreens } from '../../shell/studylm-screens';
import { BulkGenerationService } from '../../services/bulk-generation.service';
import { LessonGenerationService } from '../../services/lesson-generation.service';
import { BulkPanel } from '../bulk-panel/bulk-panel';
import { PagesNotice } from '../pages-notice/pages-notice';
import { TodayPanel } from '../today-panel/today-panel';
import { PreferencesStore } from '@ah/shared/state';
import { injectStudyFlowWords } from '../../i18n/study-flow-words';
import { STUDYLM_COPY } from '../../i18n/studylm-copy';
import type { RoadmapSection } from '@ah/products/studylm/domain';
import {
  SectionActionsMenuComponent,
  type SectionActionMenuItem,
} from '../section-actions-menu/section-actions-menu';
import {
  type PrimarySectionAction,
  type SectionActionKind,
  partitionSectionActions,
} from './section-actions';

@Component({
  selector: 'studylm-roadmap-explorer',
  standalone: true,
  imports: [
    BulkPanel,
    CommonModule,
    PagesNotice,
    TodayPanel,
    AhAccordionItem,
    AhAlert,
    AhBadge,
    AhButton,
    AhEmptyState,
    AhProgressBar,
    RouterLink,
    SectionActionsMenuComponent,
  ],
  templateUrl: './roadmap-explorer.component.html',
  styleUrls: ['./roadmap-explorer.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoadmapExplorerComponent {
  readonly store = inject(StudyLmStore);
  private readonly preferences = inject(PreferencesStore, { optional: true });
  readonly copy = computed(
    () => STUDYLM_COPY[this.preferences?.language() ?? 'en'] ?? STUDYLM_COPY.en,
  );
  protected readonly words = injectStudyFlowWords();
  /** While it writes, the sections it writes for must stay. */
  readonly bulk = inject(BulkGenerationService);
  private readonly screens = inject(StudyLmScreens);
  private readonly lessons = inject(LessonGenerationService);
  private readonly route = inject(ActivatedRoute);
  private readonly queryParams = toSignal(this.route.queryParamMap);

  /**
   * Set of section IDs that are currently expanded.
   */
  readonly expandedSectionIds = signal<Set<string>>(new Set<string>());

  /**
   * Currently focused/highlighted section from navigation.
   */
  readonly focusedSectionId = signal<string | null>(null);

  private lastSubjectId: string | null = null;

  constructor() {
    // When active subject changes, initialize expanded sections (first section open by default)
    effect(() => {
      const currentSubjectId = this.store.activeSubjectId();
      if (currentSubjectId !== this.lastSubjectId) {
        this.lastSubjectId = currentSubjectId;
        const branches = this.store.activeBranches();
        const firstSecId = branches[0]?.sections[0]?.id;
        this.expandedSectionIds.set(
          firstSecId ? new Set([firstSecId]) : new Set(),
        );
      }
    });

    // Auto-expand selected section when user navigates to it
    effect(() => {
      const selectedId = this.store.selectedSectionId();
      if (selectedId && !this.expandedSectionIds().has(selectedId)) {
        this.expandSection(selectedId);
      }
    });

    // Auto-focus and expand section requested via query params
    effect(() => {
      const qSection = this.queryParams()?.get('section');
      if (qSection) {
        this.store.setSelectedSection(qSection);
        this.expandSection(qSection);
        this.focusedSectionId.set(qSection);
        setTimeout(() => {
          const el = document.getElementById(`section-${qSection}`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 150);
        setTimeout(() => {
          if (this.focusedSectionId() === qSection) {
            this.focusedSectionId.set(null);
          }
        }, 3000);
      }
    });
  }

  isSectionExpanded(sectionId: string): boolean {
    if (
      this.isSectionGeneratingCards(sectionId) ||
      this.isSectionGeneratingQuiz(sectionId)
    ) {
      return true;
    }
    return this.expandedSectionIds().has(sectionId);
  }

  toggleSection(sectionId: string): void {
    const next = new Set(this.expandedSectionIds());
    if (next.has(sectionId)) {
      next.delete(sectionId);
    } else {
      next.add(sectionId);
    }
    this.expandedSectionIds.set(next);
  }

  expandSection(sectionId: string): void {
    const next = new Set(this.expandedSectionIds());
    next.add(sectionId);
    this.expandedSectionIds.set(next);
  }

  collapseSection(sectionId: string): void {
    const next = new Set(this.expandedSectionIds());
    next.delete(sectionId);
    this.expandedSectionIds.set(next);
  }

  areAllSectionsExpanded(branchSections: readonly RoadmapSection[]): boolean {
    if (branchSections.length === 0) return false;
    return branchSections.every((s) => this.isSectionExpanded(s.id));
  }

  toggleAllSectionsInBranch(branchSections: readonly RoadmapSection[]): void {
    const allExpanded = this.areAllSectionsExpanded(branchSections);
    const next = new Set(this.expandedSectionIds());
    for (const s of branchSections) {
      if (allExpanded) {
        next.delete(s.id);
      } else {
        next.add(s.id);
      }
    }
    this.expandedSectionIds.set(next);
  }

  isSectionGeneratingCards(sectionId: string): boolean {
    return this.store.generatingFlashcardSectionIds().includes(sectionId);
  }

  isSectionGeneratingQuiz(sectionId: string): boolean {
    return this.store.generatingQuizSectionIds().includes(sectionId);
  }

  /** The header's button: asks first when there is a roadmap to replace. */
  onRewriteRoadmap(): void {
    const { rewriteRoadmap } = this.words.flow();
    if (this.store.activeRoadmap() && !confirm(rewriteRoadmap)) return;
    this.onGenerateRoadmap();
  }

  onGenerateRoadmap(): void {
    void this.store.generateRoadmapForSubject();
  }

  onApproveSection(sectionId: string): void {
    this.store.approveSection(sectionId);
  }

  onApproveAll(): void {
    this.store.approveAllSections();
  }

  onGenerateFlashcards(sectionId: string): void {
    this.expandSection(sectionId);
    void this.store.generateFlashcardsForSection(sectionId);
  }

  onGenerateQuiz(sectionId: string): void {
    this.expandSection(sectionId);
    void this.store.generateQuizForSection(sectionId);
  }

  /** Whether this section's lesson is saved, being written, or failed. */
  lessonState(section: RoadmapSection): {
    status: string | null;
    saved: boolean;
    error: string | null;
    pagesBusy: boolean;
  } {
    const subject = this.store.activeSubject();
    if (!subject) {
      return { status: null, saved: false, error: null, pagesBusy: false };
    }
    const id = this.lessons.idFor(subject, section);
    const job = this.lessons.jobs()[id];
    return {
      status: job?.status ?? null,
      saved: this.lessons.saved().has(id),
      error: job?.error ?? null,
      pagesBusy: job?.pagesBusy ?? false,
    };
  }

  /** This section's cards and quiz that wait for the official pages. */
  pagesWaits(sectionId: string) {
    const { cards, quiz } = this.words.flow().pages;
    return this.store
      .pagesWaits()
      .filter((wait) => wait.sectionId === sectionId)
      .map((wait) => ({ ...wait, what: wait.cards ? cards : quiz }));
  }

  writeLessonFromMemory(section: RoadmapSection): void {
    const subject = this.store.activeSubject();
    if (!subject) return;
    const id = this.lessons.idFor(subject, section);
    this.lessons.again(id, { fromMemory: true });
    void this.screens.go('learn', id);
  }

  writeLesson(section: RoadmapSection): void {
    const subject = this.store.activeSubject();
    if (!subject) return;
    const id = this.lessons.start(subject, section);
    void this.screens.go('learn', id);
  }

  openLesson(section: RoadmapSection): void {
    const subject = this.store.activeSubject();
    if (subject)
      void this.screens.go('learn', this.lessons.idFor(subject, section));
  }

  onStudySectionCards(section: RoadmapSection): void {
    this.store.setCardSectionFilter(section.id);
    this.store.setSelectedSection(section.id);
    void this.screens.goToSectionFlashcards(section.id);
  }

  onTakeSectionQuiz(section: RoadmapSection): void {
    this.store.setQuizSectionFilter(section.id);
    this.store.setSelectedSection(section.id);
    void this.screens.goToSectionQuiz(section.id);
  }

  getSectionCardCount(sectionId: string): number {
    return this.store.flashcards().filter((c) => c.sectionId === sectionId)
      .length;
  }

  getSectionQuizCount(sectionId: string): number {
    return this.store.quizQuestions().filter((q) => q.sectionId === sectionId)
      .length;
  }

  protected readonly sectionActionMap = computed(() => {
    const roadmapCopy = this.copy().roadmap;
    const aiReady = this.store.aiReady();
    const map = new Map<
      string,
      {
        primary: readonly PrimarySectionAction[];
        overflow: readonly SectionActionMenuItem[];
      }
    >();
    for (const branch of this.store.activeBranches()) {
      for (const section of branch.sections) {
        const lesson = this.lessonState(section);
        const groups = partitionSectionActions(
          {
            section,
            lessonSaved: lesson.saved,
            lessonStatus: lesson.status,
            cardCount: this.getSectionCardCount(section.id),
            quizCount: this.getSectionQuizCount(section.id),
            generatingCards: this.isSectionGeneratingCards(section.id),
            generatingQuiz: this.isSectionGeneratingQuiz(section.id),
            aiReady,
          },
          roadmapCopy,
        );
        map.set(section.id, {
          primary: groups.primary,
          overflow: groups.overflow.map((item) => ({
            ...item,
            action: () => this.runSectionAction(section, item.kind),
          })),
        });
      }
    }
    return map;
  });

  protected runSectionAction(
    section: RoadmapSection,
    kind: SectionActionKind,
  ): void {
    switch (kind) {
      case 'open-lesson':
        this.openLesson(section);
        break;
      case 'write-lesson':
        this.writeLesson(section);
        break;
      case 'study-cards':
        this.onStudySectionCards(section);
        break;
      case 'generate-cards':
        this.onGenerateFlashcards(section.id);
        break;
      case 'take-quiz':
        this.onTakeSectionQuiz(section);
        break;
      case 'generate-quiz':
        this.onGenerateQuiz(section.id);
        break;
      case 'approve':
        this.onApproveSection(section.id);
        break;
    }
  }
}
