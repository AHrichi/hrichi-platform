import type { CompetencyTier } from './tier.model';
import type { StudyFlashcard } from './flashcard.model';
import type { StudyQuizQuestion } from './quiz.model';
import type { SourceType } from './source.model';
import type {
  CurriculumRoadmap,
  SoftwareEngineeringDomain,
} from './roadmap.model';

export interface StudyOverview {
  title: string;
  executiveSummary: string;
  keyTakeaways: string[];
}

export type StudySynthesizerAction =
  | 'ping'
  | 'generate_roadmap'
  | 'generate_section_flashcards'
  | 'generate_section_quiz'
  | 'generate_section_practice'
  | 'synthesize_sources';

export interface GenerateRoadmapRequest {
  action: 'generate_roadmap';
  subject: string;
  domain: SoftwareEngineeringDomain;
  focusNotes?: string;
}

export interface GenerateRoadmapResponse {
  success: boolean;
  code?: 'OK' | 'NON_SE_TOPIC' | 'AI_FAILOVER_EXHAUSTED' | 'INVALID_RESPONSE';
  provider: string;
  message?: string;
  roadmap?: CurriculumRoadmap;
}

export interface GenerateSectionFlashcardsRequest {
  action: 'generate_section_flashcards';
  subject: string;
  domain: SoftwareEngineeringDomain;
  branchTitle: string;
  section: {
    id: string;
    code: string;
    title: string;
    summary: string;
    difficultyTier: CompetencyTier;
    subtopics: readonly string[];
    officialDocs: readonly { title: string; url: string }[];
  };
}

export interface GenerateSectionFlashcardsResponse {
  success: boolean;
  provider: string;
  sectionId: string;
  docsGrounded: string[];
  flashcards: StudyFlashcard[];
  message?: string;
}

export interface GenerateSectionQuizRequest {
  action: 'generate_section_quiz';
  subject: string;
  domain: SoftwareEngineeringDomain;
  branchTitle: string;
  section: {
    id: string;
    code: string;
    title: string;
    summary: string;
    difficultyTier: CompetencyTier;
    subtopics: readonly string[];
    officialDocs: readonly { title: string; url: string }[];
  };
}

export interface GenerateSectionQuizResponse {
  success: boolean;
  provider: string;
  sectionId: string;
  docsGrounded: string[];
  quiz: StudyQuizQuestion[];
  message?: string;
}

/** Cards and quiz questions for one section, written in one call (ADR-0062). */
export interface GenerateSectionPracticeRequest {
  action: 'generate_section_practice';
  subject: string;
  domain: SoftwareEngineeringDomain;
  branchTitle: string;
  section: GenerateSectionQuizRequest['section'];
  /** 0 for none; left out for the usual number. */
  cards?: 0;
  questions?: 0;
  /** Two requests at once use different models first. */
  lane: 0 | 1;
  /** Answer PAGES_BUSY instead of writing without the official pages. */
  waitForPages?: true;
}

export interface SectionPractice {
  provider: string;
  /** The official pages the AI really opened; empty when it wrote from memory. */
  readPages: string[];
  flashcards: StudyFlashcard[];
  quiz: StudyQuizQuestion[];
}

// Backward compatibility for legacy sources synthesis
export interface SynthesisRequest {
  subject: string;
  sources: Array<{
    title: string;
    type: SourceType;
    content: string;
    url?: string;
  }>;
  targetTiers?: CompetencyTier[];
}

export interface SynthesisResponse {
  success: boolean;
  provider: string;
  timestamp: string;
  subject: string;
  overview: StudyOverview;
  flashcards: StudyFlashcard[];
  quiz: StudyQuizQuestion[];
}

/** `unavailable`: this deployment has no AI endpoint; AI features are off. */
export type N8nConnectionMode =
  'local' | 'tunnel' | 'custom' | 'fallback' | 'unavailable';

export interface N8nConnectionConfig {
  mode: N8nConnectionMode;
  localUrl: string;
  tunnelUrl: string;
  customUrl: string;
  activeEndpoint: string;
  isConnected: boolean;
  isChecking: boolean;
  lastPingMs?: number;
  /** What the connected workflow can do; empty for one from before ADR-0062. */
  features?: string[];
  lastError?: string;
}
