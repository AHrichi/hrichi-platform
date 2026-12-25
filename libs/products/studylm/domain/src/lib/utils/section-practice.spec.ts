import type { StudyFlashcard } from '../models/flashcard.model';
import type { StudyQuizQuestion } from '../models/quiz.model';
import type { StudySubject } from '../models/subject.model';
import {
  inRoadmapOrder,
  parseSectionPractice,
  repairSubjectIds,
  replaceSectionCards,
  shuffleAnswers,
} from './section-practice';

const section = { id: 's2', code: '1.2', difficultyTier: 'expert' as const };
const PAGE = 'https://developer.mozilla.org/docs/Closures';
const question = {
  question: 'What prints?',
  options: ['one', 'two', 'three', 'four'],
  correctIndex: 1,
  explanation: 'The loop has ended, so two is wrong only at first sight.',
  category: 'Scope',
  codeSnippet: null,
  codeLanguage: null,
  sourceCitation: null,
};
const cardOf = (id: string, extra: Partial<StudyFlashcard> = {}) =>
  ({
    id,
    sectionId: 's1',
    front: id,
    back: 'b',
    tier: 'beginner',
    category: 'c',
    sourceCitation: '',
    masteryCount: 0,
    ...extra,
  }) as StudyFlashcard;
const parse = (data: unknown) =>
  parseSectionPractice(JSON.stringify(data), section, {
    stamp: 't1',
    random: () => 0,
  });

describe('Reading a section’s cards and questions', () => {
  it('gives its own ids, the section’s tier, and only pages that were read', () => {
    const { flashcards, quiz } = parse({
      provider: 'Gemini',
      readPages: [PAGE],
      flashcards: [
        { id: 'fc-1', front: 'Q1', back: 'A1', sourceCitation: PAGE },
        { id: 'fc-1', front: 'Q2', back: 'A2', sourceCitation: 'MDN' },
      ],
      quiz: [{ ...question, id: 'qz-1' }],
    });
    expect(flashcards).toMatchObject([
      {
        id: 'fc-s2-t1-0',
        tier: 'expert',
        sourceCitation: PAGE,
        sourceRead: true,
      },
      // From memory: the learner is told.
      {
        id: 'fc-s2-t1-1',
        sectionCode: '1.2',
        sourceCitation: '',
        sourceRead: false,
      },
    ]);
    expect(quiz[0].id).toBe('qz-s2-t1-0');
  });

  it('drops what is incomplete or can’t be answered', () => {
    const { flashcards, quiz } = parse({
      flashcards: [{ front: 'Q' }, null, { front: 'Q', back: 'A' }],
      quiz: [
        { ...question, options: ['a', 'b'] },
        { ...question, options: ['same', 'same', 'c', 'd'] },
        { ...question, correctIndex: 4 },
        question,
      ],
    });
    expect(flashcards).toHaveLength(1);
    expect(quiz).toHaveLength(1);
  });

  it('moves the answers around and still marks the right one', () => {
    const [moved] = parse({ quiz: [question] }).quiz;
    expect(moved.options).not.toEqual(question.options);
    expect(moved.options[moved.correctIndex]).toBe('two');
  });

  it('leaves the answers alone when the text names one by its place', () => {
    for (const explanation of [
      'Option B is right.',
      'B is right, (A) is not.',
      'The second answer is right.',
    ]) {
      const fixed = { ...question, explanation } as unknown as Pick<
        StudyQuizQuestion,
        'options' | 'correctIndex' | 'explanation'
      >;
      expect(shuffleAnswers(fixed, () => 0)).toBe(fixed);
    }
    const all = ['a', 'b', 'c', 'All of the above'] as [
      string,
      string,
      string,
      string,
    ];
    const last = { ...question, options: all };
    expect(shuffleAnswers(last, () => 0)).toBe(last);
  });
});

describe('Writing a section’s cards again', () => {
  it('keeps the cards being learnt and leaves out repeats of them', () => {
    const cards = [
      cardOf('other', { sectionId: 's9' }),
      cardOf('untouched'),
      cardOf('rated', { masteryCount: 1, front: 'What is a closure?' }),
      cardOf('mine', { sourceCitation: 'Manual Note' }),
      cardOf('starred', { isBookmarked: true }),
    ];
    const incoming = [
      cardOf('new-1', { front: 'what is a  closure' }),
      cardOf('new-2'),
    ];
    expect(
      replaceSectionCards(cards, 's1', incoming).map(({ id }) => id),
    ).toEqual(['other', 'rated', 'mine', 'starred', 'new-2']);
  });

  it('keeps the roadmap’s order however the sections finish', () => {
    const cards = [
      cardOf('b', { sectionId: 's2' }),
      cardOf('a', { sectionId: 's1' }),
      cardOf('free', { sectionId: undefined }),
    ];
    expect(inRoadmapOrder(cards, ['s1', 's2']).map(({ id }) => id)).toEqual([
      'free',
      'a',
      'b',
    ]);
  });
});

describe('Subjects saved with clashing ids', () => {
  const subject = (flashcards: StudyFlashcard[]) =>
    ({ id: 'x', flashcards, quizQuestions: [] }) as unknown as StudySubject;

  it('makes every id unique, the same way each time', () => {
    const saved = subject([
      cardOf('fc-1'),
      cardOf('fc-1', { sectionId: 's2' }),
      cardOf('fc-1', { sectionId: 's2' }),
    ]);
    const repaired = repairSubjectIds(saved);
    expect(repaired.flashcards.map(({ id }) => id)).toEqual([
      'fc-1',
      'fc-1~s2',
      'fc-1~s2~2',
    ]);
    expect(repairSubjectIds(saved)).toEqual(repaired);
    expect(repairSubjectIds(repaired)).toBe(repaired);
  });
});
