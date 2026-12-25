import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import { APP_MODE } from '@ah/platform/app-mode';
import type { RoadmapSection, StudySubject } from '@ah/products/studylm/domain';
import { StudyLmStore } from '../store/studylm.store';
import {
  BulkGenerationService,
  DEMO_BULK_LIMIT,
} from './bulk-generation.service';
import { LessonGenerationService } from './lesson-generation.service';

function section(id: string): RoadmapSection {
  return {
    id,
    code: id.toUpperCase(),
    title: `Section ${id}`,
    summary: '',
    subtopics: [],
    difficultyTier: 'beginner',
    officialDocs: [],
    flashcardsStatus: 'idle',
    quizStatus: 'idle',
    // A fresh roadmap: nobody has approved anything yet.
    approved: false,
  };
}

function subject(id = 'a', patch: Partial<StudySubject> = {}): StudySubject {
  return {
    id,
    title: `Subject ${id}`,
    sources: [],
    overview: null,
    createdAt: '2026-01-01',
    flashcards: [],
    quizQuestions: [],
    ...patch,
  };
}

function setup({
  open = subject(),
  sections = [section('s1'), section('s2')],
  mode = 'standalone',
}: {
  open?: StudySubject;
  sections?: RoadmapSection[];
  mode?: string;
} = {}) {
  const lessons = {
    saved: signal<ReadonlySet<string>>(new Set()),
    idFor: (s: StudySubject, { id }: RoadmapSection) => `${s.id}-${id}`,
    generateLesson: vi.fn(async (): Promise<unknown> => ({})),
  };
  const store = {
    activeSubject: signal<StudySubject | null>(open),
    allSections: signal(sections),
    generatePractice: vi.fn(async (): Promise<void> => undefined),
  };
  const service = Injector.create({
    providers: [
      { provide: LessonGenerationService, useValue: lessons },
      { provide: StudyLmStore, useValue: store },
      { provide: APP_MODE, useValue: mode },
      BulkGenerationService,
    ],
  }).get(BulkGenerationService);
  return { service, lessons, store };
}

const ids = (list: readonly { id: string }[]) => list.map(({ id }) => id);

describe('Writing a whole roadmap', () => {
  it('writes each section’s lesson, cards and quiz, in roadmap order', async () => {
    const { service, lessons, store } = setup();
    await expect(service.start()).resolves.toBe('finished');

    expect(ids(service.jobs().map(({ job }) => job))).toEqual([
      'lesson:s1',
      'practice:s1',
      'lesson:s2',
      'practice:s2',
    ]);
    expect(lessons.generateLesson).toHaveBeenCalledTimes(2);
    // Cards and questions come from one request, so the pages are read once.
    expect(store.generatePractice).toHaveBeenCalledTimes(2);
    expect(store.generatePractice).toHaveBeenCalledWith(
      's1',
      { cards: true, quiz: true },
      expect.objectContaining({ subjectId: 'a' }),
    );
    expect(service.percent()).toBe(100);
    expect(service.isGenerating()).toBe(false);
  });

  it('asks only for what is missing', () => {
    const { service, lessons } = setup({
      open: subject('a', {
        flashcards: [
          { sectionId: 's1', sourceCitation: '' },
          // The learner's own card doesn't count as written.
          { sectionId: 's2', sourceCitation: 'Manual Note' },
        ] as StudySubject['flashcards'],
      }),
    });
    lessons.saved.set(new Set(['a-s1', 'a-s2']));
    expect(service.planned().map(({ id, kinds }) => [id, kinds])).toEqual([
      ['practice:s1', ['quiz']],
      ['practice:s2', ['cards', 'quiz']],
    ]);
  });

  it('writes only the kinds chosen', () => {
    const { service } = setup();
    service.toggle('lesson');
    service.toggle('cards');
    expect(service.planned().map(({ kinds }) => kinds)).toEqual([
      ['quiz'],
      ['quiz'],
    ]);
    service.toggle('quiz');
    expect(service.planned()).toEqual([]);
  });

  it('stops at a few pieces in the public demo', () => {
    const { service } = setup({ mode: 'embedded-demo' });
    expect(service.planned()).toHaveLength(DEMO_BULK_LIMIT);
  });

  it('keeps going past a failure, then retries only that one', async () => {
    const { service, store } = setup({ sections: [section('s1')] });
    store.generatePractice.mockRejectedValue(new Error('No usable cards.'));
    await service.start();
    expect(ids(service.done().map(({ job }) => job))).toEqual(['lesson:s1']);
    expect(service.failed()[0]).toMatchObject({ error: 'No usable cards.' });

    store.generatePractice.mockReset().mockResolvedValue(undefined);
    await service.retryFailed();
    expect(ids(service.jobs().map(({ job }) => job))).toEqual(['practice:s1']);
    expect(service.done()).toHaveLength(1);
  });

  it('retries for the subject it was writing, not the one now open', async () => {
    const { service, store } = setup({ sections: [section('s1')] });
    store.generatePractice.mockRejectedValue(new Error('No usable cards.'));
    await service.start();
    store.activeSubject.set(subject('b'));
    await service.retryFailed();
    expect(service.runSubject()?.id).toBe('a');
    expect(store.generatePractice).toHaveBeenLastCalledWith(
      's1',
      expect.anything(),
      expect.objectContaining({ subjectId: 'a' }),
    );
  });

  it('offers memory for the rest when the official pages stay out of reach', async () => {
    vi.useFakeTimers();
    try {
      const { service, lessons, store } = setup({ sections: [section('s1')] });
      lessons.generateLesson.mockRejectedValue(
        Object.assign(new Error('Busy.'), { passes: true, pagesBusy: true }),
      );
      const running = service.start();
      await vi.runAllTimersAsync();
      await expect(running).resolves.toBe('busy');
      expect(service.pagesBusy()).toBe(true);
      // The run waits for all its jobs at once, so none waits by itself.
      expect(lessons.generateLesson).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ fromMemory: false, waits: false }),
      );

      lessons.generateLesson.mockReset().mockResolvedValue({});
      await expect(service.writeRestFromMemory()).resolves.toBe('finished');
      expect(service.pagesBusy()).toBe(false);
      expect(lessons.generateLesson).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ fromMemory: true }),
      );
      expect(store.generatePractice).toHaveBeenLastCalledWith(
        's1',
        expect.anything(),
        expect.objectContaining({ fromMemory: true, waits: false }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('doesn’t offer memory when every model is busy', async () => {
    vi.useFakeTimers();
    try {
      const { service, lessons } = setup({ sections: [section('s1')] });
      lessons.generateLesson.mockRejectedValue(
        Object.assign(new Error('Busy.'), { passes: true }),
      );
      const running = service.start();
      await vi.runAllTimersAsync();
      await expect(running).resolves.toBe('busy');
      expect(service.pagesBusy()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves a lesson alone that was written by hand meanwhile', async () => {
    const { service, lessons, store } = setup();
    lessons.generateLesson.mockImplementation(async () => {
      lessons.saved.set(new Set(['a-s1', 'a-s2']));
      return {};
    });
    await expect(service.start()).resolves.toBe('finished');
    expect(lessons.generateLesson).toHaveBeenCalledTimes(1);
    expect(store.generatePractice).toHaveBeenCalledTimes(2);
  });

  it('stops when told to', async () => {
    const { service, store, lessons } = setup();
    lessons.generateLesson.mockImplementation(async () => {
      service.cancel();
    });
    await expect(service.start()).resolves.toBe('cancelled');
    expect(store.generatePractice).not.toHaveBeenCalled();
    service.dismiss();
    expect(service.jobs()).toEqual([]);
  });
});
