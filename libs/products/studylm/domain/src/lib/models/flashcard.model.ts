import type { CompetencyTier } from './tier.model';

export type MasteryRating = 'again' | 'hard' | 'good' | 'easy';

/** What FSRS knows about a card, and when it comes back. */
export interface CardSchedule {
  dueAt: string;
  /** Days until the chance of recalling it drops to 90%. */
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  lastReviewAt: string;
  firstReviewAt: string;
}

export interface StudyFlashcard {
  id: string;
  tier: CompetencyTier;
  front: string;
  back: string;
  sourceCitation: string;
  /** The AI opened the cited page while writing this. */
  sourceRead?: boolean;
  category: string;
  sectionId?: string;
  sectionCode?: string;
  codeSnippet?: string;
  codeLanguage?: string;
  masteryCount: number;
  lastRating?: MasteryRating;
  lastStudiedAt?: string;
  /** Absent until the card is first rated. */
  schedule?: CardSchedule;
  isBookmarked?: boolean;
}

export interface CreateFlashcardInput {
  tier: CompetencyTier;
  front: string;
  back: string;
  category: string;
  sourceCitation: string;
  sectionId?: string;
  sectionCode?: string;
  codeSnippet?: string;
  codeLanguage?: string;
}

export interface FlashcardFilter {
  tier: CompetencyTier | 'all';
  sectionId?: string | 'all';
  searchQuery: string;
  onlyBookmarked: boolean;
}
