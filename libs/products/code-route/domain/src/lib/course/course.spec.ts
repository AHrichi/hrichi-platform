import { SIGN_DRAWINGS } from '../signs/sign-drawings';
import { signShapes } from '../signs/sign-shapes';
import { SIGNS } from '../signs/signs';
import { CHAPTERS, QUESTIONS, rulesOf } from './course';
import { SCENARIOS } from './scenarios';
import { plain, searchCourse } from './search';
import { MOCK_EXAMS, VIDEO_LESSONS } from './videos';

const RULES = CHAPTERS.flatMap(rulesOf);

const twice = (ids: readonly string[]): string[] =>
  ids.filter((id, i) => ids.indexOf(id) !== i);

describe('the course', () => {
  it('has every chapter, rule, crossroads and sign of the old app', () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(
      Array.from({ length: 11 }, (_, i) => `ch${i + 1}`),
    );
    expect(RULES).toHaveLength(118);
    expect(SCENARIOS).toHaveLength(9);
    expect(SIGNS).toHaveLength(183);
    expect(RULES.length + SCENARIOS.length + SIGNS.length).toBe(310);
    expect(QUESTIONS).toHaveLength(128);
    expect(MOCK_EXAMS).toHaveLength(22);
    expect(MOCK_EXAMS.filter((exam) => exam.correction)).toHaveLength(20);
    expect(VIDEO_LESSONS).toHaveLength(3);
  });

  it('names nothing twice', () => {
    expect(twice(RULES.map((r) => r.id))).toEqual([]);
    expect(twice(QUESTIONS.map((q) => q.id))).toEqual([]);
    // Two signs with one name could both be the right answer.
    expect(twice(SIGNS.map((s) => `${s.family} ${s.name}`))).toEqual([]);
  });

  it('says something under every title', () => {
    const empty = RULES.filter(
      (r) => !r.text && !r.list?.length && !r.distances,
    );
    expect(empty.map((r) => r.id)).toEqual([]);
  });

  it('has a right answer among different options for every question', () => {
    for (const q of QUESTIONS) {
      expect(q.options[q.answer], q.id).toBeTruthy();
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
      expect(q.why.length, q.id).toBeGreaterThan(10);
    }
  });

  it('keeps the alcohol limit and the motorway limits right', () => {
    const text = JSON.stringify([RULES, SIGNS]);
    expect(text).toContain('0.3 غ/ل');
    expect(text).not.toContain('0.5غ/ل');
    expect(text).not.toContain('130');
  });
});

describe('the signs', () => {
  it('are all drawn, inside their square', () => {
    for (const { code } of SIGNS) {
      const shapes = signShapes(SIGN_DRAWINGS[code]);
      expect(shapes.length, code).toBeGreaterThan(0);
      for (const shape of shapes) {
        if (!shape.at) continue;
        expect(shape.at.x, code).toBeGreaterThanOrEqual(0);
        expect(shape.at.x, code).toBeLessThanOrEqual(100);
        expect(shape.at.y, code).toBeGreaterThanOrEqual(0);
        expect(shape.at.y, code).toBeLessThanOrEqual(100);
      }
    }
  });

  it('look different from each other', () => {
    const looks = SIGNS.map((s) => JSON.stringify(SIGN_DRAWINGS[s.code]));
    // A dangerous spot and a warning plate about one share a drawing.
    expect(twice(looks)).toHaveLength(0);
  });
});

describe('the search', () => {
  it('reads Arabic without its marks', () => {
    expect(plain('الأولويّة إلى اليمين')).toBe('الاولويه الي اليمين');
  });

  it('finds rules, crossroads and signs, titles first', () => {
    const hits = searchCourse('اولوية اليمين');
    expect(hits.length).toBeGreaterThan(2);
    expect(plain(hits[0].title)).toContain('يمين');
    expect(searchCourse('ab4')[0].sign?.code).toBe('ab4');
    expect(searchCourse('   ')).toEqual([]);
    expect(searchCourse('zzz')).toEqual([]);
  });
});
