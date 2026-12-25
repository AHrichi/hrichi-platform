import type { CompetencyTier } from './tier.model';

export interface StudyQuizQuestion {
  id: string;
  tier: CompetencyTier;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  sourceCitation: string;
  /** The AI opened the cited page while writing this. */
  sourceRead?: boolean;
  sectionId?: string;
  sectionCode?: string;
  codeSnippet?: string;
  codeLanguage?: string;
  userSelectedIndex?: number;
  isAnswered?: boolean;
  isCorrect?: boolean;
}

export interface CreateQuizQuestionInput {
  tier: CompetencyTier;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  sourceCitation: string;
  sectionId?: string;
  sectionCode?: string;
  codeSnippet?: string;
  codeLanguage?: string;
}

export interface QuizSessionSummary {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  scorePercentage: number;
  tierBreakdown: Record<CompetencyTier, { total: number; correct: number }>;
}
