import * as v from 'valibot';
import {
  Code,
  CodeLanguageSchema,
  int,
  LIMITS,
  list,
  text,
  TierSchema,
} from './primitives';

/**
 * What the AI may send back for everything that isn't a lesson: flashcards
 * and quiz questions for a roadmap section, the roadmap itself, hints and
 * deep dives, and answers it marks. Sizes are part of the contract: a deck
 * with no limit is cut off by the free tier's token budget, and a long card
 * can't be recalled.
 */
export const STUDY_LIMITS = {
  /** Cards and questions asked for per section. */
  cards: 12,
  questions: 6,
  /** The most the schema takes, should a model write a little more. */
  cardsMax: 16,
  questionsMax: 10,
  frontChars: 220,
  backChars: 420,
  explanationChars: 600,
  snippetLines: 12,
  /** Pages of official documentation read for one request. */
  pages: 3,
} as const;

/** The roadmap's subject areas, as the app lists them. */
export const STUDY_DOMAINS = [
  'languages-runtimes',
  'frontend-web',
  'backend-distributed',
  'data-structures-algos',
  'databases-storage',
  'devops-cloud-networking',
  'architecture-patterns',
  'security-testing',
] as const;

const Snippet = v.nullable(
  v.pipe(
    Code,
    v.description(
      `A short code example, at most ${STUDY_LIMITS.snippetLines} lines, only when the idea is about code; else null.`,
    ),
  ),
);
const SnippetLanguage = v.nullable(CodeLanguageSchema);
const Citation = v.nullable(
  text(
    300,
    'The URL of the listed page this comes from, copied exactly. Null when no page was read or it comes from elsewhere.',
  ),
);
const Category = text(60, 'The subtopic it belongs to, from the input.');

export const StudyCardSchema = v.strictObject({
  front: text(
    STUDY_LIMITS.frontChars,
    'One question about one idea, answerable from memory.',
  ),
  back: text(
    STUDY_LIMITS.backChars,
    'The answer first, in a sentence; then the reason or a tiny example.',
  ),
  category: Category,
  codeSnippet: Snippet,
  codeLanguage: SnippetLanguage,
  sourceCitation: Citation,
});

export const StudyQuestionSchema = v.strictObject({
  question: text(LIMITS.questionChars, 'The question.'),
  codeSnippet: Snippet,
  codeLanguage: SnippetLanguage,
  options: list(
    text(LIMITS.optionChars, 'One answer, without a letter in front.'),
    4,
    4,
    'The answers: one right, three wrong.',
  ),
  correctIndex: int(0, 3, 'The position of the right answer.'),
  explanation: text(
    STUDY_LIMITS.explanationChars,
    'Why the right answer is right, then the mistake behind the most tempting wrong one, quoting its words rather than a letter.',
  ),
  category: Category,
  sourceCitation: Citation,
});

/** Cards and questions for one section, written in one call. */
export const SectionPracticeSchema = v.strictObject({
  flashcards: v.pipe(
    v.array(StudyCardSchema),
    v.maxLength(STUDY_LIMITS.cardsMax),
    v.description('As many cards as the input asks for; [] when it asks 0.'),
  ),
  quiz: v.pipe(
    v.array(StudyQuestionSchema),
    v.maxLength(STUDY_LIMITS.questionsMax),
    v.description(
      'As many questions as the input asks for; [] when it asks 0.',
    ),
  ),
});

const Overview = v.strictObject({
  title: text(120, 'A title for the material.'),
  executiveSummary: text(900, 'What it says, in plain words.'),
  keyTakeaways: list(
    text(240, 'One thing worth remembering.'),
    3,
    8,
    'Points.',
  ),
});

export const SourceSynthesisSchema = v.strictObject({
  overview: Overview,
  flashcards: SectionPracticeSchema.entries.flashcards,
  quiz: SectionPracticeSchema.entries.quiz,
});

/**
 * First in every reply that read pages: what each one turned out to be. Some
 * sites answer a wrong address with their home page, and Gemini still says
 * it opened the page. Only the pages marked here count as read.
 */
export const PagesCheckSchema = v.pipe(
  v.array(
    v.strictObject({
      url: text(300, 'The address, exactly as listed.'),
      heading: text(
        200,
        "The page's own title or main heading, copied word for word.",
      ),
      onTopic: v.pipe(
        v.boolean(),
        v.description(
          'True when the main text of the page explains this section. False for a home page, an error page, or a page about something else.',
        ),
      ),
    }),
  ),
  v.maxLength(STUDY_LIMITS.pages),
  v.description('Every listed page, as it turned out to be.'),
);

const DocLink = v.strictObject({
  title: text(120, "The page's title."),
  url: text(300, 'Its full https address.'),
});

export const RoadmapDraftSchema = v.strictObject({
  isValidSoftwareEngineeringTopic: v.boolean(),
  rejectionReason: v.nullable(
    text(300, 'Why the topic was refused, in plain words; null when valid.'),
  ),
  canonicalSubject: text(120, 'The usual name of the subject.'),
  domain: v.picklist(STUDY_DOMAINS),
  officialDocPortal: v.nullable(
    text(300, 'The home page of the official documentation, or null.'),
  ),
  overviewSummary: text(400, 'What the learner can do at the end.'),
  branches: v.pipe(
    v.array(
      v.strictObject({
        title: text(80, 'The chapter, without a number.'),
        description: text(240, 'What it covers.'),
        sections: list(
          v.strictObject({
            title: text(80, 'The section, without a number.'),
            summary: text(300, 'What this section covers, and where it stops.'),
            difficultyTier: TierSchema,
            subtopics: list(text(80, 'A subtopic.'), 3, 6, 'Subtopics.'),
            officialDocs: v.pipe(
              v.array(DocLink),
              v.maxLength(3),
              v.description(
                'Pages of the official documentation about exactly this section. Only addresses you are sure exist; [] rather than a guess.',
              ),
            ),
          }),
          2,
          5,
          'Sections, in the order to learn them.',
        ),
      }),
    ),
    v.maxLength(8),
    v.description('5 to 8 chapters in learning order; [] for a refused topic.'),
  ),
});

export const NODE_KINDS = [
  'start',
  'process',
  'decision',
  'end',
  'highlight',
] as const;

export const ElaborationDraftSchema = v.strictObject({
  summary: text(700, 'The explanation, or for a hint one nudge.'),
  bulletPoints: list(text(300, 'One point.'), 2, 5, 'Points.'),
  codeSnippet: v.nullable(
    v.strictObject({
      code: Code,
      language: CodeLanguageSchema,
      explanation: text(300, 'What to notice in the code.'),
    }),
  ),
  graph: v.nullable(
    v.strictObject({
      title: text(LIMITS.titleChars, 'What the diagram shows.'),
      nodes: list(
        v.strictObject({
          id: text(8, 'A short id.'),
          label: text(48, 'The step.'),
          subtext: v.nullable(text(80, 'A detail.')),
          type: v.picklist(NODE_KINDS),
        }),
        3,
        6,
        'Steps.',
      ),
      edges: list(
        v.strictObject({
          from: text(8, 'A node id.'),
          to: text(8, 'A node id.'),
          label: v.nullable(text(40, 'When or why.')),
        }),
        2,
        8,
        'Arrows.',
      ),
    }),
  ),
});

export const AnswerVerdictSchema = v.strictObject({
  correct: v.boolean(),
  isTypo: v.pipe(
    v.boolean(),
    v.description('True when it is right apart from spelling.'),
  ),
  feedback: text(400, 'One or two sentences to the learner.'),
});

export type StudyCardDraft = v.InferOutput<typeof StudyCardSchema>;
export type StudyQuestionDraft = v.InferOutput<typeof StudyQuestionSchema>;
export type SectionPracticeDraft = v.InferOutput<typeof SectionPracticeSchema>;
export type RoadmapDraft = v.InferOutput<typeof RoadmapDraftSchema>;
