import { computed, signal } from '@angular/core';
import {
  askById,
  type AskedQuestion,
  type ChapterId,
  drawQuestions,
  EXAM_QUESTIONS,
  EXAM_SECONDS_EACH,
  type ExamMode,
  type ExamResult,
  type Random,
  shuffled,
  SURVIVAL_GAIN,
  SURVIVAL_LOSS,
  SURVIVAL_SECONDS,
} from '@ah/products/code-route/domain';

/** The tests there are; going over mistakes is practice too. */
export type RunKind = ExamMode | 'mistakes';
export const RUN_KINDS: readonly RunKind[] = [
  'practice',
  'exam',
  'survival',
  'mistakes',
];

export const PRACTICE_QUESTIONS = 10;

/** More than anyone answers in the time there is. */
const SURVIVAL_QUESTIONS = 200;

/** A test being taken. The clock is given, so a test can turn it. */
export class ExamRun {
  readonly questions: readonly AskedQuestion[];
  /** What was answered to each question so far; null for no answer. */
  readonly answers = signal<readonly (number | null)[]>([]);
  /** The answer just given, while its reason is being read. */
  readonly given = signal<number | null>(null);
  readonly seconds = signal(0);
  readonly done = signal(false);

  readonly index = computed(() =>
    Math.min(
      this.questions.length - 1,
      this.answers().length - (this.given() === null ? 0 : 1),
    ),
  );
  readonly question = computed(() => this.questions[this.index()]);
  readonly right = computed(
    () =>
      this.answers().filter((a, i) => a === this.questions[i].answer).length,
  );
  /** Against the clock only the ones answered count. */
  readonly total = computed(() =>
    this.kind === 'survival' ? this.answers().length : this.questions.length,
  );

  constructor(
    readonly kind: RunKind,
    random: Random,
    private readonly on: {
      answered: (question: AskedQuestion, right: boolean) => void;
      done: (result: ExamResult) => void;
    },
    readonly chapter: ChapterId | null = null,
    mistakes: readonly string[] = [],
  ) {
    this.questions =
      kind === 'mistakes'
        ? shuffled(random, mistakes)
            .slice(0, EXAM_QUESTIONS)
            .flatMap((id) => askById(id, random) ?? [])
        : drawQuestions(
            random,
            kind === 'exam'
              ? EXAM_QUESTIONS
              : kind === 'survival'
                ? SURVIVAL_QUESTIONS
                : PRACTICE_QUESTIONS,
            chapter ?? undefined,
          );
    if (kind === 'exam') this.seconds.set(EXAM_SECONDS_EACH);
    if (kind === 'survival') this.seconds.set(SURVIVAL_SECONDS);
  }

  /** Practice stops to say why; the exam and the clock go on. */
  readonly explains = computed(
    () => this.kind === 'practice' || this.kind === 'mistakes',
  );
  readonly timed = computed(() => !this.explains());

  answer(option: number | null): void {
    if (this.done() || this.given() !== null) return;
    const question = this.question();
    const right = option === question.answer;
    this.answers.update((all) => [...all, option]);
    this.on.answered(question, right);
    if (this.kind === 'survival') {
      this.seconds.update((s) =>
        Math.max(0, s + (right ? SURVIVAL_GAIN : -SURVIVAL_LOSS)),
      );
    }
    if (this.explains() && option !== null) this.given.set(option);
    else this.go();
  }

  /** On from the reason to the next question. */
  next(): void {
    if (this.given() === null) return;
    this.given.set(null);
    this.go();
  }

  tick(seconds: number): void {
    if (!this.timed() || this.done()) return;
    this.seconds.update((left) => Math.max(0, left - seconds));
    if (this.seconds() > 0) return;
    if (this.kind === 'survival') this.finish();
    else this.answer(null);
  }

  private go(): void {
    const over = this.answers().length >= this.questions.length;
    if (over || (this.kind === 'survival' && this.seconds() <= 0)) {
      this.finish();
    } else if (this.kind === 'exam') this.seconds.set(EXAM_SECONDS_EACH);
  }

  private finish(): void {
    this.done.set(true);
    if (this.total() === 0) return;
    this.on.done({
      mode: this.kind === 'mistakes' ? 'practice' : this.kind,
      chapter: this.chapter,
      right: this.right(),
      total: this.total(),
      at: Date.now(),
    });
  }
}
