import '@angular/compiler';
import { Injector, signal } from '@angular/core';
import type { RoadmapSection, StudySubject } from '@ah/products/studylm/domain';
import {
  type GenerateRequest,
  type GenerateResponse,
  loadBuiltInLessons,
  SPEC_VERSION,
} from '@ah/products/studylm/lessons';
import { StudyLmStore } from '../store/studylm.store';
import { LessonGenerationService } from './lesson-generation.service';
import { PAGES_WAITS_MS } from './pages-wait';
import { StudyLmApiService } from './studylm-api.service';
import { StudyLmStorageService } from './studylm-storage.service';

const section: RoadmapSection = {
  id: 's1',
  code: '1.1',
  title: 'Binary search',
  summary: 'Halving a sorted array.',
  subtopics: [],
  difficultyTier: 'beginner',
  officialDocs: [{ title: 'Docs', url: 'https://example.com/docs/search' }],
  flashcardsStatus: 'idle',
  quizStatus: 'idle',
  approved: true,
};
const subject = {
  id: 'a',
  title: 'Algorithms',
  roadmap: { branches: [{ id: 'b', sections: [section] }] },
} as unknown as StudySubject;

const reply = (patch: Partial<GenerateResponse>): GenerateResponse => ({
  success: true,
  code: 'OK',
  provider: 'test model',
  specVersion: SPEC_VERSION,
  data: null,
  message: null,
  ...patch,
});
const pagesBusy = reply({
  success: false,
  code: 'PAGES_BUSY',
  message: 'The pages can’t be read.',
});

/** A workflow whose first `refusals` plans find the pages out of reach. */
async function setup(refusals: number) {
  const golden = (await loadBuiltInLessons()).find(
    ({ id }) => id === 'binary-search',
  );
  if (!golden) throw new Error('The built-in lesson is gone.');
  const blocks = golden.sections.flatMap((s) => s.blocks);
  const plans: GenerateRequest[] = [];
  const answer = async (request: GenerateRequest) => {
    if (request.task === 'lesson-outline') {
      plans.push(request);
      if (request.waitForPages && plans.length <= refusals) return pagesBusy;
      return reply({
        data: {
          title: golden.title,
          minutes: golden.minutes,
          objectives: golden.objectives,
          sections: golden.sections.map((s) => ({
            id: s.id,
            title: s.title,
            intent: s.intent,
            blocks: s.blocks.map(({ id, kind }) => ({ id, kind, brief: id })),
          })),
          cards: golden.cards,
        },
      });
    }
    const input = request.input as { blockId?: string; block?: { id: string } };
    const id = input.blockId ?? input.block?.id;
    return reply({ data: blocks.find((block) => block.id === id) });
  };
  const service = Injector.create({
    providers: [
      { provide: StudyLmApiService, useValue: { generateLessonPart: answer } },
      {
        provide: StudyLmStorageService,
        useValue: {
          listGeneratedLessons: async () => [],
          saveGeneratedLesson: async () => undefined,
        },
      },
      {
        provide: StudyLmStore,
        useValue: {
          n8nConfig: signal({ activeEndpoint: 'x', features: ['pages'] }),
        },
      },
      LessonGenerationService,
    ],
  }).get(LessonGenerationService);
  const id = service.idFor(subject, section);
  return { service, plans, id, job: () => service.jobs()[id] };
}

describe('Writing a lesson while the official pages can’t be read', () => {
  beforeEach(() => void vi.useFakeTimers({ now: 0 }));
  afterEach(() => void vi.useRealTimers());

  it('waits, says until when, and writes from the pages once they open', async () => {
    const { service, plans, job } = await setup(1);
    const writing = service.generateLesson(subject, section);
    await vi.advanceTimersByTimeAsync(0);
    expect(job()).toMatchObject({
      status: 'planning',
      resumesAt: PAGES_WAITS_MS[0],
    });
    await vi.advanceTimersByTimeAsync(PAGES_WAITS_MS[0]);
    await writing;
    expect(plans).toHaveLength(2);
    expect(plans.every((plan) => plan.waitForPages)).toBe(true);
    expect(job()).toMatchObject({ status: 'ready' });
  });

  it('offers memory after the last wait, and writes from it only when asked', async () => {
    const { service, plans, id, job } = await setup(Infinity);
    service.start(subject, section);
    await vi.runAllTimersAsync();
    expect(plans).toHaveLength(PAGES_WAITS_MS.length + 1);
    expect(job()).toMatchObject({ status: 'failed', pagesBusy: true });

    service.again(id, { fromMemory: true });
    await vi.runAllTimersAsync();
    expect(plans.at(-1)).not.toHaveProperty('waitForPages');
    expect(job()).toMatchObject({ status: 'ready' });
  });

  it('can be cancelled while it waits', async () => {
    const { service, plans, id, job } = await setup(Infinity);
    service.start(subject, section);
    await vi.advanceTimersByTimeAsync(0);
    service.cancel(id);
    await vi.runAllTimersAsync();
    expect(plans).toHaveLength(1);
    expect(job()).toMatchObject({ status: 'cancelled', error: null });
  });

  it('leaves the waiting to a bulk run', async () => {
    const { service, plans, job } = await setup(Infinity);
    await expect(
      service.generateLesson(subject, section, { waits: false }),
    ).rejects.toMatchObject({ passes: true, pagesBusy: true });
    expect(plans).toHaveLength(1);
    // The panel offers memory for the whole run, so the lesson doesn't.
    expect(job()).toMatchObject({ status: 'failed', pagesBusy: false });
  });

  it('follows the newer request when a lesson is asked for twice', async () => {
    const { service, job } = await setup(1);
    service.start(subject, section);
    await vi.advanceTimersByTimeAsync(0);
    service.start(subject, section);
    const seen: string[] = [];
    for (let i = 0; i < 20; i++) {
      seen.push(job().status);
      await Promise.resolve();
    }
    await vi.runAllTimersAsync();
    expect(seen).not.toContain('cancelled');
    expect(job()).toMatchObject({ status: 'ready' });
  });
});
