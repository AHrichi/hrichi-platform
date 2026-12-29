/** The filmed mock exams, their corrections and three lessons, on YouTube. */
export interface MockExam {
  readonly id: string;
  readonly title: string;
  readonly video: string;
  /** The film that goes through the answers, when there is one. */
  readonly correction?: string;
}

export interface VideoLesson {
  readonly id: string;
  readonly title: string;
  readonly video: string;
}

/** Each filmed exam asks 30 questions with three choices. */
export const SHEET_QUESTIONS = 30;
export const SHEET_CHOICES = ['أ', 'ب', 'ج'] as const;
export type SheetChoice = (typeof SHEET_CHOICES)[number];

export const MOCK_EXAMS: readonly MockExam[] = [
  {
    id: 'exam-1',
    title: 'امتحان 1',
    video: 'cvM-JtCe5BU',
    correction: 'B-z_1L6bsS4',
  },
  {
    id: 'exam-2',
    title: 'امتحان 2',
    video: 'uDsHKcdUmaU',
    correction: '1oabxh2Qu70',
  },
  {
    id: 'exam-3',
    title: 'امتحان 3',
    video: 'D9DxISgP--s',
    correction: '6xXsoyChSww',
  },
  {
    id: 'exam-4',
    title: 'امتحان 4',
    video: 'R0UckTdGY6A',
    correction: 'admImEX77jc',
  },
  {
    id: 'exam-5',
    title: 'امتحان 5',
    video: 'nJA6boVJ0r4',
    correction: 'IhscupEV6uY',
  },
  {
    id: 'exam-6',
    title: 'امتحان 6',
    video: 'TXU9jaQKvXk',
    correction: 'Rw2hJE969pY',
  },
  {
    id: 'exam-7',
    title: 'امتحان 7',
    video: 'Bix-aNKpRxU',
    correction: 'oIa7OSbh764',
  },
  {
    id: 'exam-8',
    title: 'امتحان 8',
    video: 'URL7TyOz8y4',
    correction: '10mHgYB5CSI',
  },
  {
    id: 'exam-9',
    title: 'امتحان 9',
    video: '3RoCYkreswY',
    correction: '2FzLVk-gXKc',
  },
  {
    id: 'exam-10',
    title: 'امتحان 10',
    video: 'p7E1DgUyN7M',
    correction: 'sp5vXWxIMWQ',
  },
  {
    id: 'exam-11',
    title: 'امتحان 11',
    video: 'qH-_BxYZFQg',
    correction: 'W8ZLg2wl3Cw',
  },
  {
    id: 'exam-12',
    title: 'امتحان 12',
    video: '056JSEKL8MM',
    correction: 'tXNlf67YXeI',
  },
  {
    id: 'exam-13',
    title: 'امتحان 13',
    video: 'DzpIFgBFkvI',
    correction: 'xKBY4f7RR6E',
  },
  {
    id: 'exam-14',
    title: 'امتحان 14',
    video: 'oD1Ym9mATkE',
    correction: 's3jIP1-lSKc',
  },
  {
    id: 'exam-15',
    title: 'امتحان 15',
    video: 'nf198fmz5So',
    correction: 'QqynO9H23N8',
  },
  { id: 'exam-16', title: 'امتحان 16', video: 'l642p6VcJGA' },
  { id: 'exam-17', title: 'امتحان 17', video: '9O61BEGB5NY' },
  {
    id: 'exam-18',
    title: 'سلسلة 1 (قانون المرور تونس)',
    video: 'i8rwvK2-lu4',
    correction: '8pNzLUepc1o',
  },
  {
    id: 'exam-19',
    title: 'سلسلة 2 (قانون المرور تونس)',
    video: 'k1WK2P61uNQ',
    correction: 'habqIO7zWmw',
  },
  {
    id: 'exam-20',
    title: 'سلسلة 3 (قانون المرور تونس)',
    video: '2ErFi0u-Rmc',
    correction: 'xoZ5e0RY71Y',
  },
  {
    id: 'exam-21',
    title: 'سلسلة 4 (قانون المرور تونس)',
    video: 'nIuWCRDTO1o',
    correction: 'j5l8WnV1MvI',
  },
  {
    id: 'exam-22',
    title: 'سلسلة 5 (قانون المرور تونس)',
    video: 'hGYDcQcIhC8',
    correction: 'oe17YiNhL2k',
  },
];

export const VIDEO_LESSONS: readonly VideoLesson[] = [
  { id: 'lesson-1', title: 'درس أساسي في قانون الطريق', video: 'hTYXgul6Gps' },
  { id: 'lesson-2', title: 'درس قواعد الأولوية', video: 'OTWzOKPtt88' },
  { id: 'lesson-3', title: 'درس شامل في قانون الطريق', video: 'zKHyvgpotyI' },
];
