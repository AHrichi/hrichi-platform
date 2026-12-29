import { pick, type Random, shuffled } from '../random';
import { type Sign, SIGNS, signsOf } from '../signs/signs';
import { QUESTIONS, questionsOf } from './course';
import type { ChapterId, Question } from './course.model';

/** A question as it is asked: its options in a fresh order. */
export interface AskedQuestion {
  readonly id: string;
  readonly chapter: ChapterId;
  readonly text: string;
  readonly options: readonly string[];
  readonly answer: number;
  readonly why: string;
  /** The sign the question is about, for the generated ones. */
  readonly sign?: Sign;
}

export type ExamMode = 'practice' | 'exam' | 'survival';

/** The mock exam's length and pace. */
export const EXAM_QUESTIONS = 20;
export const EXAM_SECONDS_EACH = 40;
export const SURVIVAL_SECONDS = 60;
export const SURVIVAL_GAIN = 5;
export const SURVIVAL_LOSS = 10;
/** The share of right answers the course aims for, not the law's mark. */
export const EXAM_AIM = 0.8;

/** "All of the above" only makes sense at the end. */
const stays = (option: string): boolean => option.includes('ما سبق');

/**
 * The old app kept the right answer second or third in 111 of its 128
 * questions; asked in a fresh order, its place says nothing.
 */
export function ask(question: Question, random: Random): AskedQuestion {
  const right = question.options[question.answer];
  const options = [
    ...shuffled(
      random,
      question.options.filter((o) => !stays(o)),
    ),
    ...question.options.filter(stays),
  ];
  const { id, chapter, text, why } = question;
  return { id, chapter, text, why, options, answer: options.indexOf(right) };
}

const SIGN_ASK = 'ماذا تعني هذه العلامة؟';

/** What a sign means, against three others of its own family. */
export function askSign(sign: Sign, random: Random): AskedQuestion {
  const others = shuffled(
    random,
    [...new Set(signsOf(sign.family).map((other) => other.name))].filter(
      (name) => name !== sign.name,
    ),
  ).slice(0, 3);
  const options = shuffled(random, [sign.name, ...others]);
  return {
    id: `sign-${sign.code}`,
    chapter: 'ch11',
    text: SIGN_ASK,
    options,
    answer: options.indexOf(sign.name),
    why: sign.text,
    sign,
  };
}

/** `count` questions of a chapter, or of the whole course. */
export function drawQuestions(
  random: Random,
  count: number,
  chapter?: ChapterId,
): readonly AskedQuestion[] {
  const written = (chapter ? questionsOf(chapter) : QUESTIONS).map((q) =>
    ask(q, random),
  );
  if (chapter && chapter !== 'ch11') {
    return shuffled(random, written).slice(0, count);
  }
  // Signs are a fifth of a mixed exam and all of their own chapter.
  const signs = chapter ? count : Math.round(count / 5);
  const asked = shuffled(random, SIGNS)
    .slice(0, signs)
    .map((sign) => askSign(sign, random));
  return shuffled(random, [
    ...shuffled(random, written).slice(0, count - asked.length),
    ...asked,
  ]);
}

/** A question met before, by its id: for the mistakes to come back. */
export function askById(id: string, random: Random): AskedQuestion | null {
  const written = QUESTIONS.find((question) => question.id === id);
  if (written) return ask(written, random);
  const sign = SIGNS.find((s) => `sign-${s.code}` === id);
  return sign ? askSign(sign, random) : null;
}

export interface ExamResult {
  readonly mode: ExamMode;
  readonly chapter: ChapterId | null;
  readonly right: number;
  readonly total: number;
  /** Milliseconds since 1970. */
  readonly at: number;
}

export const passed = (result: ExamResult): boolean =>
  result.total > 0 && result.right / result.total >= EXAM_AIM;

/** A next sign to look at: any one but the last. */
export const anotherSign = (random: Random, last?: Sign): Sign =>
  pick(random, last ? SIGNS.filter((sign) => sign !== last) : SIGNS);
