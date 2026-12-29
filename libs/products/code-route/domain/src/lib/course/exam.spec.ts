import { seededRandom } from '../random';
import { SIGNS } from '../signs/signs';
import { QUESTIONS } from './course';
import { ask, askById, askSign, drawQuestions, passed } from './exam';

describe('questions as asked', () => {
  it('keep their right answer wherever it lands', () => {
    const random = seededRandom(1);
    for (const q of QUESTIONS) {
      const asked = ask(q, random);
      expect(asked.options[asked.answer]).toBe(q.options[q.answer]);
      expect([...asked.options].sort()).toEqual([...q.options].sort());
    }
  });

  it('put the right answer everywhere, not second or third', () => {
    const random = seededRandom(2);
    const places = [0, 0, 0, 0];
    for (let i = 0; i < 20; i++) {
      for (const q of QUESTIONS) places[ask(q, random).answer]++;
    }
    const share = places.map((n) => n / (20 * QUESTIONS.length));
    for (const s of share) {
      expect(s).toBeGreaterThan(0.2);
      expect(s).toBeLessThan(0.3);
    }
  });

  it('keep "all of the above" last', () => {
    const question = QUESTIONS.find((q) =>
      q.options.some((o) => o.includes('ما سبق')),
    );
    if (!question) throw new Error('no such question');
    for (let seed = 0; seed < 20; seed++) {
      expect(ask(question, seededRandom(seed)).options.at(-1)).toContain(
        'ما سبق',
      );
    }
  });

  it('ask about a sign among four of its family', () => {
    const random = seededRandom(3);
    for (const sign of SIGNS) {
      const asked = askSign(sign, random);
      expect(asked.options[asked.answer]).toBe(sign.name);
      expect(new Set(asked.options).size).toBe(4);
    }
  });
});

describe('a drawn exam', () => {
  it('mixes the course with some signs, without repeats', () => {
    const exam = drawQuestions(seededRandom(4), 20);
    expect(exam).toHaveLength(20);
    expect(new Set(exam.map((q) => q.id)).size).toBe(20);
    expect(exam.filter((q) => q.sign)).toHaveLength(4);
  });

  it('stays in its chapter', () => {
    const exam = drawQuestions(seededRandom(5), 10, 'ch5');
    expect(new Set(exam.map((q) => q.chapter))).toEqual(new Set(['ch5']));
    const signs = drawQuestions(seededRandom(5), 10, 'ch11');
    expect(signs.every((q) => q.sign)).toBe(true);
    expect(signs).toHaveLength(10);
  });

  it('finds a question again by its id', () => {
    const random = seededRandom(6);
    expect(askById('gq1', random)?.id).toBe('gq1');
    expect(askById('sign-ab4', random)?.sign?.code).toBe('ab4');
    expect(askById('nothing', random)).toBeNull();
  });

  it('is passed from four right answers in five', () => {
    const result = { mode: 'exam', chapter: null, total: 20, at: 0 } as const;
    expect(passed({ ...result, right: 16 })).toBe(true);
    expect(passed({ ...result, right: 15 })).toBe(false);
  });
});
