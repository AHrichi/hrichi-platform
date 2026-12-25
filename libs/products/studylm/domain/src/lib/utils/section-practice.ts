import type { StudyFlashcard } from '../models/flashcard.model';
import type { StudyQuizQuestion } from '../models/quiz.model';
import type { RoadmapSection } from '../models/roadmap.model';
import type { StudySubject } from '../models/subject.model';
import type { SectionPractice } from '../models/synthesis.model';
import { extractAndParseJson } from './schema-validator';

type Options = StudyQuizQuestion['options'];
type Random = () => number;

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/** Wording that only holds while the answers stay where they are. */
const NAMES_A_POSITION =
  /\b(?:option|answer|choice)s?\s+\(?[A-D1-4]\b|\([A-D]\)|\b(?:all|none|both|neither) of the (?:above|below|options|answers)\b|\b(?:both|neither) [A-D] (?:and|nor) [A-D]\b|\b(?:first|second|third|fourth|last) (?:option|answer|choice)\b/i;

/**
 * Models favour one position for the right answer, and a learner soon picks
 * up on it. Left alone when the text names an answer by its place.
 */
export function shuffleAnswers<
  T extends Pick<StudyQuizQuestion, 'options' | 'correctIndex' | 'explanation'>,
>(question: T, random: Random = Math.random): T {
  const { options, correctIndex, explanation } = question;
  if ([explanation, ...options].some((part) => NAMES_A_POSITION.test(part))) {
    return question;
  }
  const order = options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...question,
    options: order.map((i) => options[i]) as Options,
    correctIndex: order.indexOf(correctIndex),
  };
}

/**
 * The cards and questions in a reply, for either workflow action. Anything
 * incomplete is dropped, never filled in. The ids are ours: a model numbers
 * every section's cards from 1, and a rating would then change them all.
 */
export function parseSectionPractice(
  raw: string,
  section: Pick<RoadmapSection, 'id' | 'code' | 'difficultyTier'>,
  { stamp, random }: { stamp: string; random?: Random },
): SectionPractice {
  const data = extractAndParseJson<Record<string, unknown>>(raw);
  const list = (value: unknown) =>
    (Array.isArray(value) ? value : []) as Record<string, unknown>[];
  const readPages = list(data['readPages']).map(String);
  const common = (item: Record<string, unknown>) => {
    const code = text(item['codeSnippet']);
    const cited = text(item['sourceCitation']);
    return {
      tier: section.difficultyTier,
      sectionId: section.id,
      sectionCode: section.code,
      codeSnippet: code || undefined,
      codeLanguage: code
        ? text(item['codeLanguage']) || 'typescript'
        : undefined,
      // A source is only named when the AI really opened that page.
      ...(readPages.includes(cited)
        ? { sourceCitation: cited, sourceRead: true }
        : { sourceCitation: '', sourceRead: false }),
    };
  };

  const flashcards = list(data['flashcards']).flatMap(
    (item, i): StudyFlashcard[] => {
      const front = text(item?.['front']);
      const back = text(item?.['back']);
      if (!front || !back) return [];
      return [
        {
          id: `fc-${section.id}-${stamp}-${i}`,
          front,
          back,
          category: text(item['category']) || 'Concept',
          masteryCount: 0,
          ...common(item),
        },
      ];
    },
  );
  const quiz = list(data['quiz']).flatMap((item, i): StudyQuizQuestion[] => {
    const question = text(item?.['question']);
    const options = list(item?.['options']).map(text);
    const correctIndex = item?.['correctIndex'];
    if (
      !question ||
      options.length !== 4 ||
      new Set(options).size !== 4 ||
      options.includes('') ||
      ![0, 1, 2, 3].includes(correctIndex as number)
    ) {
      return [];
    }
    return [
      shuffleAnswers(
        {
          id: `qz-${section.id}-${stamp}-${i}`,
          question,
          options: options as Options,
          correctIndex: correctIndex as number,
          explanation: text(item['explanation']),
          isAnswered: false,
          ...common(item),
        },
        random,
      ),
    ];
  });
  return {
    provider: text(data['provider']) || 'n8n',
    readPages,
    flashcards,
    quiz,
  };
}

const sameText = (a: string, b: string) =>
  a.toLowerCase().replace(/\W+/g, ' ').trim() ===
  b.toLowerCase().replace(/\W+/g, ' ').trim();

/** Cards the learner has put work into: rated, bookmarked, or written. */
function isKept(card: StudyFlashcard): boolean {
  return (
    card.schedule !== undefined ||
    card.masteryCount > 0 ||
    card.isBookmarked === true ||
    card.sourceCitation === 'Manual Note'
  );
}

/**
 * A section's new cards in place of its old ones, in roadmap order. Cards
 * already being learnt stay, and a new card that repeats one is left out.
 */
export function replaceSectionCards(
  cards: readonly StudyFlashcard[],
  sectionId: string,
  incoming: readonly StudyFlashcard[],
): StudyFlashcard[] {
  const kept = cards.filter((c) => c.sectionId !== sectionId || isKept(c));
  const own = kept.filter((c) => c.sectionId === sectionId);
  return [
    ...kept,
    ...incoming.filter((c) => !own.some((k) => sameText(k.front, c.front))),
  ];
}

/** Puts a subject's cards or questions in the order of its roadmap. */
export function inRoadmapOrder<T extends { sectionId?: string }>(
  items: readonly T[],
  sectionIds: readonly string[],
): T[] {
  const place = new Map(sectionIds.map((id, i) => [id, i]));
  const of = (item: T) => place.get(item.sectionId ?? '') ?? -1;
  return [...items].sort((a, b) => of(a) - of(b));
}

function withUniqueIds<T extends { id: string; sectionId?: string }>(
  items: readonly T[],
): T[] {
  const taken = new Set<string>();
  return items.map((item) => {
    let id = item.id;
    if (taken.has(id)) id = `${item.id}~${item.sectionId ?? 'x'}`;
    for (let n = 2; taken.has(id); n++) {
      id = `${item.id}~${item.sectionId ?? 'x'}~${n}`;
    }
    taken.add(id);
    return id === item.id ? item : { ...item, id };
  });
}

/**
 * Subjects saved before ids were ours can hold "fc-1" once per section. The
 * new ids depend only on what is saved, so every device picks the same ones.
 */
export function repairSubjectIds(subject: StudySubject): StudySubject {
  const clash = (items: readonly { id: string }[] = []) =>
    new Set(items.map(({ id }) => id)).size !== items.length;
  if (!clash(subject.flashcards) && !clash(subject.quizQuestions)) {
    return subject;
  }
  return {
    ...subject,
    flashcards: withUniqueIds(subject.flashcards),
    quizQuestions: withUniqueIds(subject.quizQuestions),
  };
}
