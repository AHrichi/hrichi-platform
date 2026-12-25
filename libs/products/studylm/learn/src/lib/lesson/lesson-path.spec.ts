import {
  type Block,
  type Lesson,
  loadBuiltInLessons,
} from '@ah/products/studylm/lessons';
import {
  buildPath,
  checksToRevisit,
  FINISH,
  indexOfPlace,
  isCheck,
  lessonStops,
  MAX_TEXT_WORDS,
  openingPlace,
  RECALL,
  splitProse,
  START,
} from './lesson-path';

const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');
const prose = (id: string, markdown: string) =>
  ({ id, kind: 'prose', markdown }) as Block;
const quiz = (id: string) =>
  ({
    id,
    kind: 'quiz',
    question: `${id}?`,
    code: null,
    options: ['a', 'b'],
    correct: [0],
    explanation: 'Because.',
  }) as Block;
const visual = (id: string, pauseFor: string | null = null) =>
  ({
    id,
    kind: 'stack-queue',
    title: id,
    steps: [
      { id: 's1', title: 's', narration: 'n', focus: [], ops: [], pauseFor },
    ],
  }) as unknown as Block;

function lessonOf(...sections: Block[][]): Lesson {
  return {
    specVersion: 1,
    id: 'l',
    sectionId: 's',
    title: 'L',
    tier: 'beginner',
    minutes: 10,
    objectives: ['Do it'],
    sections: sections.map((blocks, i) => ({
      id: `sec-${i + 1}`,
      title: `Section ${i + 1}`,
      intent: 'explain',
      blocks,
    })),
    cards: [{ type: 'fact', front: 'f', back: 'b' }],
  };
}
const ids = (lesson: Lesson) =>
  lessonStops(lesson).map((stop) => stop.blocks.map((b) => b.id).join('+'));

describe('cutting a lesson into screens', () => {
  it('asks each question on its own screen, away from the answer', () => {
    expect(
      ids(lessonOf([prose('p', words(60)), quiz('q1'), quiz('q2')])),
    ).toEqual(['p', 'q1', 'q2']);
  });

  it('keeps short text with the visual it introduces, and long text apart', () => {
    expect(ids(lessonOf([prose('p', words(20)), visual('v')]))).toEqual([
      'p+v',
    ]);
    expect(ids(lessonOf([prose('p', words(80)), visual('v')]))).toEqual([
      'p',
      'v',
    ]);
  });

  it('keeps a check beside the visual that waits for it', () => {
    const stops = lessonStops(
      lessonOf([visual('v', 'q1'), quiz('q2'), quiz('q1')]),
    );
    expect(stops.map((s) => [s.id, s.checks])).toEqual([
      ['v', ['q1']],
      ['q2', ['q2']],
    ]);
  });

  it('splits long prose between paragraphs, with an id per screen', () => {
    const text = [words(50), words(50), words(50)].join('\n\n');
    expect(lessonStops(lessonOf([prose('p', text)])).map((s) => s.id)).toEqual([
      'p',
      'p--2',
      'p--3',
    ]);
  });

  it('never parts a list from the line that opens it', () => {
    const [first, second] = splitProse(
      [words(80), 'Three things matter:', `- ${words(30)}`].join('\n\n'),
    );
    expect(first.endsWith('matter:')).toBe(false);
    expect(second).toContain('matter:\n\n- word');
  });

  it('shows every block of every built-in lesson once, in short screens', async () => {
    for (const lesson of await loadBuiltInLessons()) {
      const stops = lessonStops(lesson);
      const shown = new Set(stops.flatMap((s) => s.blocks.map((b) => b.id)));
      const all = lesson.sections.flatMap((s) => s.blocks.map((b) => b.id));
      expect([...shown].sort()).toEqual([...all].sort());
      expect(new Set(stops.map((s) => s.id)).size).toBe(stops.length);
      for (const stop of stops) {
        const text = stop.blocks
          .flatMap((b) => (b.kind === 'prose' ? b.markdown : []))
          .join(' ');
        expect(text.split(/\s+/).length).toBeLessThanOrEqual(MAX_TEXT_WORDS);
        expect(stop.checks).toEqual(
          stop.blocks.filter(isCheck).map((b) => b.id),
        );
      }
    }
  });
});

describe('the way through a lesson', () => {
  const lesson = lessonOf([prose('p', words(60)), quiz('q1')], [quiz('q2')]);

  it('brings missed questions back before the cards and the finish', () => {
    expect(buildPath(lesson, ['q1'], false).map((s) => s.id)).toEqual([
      START,
      'p',
      'q1',
      'q2',
      '@again/q1',
      RECALL,
      FINISH,
    ]);
  });

  it('ends at the last ready part while the lesson is being written', () => {
    expect(buildPath(lesson, [], true).at(-1)?.id).toBe('q2');
  });

  it('leaves out the cards when a lesson has none', () => {
    const path = buildPath({ ...lesson, cards: [] }, [], false);
    expect(path.map((s) => s.kind)).not.toContain('recall');
  });

  it('brings back what was missed or skipped, until it is put right', () => {
    const wrong = { answer: [1], correct: false };
    expect(checksToRevisit(lesson, {})).toEqual(['q1', 'q2']);
    // Saved before `missed` was kept.
    expect(
      checksToRevisit(lesson, { q1: wrong, q2: { ...wrong, correct: true } }),
    ).toEqual(['q1']);
    // Right at the second try still comes back once.
    expect(
      checksToRevisit(lesson, {
        q1: { answer: [0], correct: true, missed: true },
        q2: { answer: [0], correct: true, missed: false },
      }),
    ).toEqual(['q1']);
  });

  it('opens where the learner left off', () => {
    const done = { answer: [0], correct: true };
    expect(openingPlace(lesson, null)).toBe(START);
    expect(
      openingPlace(lesson, { place: 'q1', checks: {}, completedAt: null }),
    ).toBe('q1');
    // Older progress has answers but no place.
    expect(
      openingPlace(lesson, { checks: { q1: done }, completedAt: null }),
    ).toBe('q2');
    expect(
      openingPlace(lesson, {
        place: FINISH,
        checks: { q1: done },
        completedAt: '2026-12-24T10:00:00.000Z',
      }),
    ).toBe(START);
  });

  it('finds a place whose screen has since joined another', () => {
    const before = lessonOf([visual('v')]);
    const after = lessonOf([prose('p', words(10)), visual('v')]);
    const place = lessonStops(before)[0].id;
    expect(indexOfPlace(buildPath(after, [], true), place)).toBe(1);
    expect(indexOfPlace(buildPath(after, [], true), 'gone')).toBe(-1);
  });
});
