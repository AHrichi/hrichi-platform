// JIT for the injectables the store's dependencies declare.
import '@angular/compiler';
import {
  Injector,
  signal,
  ɵChangeDetectionScheduler,
  ɵEffectScheduler,
} from '@angular/core';
import type {
  CurriculumRoadmap,
  RoadmapSection,
  SectionPractice,
  StudyFlashcard,
  StudySubject,
} from '@ah/products/studylm/domain';
import { Subject } from 'rxjs';
import { StudyLmApiService } from '../services/studylm-api.service';
import {
  type StudyLmSavedElsewhere,
  StudyLmStorageService,
} from '../services/studylm-storage.service';
import { StudyLmSyncService } from '../services/studylm-sync.service';
import { PAGES_WAITS_MS } from '../services/pages-wait';
import { StudyLmStore } from './studylm.store';

function section(id: string, approved = false): RoadmapSection {
  return {
    id,
    code: id.toUpperCase(),
    title: `Section ${id}`,
    summary: '',
    difficultyTier: 'beginner',
    subtopics: [],
    officialDocs: [],
    approved,
    flashcardsStatus: 'idle',
    quizStatus: 'idle',
  };
}

function roadmap(...sections: RoadmapSection[]): CurriculumRoadmap {
  return {
    canonicalSubject: 'JS',
    domain: 'languages-runtimes',
    officialDocPortal: '',
    overviewSummary: '',
    branches: [{ id: 'b1', order: 1, title: 'B', description: '', sections }],
  };
}

function card(id: string, sectionId: string): StudyFlashcard {
  return {
    id,
    tier: 'beginner',
    front: `Q ${id}`,
    back: `A ${id}`,
    sourceCitation: '',
    category: 'Concept',
    sectionId,
    masteryCount: 0,
  };
}

function subject(id: string, flashcards: StudyFlashcard[] = []): StudySubject {
  return {
    id,
    title: `Subject ${id}`,
    roadmap: roadmap(section('s1')),
    sources: [],
    overview: null,
    flashcards,
    quizQuestions: [],
    createdAt: '2026-10-01T08:00:00.000Z',
  };
}

/** A store whose AI answers when the test says so. */
async function setup(
  saved: StudySubject[],
  /** The site's config arrives once this settles. */
  configured: Promise<unknown> = Promise.resolve(),
) {
  let answer: (result: SectionPractice) => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  const api = {
    getDefaultConfig: async () => {
      await configured;
      return {
        mode: 'local' as const,
        localUrl: 'http://127.0.0.1:5678/webhook/x',
        tunnelUrl: '',
        customUrl: '',
        activeEndpoint: 'http://127.0.0.1:5678/webhook/x',
        isConnected: false,
        isChecking: false,
      };
    },
    testConnection: async () => ({ ok: false, latencyMs: 1, error: 'down' }),
    generateSectionPractice: () =>
      new Promise<SectionPractice>((resolve, reject) => {
        answer = resolve;
        fail = reject;
      }),
  };
  const savedElsewhere = new Subject<StudyLmSavedElsewhere>();
  const written: StudySubject[] = [];
  const storage = {
    savedElsewhere,
    getAllSubjects: async () => [...saved],
    getSubject: async (id: string) => saved.find((s) => s.id === id) ?? null,
    getSetting: async () => null,
    saveSetting: async () => undefined,
    saveSubject: async (s: StudySubject) => void written.push(s),
  };
  const store = Injector.create({
    providers: [
      { provide: StudyLmApiService, useValue: api },
      { provide: StudyLmStorageService, useValue: storage },
      StudyLmStore,
    ],
  }).get(StudyLmStore);
  // Let the hooks load the saved subjects.
  await new Promise((resolve) => setTimeout(resolve));
  return {
    store,
    answer: (result: SectionPractice) => answer(result),
    fail: (error: Error) => fail(error),
    /** What this copy has saved. */
    written,
    /** Another copy saves a subject, or deletes it. */
    elsewhere: async (id: string, next: StudySubject | null) => {
      const at = saved.findIndex((s) => s.id === id);
      saved.splice(at < 0 ? saved.length : at, 1, ...(next ? [next] : []));
      savedElsewhere.next({ kind: 'subject', id });
      await settle();
    },
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('StudyLmStore', () => {
  it('knows when it is too early to ask the AI anything', async () => {
    let arrive: () => void = () => undefined;
    const { store } = await setup(
      [subject('a')],
      new Promise<void>((resolve) => (arrive = resolve)),
    );
    expect(store.aiStarting()).toBe(true);
    arrive();
    await settle();
    expect(store.aiStarting()).toBe(false);
  });

  it('puts a reply into the subject that asked, not the one now open', async () => {
    const { store, answer } = await setup([subject('a'), subject('b')]);
    store.setActiveSubject('a');
    const generating = store.generateFlashcardsForSection('s1');
    store.setActiveSubject('b');
    answer({
      provider: 'test',
      readPages: [],
      flashcards: [card('new', 's1')],
      quiz: [],
    });
    await generating;

    const [a, b] = store.subjects();
    expect(a.flashcards.map((c) => c.id)).toEqual(['new']);
    expect(b.flashcards).toEqual([]);
  });

  it('keeps a section’s cards when generating fails, and says why', async () => {
    const { store, fail } = await setup([subject('a', [card('old', 's1')])]);
    const generating = store.generateFlashcardsForSection('s1');
    fail(new Error('Couldn’t reach n8n.'));
    await generating;
    await settle();

    const [a] = store.subjects();
    expect(a.flashcards.map((c) => c.id)).toEqual(['old']);
    expect(a.roadmap?.branches[0].sections[0]).toMatchObject({
      flashcardsStatus: 'error',
      lastError: 'Couldn’t reach n8n.',
    });
  });
});

describe('A section whose official pages can’t be read', () => {
  const busy = () =>
    Object.assign(new Error('Busy.'), { passes: true, pagesBusy: true });
  const written = { provider: 'test', readPages: [], quiz: [] };

  it('waits, offers memory, and writes from it only when asked', async () => {
    const { store, fail, answer } = await setup([subject('a')]);
    vi.useFakeTimers({ now: 0 });
    try {
      const generating = store.generateFlashcardsForSection('s1');
      for (const ms of PAGES_WAITS_MS) {
        fail(busy());
        await vi.advanceTimersByTimeAsync(0);
        expect(store.pagesWaits()).toEqual([
          { sectionId: 's1', cards: true, quiz: false, until: Date.now() + ms },
        ]);
        // Still being written, as far as the section's button is concerned.
        expect(store.generatingFlashcardSectionIds()).toEqual(['s1']);
        await vi.advanceTimersByTimeAsync(ms);
        expect(store.pagesWaits()).toEqual([]);
      }
      fail(busy());
      await generating;
      expect(store.generatingFlashcardSectionIds()).toEqual([]);
      const [gaveUp] = store.pagesWaits();
      expect(gaveUp).toMatchObject({ sectionId: 's1', until: null });

      const again = store.writePracticeFromMemory(gaveUp);
      expect(store.pagesWaits()).toEqual([]);
      answer({ ...written, flashcards: [card('new', 's1')] });
      await again;
      expect(store.subjects()[0].flashcards.map((c) => c.id)).toEqual(['new']);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('A review session', () => {
  const start = () =>
    setup([subject('a', [card('c1', 's1'), card('c2', 's1')])]);

  it('goes card by card, and ends when each was recalled', async () => {
    const { store } = await start();
    store.startCardSession();
    expect(store.cardSession()?.total).toBe(2);
    expect(store.currentCard()?.id).toBe('c1');
    store.rateCard('c1', 'good');
    expect(store.currentCard()?.id).toBe('c2');
    store.rateCard('c2', 'good');
    expect(store.currentCard()).toBeNull();
    expect(store.cardSession()?.queue).toEqual([]);
    // Nothing is due again today, and the next date is known.
    expect(store.cardPlan().count).toBe(0);
    expect(store.cardPlan().nextAt?.getTime()).toBeGreaterThan(Date.now());
  });

  it('brings a forgotten card back before the end', async () => {
    const { store } = await start();
    store.startCardSession();
    store.rateCard('c1', 'again');
    expect(store.cardSession()).toMatchObject({
      queue: ['c2', 'c1'],
      forgotten: ['c1'],
    });
    store.rateCard('c2', 'easy');
    expect(store.currentCard()?.id).toBe('c1');
    store.rateCard('c1', 'good');
    expect(store.cardSession()?.queue).toEqual([]);
  });

  it('keeps the schedule with the card', async () => {
    const { store, written } = await start();
    store.rateCard('c1', 'good');
    const saved = written[written.length - 1].flashcards[0];
    expect(saved.schedule?.reps).toBe(1);
    expect(saved.lastStudiedAt).toBeTruthy();
  });
});

describe('Quiz results', () => {
  const question = (id: string, sectionId: string) => ({
    id,
    sectionId,
    tier: 'beginner' as const,
    question: `Q ${id}`,
    options: ['right', 'wrong'],
    correctIndex: 0,
    explanation: '',
    sourceCitation: '',
  });
  const start = () =>
    setup([
      {
        ...subject('a'),
        quizQuestions: [
          question('q1', 's1'),
          question('q2', 's1'),
          question('q3', 's2'),
        ],
      },
    ]);

  it('retries only the mistakes', async () => {
    const { store } = await start();
    store.selectQuizAnswer('q1', 0);
    store.selectQuizAnswer('q2', 1);
    expect(store.quizMistakes().map(({ id }) => id)).toEqual(['q2']);

    store.retryQuizMistakes(['q2']);
    expect(store.filteredQuiz().map(({ id }) => id)).toEqual(['q2']);
    expect(store.currentQuizQuestion()?.isAnswered).toBeFalsy();
    // The question answered right keeps its answer.
    expect(store.activeQuizQuestions()[0].isCorrect).toBe(true);
  });

  it('resets the questions on show and leaves the others', async () => {
    const { store } = await start();
    store.selectQuizAnswer('q1', 0);
    store.selectQuizAnswer('q3', 0);
    store.resetQuiz(['q1', 'q2']);
    expect(store.activeQuizQuestions().map((q) => !!q.isAnswered)).toEqual([
      false,
      false,
      true,
    ]);
  });
});

describe('StudyLmStore, with another copy open', () => {
  const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

  it('builds on what the other copy saved, not on its own older one', async () => {
    const { store, written, elsewhere } = await setup([
      subject('a', [card('c1', 's1')]),
      subject('b'),
    ]);
    store.setActiveSubject('a');
    await elsewhere('a', subject('a', [card('c1', 's1'), card('c2', 's1')]));
    expect(ids(store.subjects()[0].flashcards)).toEqual(['c1', 'c2']);

    store.toggleCardBookmark('c1');
    expect(ids(written[written.length - 1].flashcards)).toEqual(['c1', 'c2']);
  });

  it('lists its new subject, and stays on the one that is open', async () => {
    const { store, elsewhere } = await setup([subject('a'), subject('b')]);
    store.setActiveSubject('b');
    await elsewhere('c', subject('c'));
    expect(ids(store.subjects())).toEqual(['a', 'b', 'c']);
    expect(store.activeSubjectId()).toBe('b');
  });

  it('drops a subject it deleted, but never the last one', async () => {
    const { store, elsewhere } = await setup([subject('a'), subject('b')]);
    store.setActiveSubject('a');
    await elsewhere('a', null);
    expect(ids(store.subjects())).toEqual(['b']);
    expect(store.activeSubjectId()).toBe('b');
    await elsewhere('b', null);
    expect(ids(store.subjects())).toEqual(['b']);
  });
});

describe('StudyLmStore sync pull refresh', () => {
  it('reloads subjects and active subject when subjectsPulledRevision increments', async () => {
    const subjectsPulledRevision = signal(0);
    const storedSubjects = [subject('remote-1'), subject('remote-2')];
    const scheduled: Array<{ run?: () => void }> = [];

    const injector = Injector.create({
      providers: [
        {
          provide: ɵChangeDetectionScheduler,
          useValue: { notify: () => undefined },
        },
        {
          provide: ɵEffectScheduler,
          useValue: {
            add: (effectRef: { run?: () => void }) => {
              scheduled.push(effectRef);
            },
          },
        },
        {
          provide: StudyLmApiService,
          useValue: {
            getDefaultConfig: async () => ({
              mode: 'tunnel',
              tunnelUrl: '',
              localUrl: '',
              customUrl: '',
              isConnected: false,
              isChecking: false,
            }),
            testConnection: async () => ({ ok: false, latencyMs: 0 }),
          },
        },
        {
          provide: StudyLmStorageService,
          useValue: {
            savedElsewhere: new Subject(),
            getAllSubjects: async () => storedSubjects,
            getSetting: async (key: string) =>
              key === 'activeSubjectId' ? 'remote-2' : null,
            saveSetting: async () => undefined,
          },
        },
        {
          provide: StudyLmSyncService,
          useValue: {
            init: async () => undefined,
            subjectsPulledRevision,
          },
        },
        StudyLmStore,
      ],
    });

    const store = injector.get(StudyLmStore);
    await settle();

    storedSubjects[0] = { ...storedSubjects[0], title: 'Subject remote-1 v2' };
    subjectsPulledRevision.set(1);
    for (const eff of scheduled) {
      eff.run?.();
    }
    await settle();

    expect(store.subjects().map((s) => s.title)).toEqual([
      'Subject remote-1 v2',
      'Subject remote-2',
    ]);
    expect(store.activeSubjectId()).toBe('remote-2');
  });
});
