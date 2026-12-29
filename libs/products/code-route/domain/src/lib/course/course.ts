import { CHAPTER_01 } from './content/chapter-01';
import { CHAPTER_02 } from './content/chapter-02';
import { CHAPTER_03 } from './content/chapter-03';
import { CHAPTER_04 } from './content/chapter-04';
import { CHAPTER_05 } from './content/chapter-05';
import { CHAPTER_06 } from './content/chapter-06';
import { CHAPTER_07 } from './content/chapter-07';
import { CHAPTER_08 } from './content/chapter-08';
import { CHAPTER_09 } from './content/chapter-09';
import { CHAPTER_10 } from './content/chapter-10';
import { CHAPTER_11 } from './content/chapter-11';
import type { Chapter, ChapterId, Question, Rule } from './course.model';
import { QUESTIONS_01 } from './questions/ch01';
import { QUESTIONS_02 } from './questions/ch02';
import { QUESTIONS_03 } from './questions/ch03';
import { QUESTIONS_04 } from './questions/ch04';
import { QUESTIONS_05 } from './questions/ch05';
import { QUESTIONS_06 } from './questions/ch06';
import { QUESTIONS_07 } from './questions/ch07';
import { QUESTIONS_08 } from './questions/ch08';
import { QUESTIONS_09 } from './questions/ch09';
import { QUESTIONS_10 } from './questions/ch10';
import { GENERAL_QUESTIONS } from './questions/general';

export const CHAPTERS: readonly Chapter[] = [
  CHAPTER_01,
  CHAPTER_02,
  CHAPTER_03,
  CHAPTER_04,
  CHAPTER_05,
  CHAPTER_06,
  CHAPTER_07,
  CHAPTER_08,
  CHAPTER_09,
  CHAPTER_10,
  CHAPTER_11,
];

export const QUESTIONS: readonly Question[] = [
  ...GENERAL_QUESTIONS,
  ...QUESTIONS_01,
  ...QUESTIONS_02,
  ...QUESTIONS_03,
  ...QUESTIONS_04,
  ...QUESTIONS_05,
  ...QUESTIONS_06,
  ...QUESTIONS_07,
  ...QUESTIONS_08,
  ...QUESTIONS_09,
  ...QUESTIONS_10,
];

export const chapterOf = (id: string): Chapter | undefined =>
  CHAPTERS.find((chapter) => chapter.id === id);

export const rulesOf = (chapter: Chapter): readonly Rule[] =>
  chapter.sections.flatMap((section) =>
    section.kind === 'rules' ? section.rules : [],
  );

export const questionsOf = (id: ChapterId): readonly Question[] =>
  QUESTIONS.filter((question) => question.chapter === id);
