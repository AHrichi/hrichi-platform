import { type ExamResult, seededRandom } from '@ah/products/code-route/domain';
import { ExamRun, type RunKind } from './exam-run';

const run = (kind: RunKind, mistakes: string[] = []) => {
  const results: ExamResult[] = [];
  const marked: [string, boolean][] = [];
  const exam = new ExamRun(
    kind,
    seededRandom(4),
    {
      answered: (q, right) => marked.push([q.id, right]),
      done: (result) => results.push(result),
    },
    null,
    mistakes,
  );
  return { exam, results, marked };
};

describe('a test being taken', () => {
  it('stops at each practice answer to say why', () => {
    const { exam, results, marked } = run('practice');
    const first = exam.question();
    exam.answer(first.answer);
    expect(exam.question()).toBe(first);
    exam.answer(0);
    expect(marked).toEqual([[first.id, true]]);
    exam.next();
    expect(exam.question()).not.toBe(first);
    while (!exam.done()) {
      exam.answer((exam.question().answer + 1) % 2);
      exam.next();
    }
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ mode: 'practice', total: 10 });
  });

  it('moves the exam on when the time for a question is up', () => {
    const { exam, results } = run('exam');
    exam.tick(39);
    expect(exam.index()).toBe(0);
    exam.tick(2);
    expect(exam.index()).toBe(1);
    expect(exam.answers()).toEqual([null]);
    expect(exam.seconds()).toBe(40);
    while (!exam.done()) exam.answer(exam.question().answer);
    expect(results[0]).toMatchObject({ mode: 'exam', right: 19, total: 20 });
  });

  it('gives and takes time against the clock', () => {
    const { exam, results } = run('survival');
    exam.answer(exam.question().answer);
    expect(exam.seconds()).toBe(65);
    exam.answer(null);
    expect(exam.seconds()).toBe(55);
    exam.tick(55);
    expect(exam.done()).toBe(true);
    expect(results[0]).toMatchObject({ right: 1, total: 2 });
  });

  it('asks the missed ones again, and forgives a question that is gone', () => {
    const { exam } = run('mistakes', ['sign-ab4', 'no-longer-there']);
    expect(exam.questions.map((q) => q.id)).toEqual(['sign-ab4']);
  });
});
