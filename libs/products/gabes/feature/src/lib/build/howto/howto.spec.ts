import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ReadableStream } from 'node:stream/web';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { PAGE_HELP } from '../help/page-help';
import { PageHelpSheet } from '../help/page-help-sheet';
import { pictureSrc, VIDEOS_OF_PAGE, videoSrc } from './app-video.model';
import { APP_VIDEO_WORDS } from './app-video-words';
import { APP_VIDEO_IDS, APP_VIDEOS, SPOKEN } from './app-videos';
import { fetchVideo } from './video-file';

const ROOT = resolve(__dirname, '../../../../../../../..');
const LANGS = ['en', 'fr', 'ar'] as const;

let harness: RouterTestingHarness;
let root: HTMLElement;
let n = 0;

async function settle(done: () => boolean = () => false) {
  for (let i = 0; i < 40 && !done(); i++) {
    await new Promise((ok) => setTimeout(ok, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

async function open(url: string, lang: 'en' | 'fr' | 'ar' = 'en') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      { provide: PARK_DATABASE, useValue: new ParkDatabase(`howto-${++n}`) },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage(lang);
  harness = await RouterTestingHarness.create(url);
  root = harness.fixture.nativeElement as HTMLElement;
  await settle(() => !!root.querySelector('ga-howto-screen, ga-watch-screen'));
  await settle();
}

const text = () => root.textContent ?? '';
const press = async (name: string) => {
  const found = [...root.querySelectorAll('button')].find(
    (b) =>
      (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === name,
  );
  if (!found) throw new Error(`no button "${name}"`);
  found.click();
  await settle();
};

const mp4 = () =>
  new Response(new Uint8Array(1000), {
    headers: { 'content-type': 'video/mp4' },
  });

afterEach(() => {
  TestBed.resetTestingModule();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('the videos on the app and the website', () => {
  it('are listed first, in the app’s language; building work has its own tab', async () => {
    await open('/guides/howto', 'fr');
    const links = [...root.querySelectorAll('ga-app-video-list a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      APP_VIDEO_IDS.map((id) => `/guides/howto/${id}`),
    );
    expect(links[4].textContent).toContain(APP_VIDEOS[4].title.fr);
    expect(links[4].querySelector('img')?.getAttribute('src')).toBe(
      '/videos/howto/fr/05-movie-night.webp',
    );
    expect(root.querySelector('ga-video')).toBeNull();

    TestBed.resetTestingModule();
    await open('/guides/howto?tab=build');
    expect(root.querySelector('ga-app-video-list')).toBeNull();
    expect(root.querySelectorAll('ga-video').length).toBeGreaterThan(0);
  });

  it('come only once Play is pressed, in the language chosen', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (src: string) => {
      asked.push(src);
      return mp4();
    });
    URL.createObjectURL = vi.fn(() => 'blob:a-video');
    URL.revokeObjectURL = vi.fn();
    await open('/guides/howto/movie-night');
    expect(root.querySelector('h1')?.textContent).toBe(APP_VIDEOS[4].title.en);
    expect(asked).toEqual([]);

    await press(`Play: ${APP_VIDEOS[4].title.en}`);
    expect(asked).toEqual(['/videos/howto/en/05-movie-night.mp4']);
    expect(root.querySelector('video')?.getAttribute('src')).toBe(
      'blob:a-video',
    );

    // Another language: this one stops and gives its memory back.
    const arabic = [
      ...root.querySelectorAll('ga-watch-screen [role="radio"]'),
    ].find((b) => b.textContent?.includes('العربية')) as HTMLButtonElement;
    arabic.click();
    await settle();
    expect(root.querySelector('video')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:a-video');
    expect(text()).toContain('No voice in this one yet');
    await press(`Play: ${APP_VIDEOS[4].title.ar}`);
    expect(asked[1]).toBe('/videos/howto/ar/05-movie-night.mp4');
  });

  it('can be cancelled on the way', async () => {
    let stopped = false;
    vi.stubGlobal('fetch', (_: string, init: RequestInit) => {
      return new Promise((_ok, no) =>
        init.signal?.addEventListener('abort', () => {
          stopped = true;
          no(new Error('stopped'));
        }),
      );
    });
    await open('/guides/howto/camping');
    await press(`Play: ${APP_VIDEOS[8].title.en}`);
    expect(root.querySelector('[role="progressbar"]')).not.toBeNull();
    await press('Cancel');
    expect(stopped).toBe(true);
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelector('.play')).not.toBeNull();
  });

  it('can be read when they don’t arrive', async () => {
    // The hosting answers with the app's page for a file it doesn't have.
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response('<!doctype html>', {
          headers: { 'content-type': 'text/html' },
        }),
    );
    await open('/guides/howto/courses');
    const words = root.querySelector('.said') as HTMLElement;
    expect(words.closest('[hidden]')).not.toBeNull();
    await press(`Play: ${APP_VIDEOS[9].title.en}`);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'The video didn’t arrive',
    );
    expect(words.closest('[hidden]')).toBeNull();
    expect(words.textContent).toContain(APP_VIDEO_WORDS.courses.en[0]);
  });

  it('say so with no signal, and ask for nothing', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await open('/guides/howto/courses');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await press(`Play: ${APP_VIDEOS[9].title.en}`);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'No signal',
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lead to one another, and an unknown one says so', async () => {
    await open('/guides/howto/find-your-way');
    expect(root.querySelector('a[rel="prev"]')).toBeNull();
    expect(root.querySelector('a[rel="next"]')?.getAttribute('href')).toBe(
      '/guides/howto/change-the-words',
    );
    TestBed.resetTestingModule();
    await open('/guides/howto/nothing');
    expect(root.querySelector('h1')?.textContent).toBe(
      'There is no such video.',
    );
  });

  it('are offered behind the "?" of the page they show', async () => {
    await open('/screenings');
    const sheet = TestBed.createComponent(PageHelpSheet);
    sheet.componentRef.setInput('open', true);
    await sheet.whenStable();
    const links = [
      ...(sheet.nativeElement as HTMLElement).querySelectorAll('.watch a'),
    ].map((a) => a.getAttribute('href'));
    expect(links).toEqual([
      '/guides/howto/movie-night',
      '/guides/howto/book-seats',
    ]);
  });
});

describe('fetching a video', () => {
  it('tells how much of it has come', async () => {
    const parts = [400, 600];
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull(c) {
              const size = parts.shift();
              if (size) c.enqueue(new Uint8Array(size));
              else c.close();
            },
          }),
          { headers: { 'content-type': 'video/mp4' } },
        ),
    );
    const shares: number[] = [];
    const file = await fetchVideo(
      '/a.mp4',
      1000,
      new AbortController().signal,
      (s) => shares.push(s),
    );
    expect(shares).toEqual([0.4, 1]);
    expect(file.size).toBe(1000);
    expect(file.type).toBe('video/mp4');
  });
});

describe('what tools/gabes-demo-videos/publish.mjs wrote', () => {
  const published = JSON.parse(
    readFileSync(
      resolve(ROOT, 'tools/gabes-demo-videos/published.json'),
      'utf8',
    ),
  ) as { files: Record<string, { bytes: number; sha256: string }> };

  it('has a file, a picture and the words of each, in three languages', () => {
    expect(APP_VIDEOS.length).toBe(10);
    for (const v of APP_VIDEOS) {
      for (const lang of LANGS) {
        const file =
          published.files[videoSrc(v, lang).replace('/videos/howto/', '')];
        expect(file?.bytes, `${lang} ${v.id}`).toBe(v.bytes[lang]);
        // Cloudflare refuses a file over 25 MiB, and the whole deploy with it.
        expect(file.bytes).toBeLessThan(25 * 1024 * 1024);
        expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
        const picture =
          resolve(ROOT, 'apps/products/gabes/ops/public') + pictureSrc(v, lang);
        expect(existsSync(picture), picture).toBe(true);
        expect(APP_VIDEO_WORDS[v.id][lang].length).toBe(
          APP_VIDEO_WORDS[v.id].en.length,
        );
        expect(v.title[lang] && v.lead[lang]).toBeTruthy();
      }
    }
    expect(Object.keys(published.files).length).toBe(30);
    expect(SPOKEN).toEqual({ en: true, fr: true, ar: false });
  });

  it('is offered from the pages it shows', () => {
    const offered = new Set(Object.values(VIDEOS_OF_PAGE).flat());
    expect([...offered].sort()).toEqual([...APP_VIDEO_IDS].sort());
    for (const page of Object.keys(VIDEOS_OF_PAGE)) {
      expect(PAGE_HELP.en.pages).toHaveProperty(page);
    }
  });
});
