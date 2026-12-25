import '@angular/compiler';
import { Injector } from '@angular/core';
import type { RoadmapSection } from '@ah/products/studylm/domain';
import { SiteConfigService } from '@ah/shared/site-config';
import { StudyLmApiService } from './studylm-api.service';

const section: RoadmapSection = {
  id: 's1',
  code: '1.1',
  title: 'Closures',
  summary: '',
  subtopics: [],
  difficultyTier: 'beginner',
  officialDocs: [],
  flashcardsStatus: 'idle',
  quizStatus: 'idle',
  approved: true,
};

/** Asks for cards from a workflow that answers `reply`; returns the request. */
async function ask(reply: unknown, options: { fromMemory?: boolean } = {}) {
  const sent: RequestInit[] = [];
  const fetch = async (_: string, init: RequestInit) => {
    sent.push(init);
    return new Response(JSON.stringify(reply));
  };
  vi.stubGlobal('fetch', fetch);
  const api = Injector.create({
    providers: [
      { provide: SiteConfigService, useValue: {} },
      StudyLmApiService,
    ],
  }).get(StudyLmApiService);
  const error = await api
    .generateSectionPractice(
      'JavaScript',
      'languages-runtimes',
      'Functions',
      section,
      'http://127.0.0.1:5678/webhook/x',
      { cards: true, quiz: false, ...options },
    )
    .then(
      () => null,
      (reason: unknown) => reason,
    );
  return { error, body: JSON.parse(String(sent[0].body)) };
}

describe('Asking for a section’s cards', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('tells busy pages from busy models: only the first can be done without', async () => {
    const pages = await ask({ success: false, code: 'PAGES_BUSY' });
    expect(pages.error).toMatchObject({ passes: true, pagesBusy: true });
    const models = await ask({ success: false, code: 'AI_FAILOVER_EXHAUSTED' });
    expect(models.error).toMatchObject({ passes: true, pagesBusy: false });
    const refused = await ask({ success: false, code: 'BAD_INPUT' });
    expect(refused.error).toMatchObject({ passes: false, pagesBusy: false });
  });

  it('asks to wait for the pages, unless the learner chose memory', async () => {
    const refusal = { success: false, code: 'PAGES_BUSY' };
    expect((await ask(refusal)).body).toMatchObject({ waitForPages: true });
    expect((await ask(refusal, { fromMemory: true })).body).not.toHaveProperty(
      'waitForPages',
    );
  });
});
