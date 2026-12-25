import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import type { RoadmapSection } from '@ah/products/studylm/domain';
import { LessonGenerationService } from '../../services/lesson-generation.service';
import { StudyLmStorageService } from '../../services/studylm-storage.service';
import { StudyLmScreens } from '../../shell/studylm-screens';
import { StudyLmStore } from '../../store/studylm.store';
import { TodayPanel } from './today-panel';

const sections = ['s1', 's2'].map(
  (id) => ({ id, title: `Section ${id}` }) as RoadmapSection,
);

async function setup({
  due = 0,
  fresh = 0,
  mistakes = [] as string[],
  saved = [] as string[],
  finished = [] as string[],
  started = [] as string[],
  aiReady = true,
}) {
  const store = {
    activeSubject: signal({ id: 'a' }),
    allSections: signal(sections),
    activeFlashcards: signal([]),
    cardPlan: signal({
      count: due + fresh,
      dueCount: due,
      newCount: fresh,
      nextAt: null,
    }),
    allQuizMistakes: signal(mistakes.map((id) => ({ id }))),
    aiReady: signal(aiReady),
    startCardSession: vi.fn(),
    retryQuizMistakes: vi.fn(),
    setActiveTier: vi.fn(),
    setQuizSectionFilter: vi.fn(),
  };
  const lessons = {
    idFor: (_: unknown, { id }: RoadmapSection) => `lesson-${id}`,
    saved: signal(new Set(saved.map((id) => `lesson-${id}`))),
    jobs: signal({}),
    start: vi.fn(),
  };
  const screens = { go: vi.fn(), goToLesson: vi.fn() };
  const progress = [
    ...finished.map((id) => ({
      lessonId: `lesson-${id}`,
      completedAt: '2026-01-01',
    })),
    ...started.map((id) => ({ lessonId: `lesson-${id}`, completedAt: null })),
  ];
  const panel = Injector.create({
    providers: [
      { provide: StudyLmStore, useValue: store },
      { provide: LessonGenerationService, useValue: lessons },
      { provide: StudyLmScreens, useValue: screens },
      {
        provide: StudyLmStorageService,
        useValue: { getAllLessonProgress: async () => progress },
      },
      TodayPanel,
    ],
  }).get(TodayPanel);
  await new Promise((resolve) => setTimeout(resolve));
  return { steps: panel['steps'], store, lessons, screens };
}

describe('Today', () => {
  it('puts what is about to be forgotten before anything new', async () => {
    const { steps } = await setup({
      due: 4,
      fresh: 10,
      mistakes: ['q1'],
      saved: ['s1'],
    });
    expect(steps().map(({ id }) => id)).toEqual([
      'review',
      'mistakes',
      'lesson',
    ]);
    expect(steps()[0].title).toContain('4');
  });

  it('starts a new subject with its first lesson, then its cards', async () => {
    const { steps, lessons, screens } = await setup({ fresh: 10 });
    expect(steps().map(({ id }) => id)).toEqual(['write', 'new']);
    steps()[0].go();
    expect(lessons.start).toHaveBeenCalledWith({ id: 'a' }, sections[0]);
    expect(screens.goToLesson).toHaveBeenCalledWith('lesson-s1');
  });

  it('goes on with a started lesson, and skips finished ones', async () => {
    const { steps, screens } = await setup({
      saved: ['s1', 's2'],
      finished: ['s1'],
      started: ['s2'],
    });
    expect(steps()[0].title).toBe('Go on with: Section s2');
    steps()[0].go();
    expect(screens.goToLesson).toHaveBeenCalledWith('lesson-s2');
  });

  it('retries the mistakes themselves', async () => {
    const { steps, store, screens } = await setup({ mistakes: ['q1', 'q2'] });
    steps()[0].go();
    expect(store.retryQuizMistakes).toHaveBeenCalledWith(['q1', 'q2']);
    expect(screens.go).toHaveBeenCalledWith('quiz');
  });

  it('never offers to write a lesson the AI can’t write', async () => {
    const { steps } = await setup({ aiReady: false });
    expect(steps()).toEqual([]);
  });
});
