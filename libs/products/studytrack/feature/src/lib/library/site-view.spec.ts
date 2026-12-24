import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findMaterial,
  inStudyLm,
  type Material,
} from '@ah/products/studytrack/domain';
import { StudyActions } from '../state/study-actions';
import { StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';
import { StudyUpdates } from '../state/study-updates';
import { openScreen, settle, text } from '../testing/open-screen';
import { FocusLock } from './focus-lock';
import { MaterialViews } from './material-views';
import { OpenSite } from './open-site';
import { canSplit } from './split-view';
import { StudySession } from './study-session';

type Screen = Awaited<ReturnType<typeof openScreen>>;

const frame = (root: HTMLElement) =>
  root.querySelector<HTMLIFrameElement>('st-site-frame iframe');

const studyLms = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLIFrameElement>('st-study-lm iframe'));

/** What a browser says once the site's page is there. */
async function arrive({ harness, root }: Screen): Promise<void> {
  const site = frame(root);
  if (!site) throw new Error('no frame');
  // Another site's page can't be looked into; a blank one can.
  Object.defineProperty(site, 'contentDocument', {
    configurable: true,
    value: null,
  });
  site.dispatchEvent(new Event('load'));
  await settle(harness);
}

async function go({ harness }: Screen, url: string): Promise<void> {
  await TestBed.inject(Router).navigateByUrl(url);
  await settle(harness);
}

const path = () => TestBed.inject(Router).url;
const session = () => TestBed.inject(StudySession);
const material = (id: string): Material => {
  const m = findMaterial(TestBed.inject(StudyStore).state(), id);
  if (!m) throw new Error(`no material ${id}`);
  return m;
};

/** A link of the learner's own, to a site nobody checked. */
function own(): string {
  TestBed.inject(StudyActions).addMaterial({
    skill: 3,
    title: 'My course',
    url: 'https://www.example.com/course',
    type: 'course',
  });
  return TestBed.inject(StudyStore).state().myres.at(-1)?.id ?? '';
}

beforeEach(() => {
  localStorage.clear();
  TestBed.resetTestingModule();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a website inside the app', () => {
  it('shows the site under a slim bar, and times it', async () => {
    const screen = await openScreen('/site/react-learn');
    const { root } = screen;
    const site = frame(root);
    expect(site?.src).toBe('https://react.dev/learn');
    expect(site?.title).toBe('Learn React, react.dev');
    expect(site?.getAttribute('referrerpolicy')).toBe('no-referrer');
    // It runs, but never takes the app's own page elsewhere.
    const sandbox = site?.getAttribute('sandbox')?.split(' ') ?? [];
    expect(sandbox).toContain('allow-scripts');
    expect(sandbox.filter((s) => /top-navigation/.test(s))).toEqual([]);

    // The site has the screen: no header, no tabs.
    expect(root.querySelector('header.top, nav.tabs')).toBeNull();
    expect(text(root.querySelector('.where-line'))).toBe('Opening react.dev…');
    await arrive(screen);
    expect(text(root.querySelector('.where-line'))).toBe('react.dev');
    expect(session().current()).toMatchObject({
      id: 'react-learn',
      kind: 'site',
      outside: false,
    });
  });

  it('is not fooled by the blank page a frame starts with', async () => {
    const { root, harness } = await openScreen('/site/react-learn');
    frame(root)?.dispatchEvent(new Event('load'));
    await settle(harness);
    expect(text(root.querySelector('.where-line'))).toBe('Opening react.dev…');
  });

  it('stays loaded while it is timed, and goes when it is not', async () => {
    const screen = await openScreen('/today');
    const { root, harness } = screen;
    await go(screen, '/site/react-learn');
    const site = frame(root);
    const view = root.querySelector('st-site-view');
    expect(text(root.querySelector('.topbar a'))).toBe('');
    expect(root.querySelector('.topbar a')?.getAttribute('aria-label')).toBe(
      'Back to Today',
    );

    await go(screen, '/week');
    expect(view?.classList).toContain('away');
    // The timer's bar leads back to it.
    const bar = root.querySelector('st-session-bar a');
    expect(text(bar)).toBe('Learn React');
    expect(bar?.getAttribute('href')).toBe('/site/react-learn');

    await go(screen, '/site/react-learn');
    expect(view?.classList).not.toContain('away');
    // The very same frame, so the page you were on.
    expect(frame(root)).toBe(site);

    await go(screen, '/today');
    session().discard();
    await settle(harness);
    expect(frame(root)).toBeNull();
    expect(TestBed.inject(OpenSite).id()).toBeNull();
  });

  it('holds an update back while it is loaded, or the page would be lost', async () => {
    const start = vi.spyOn(StudyUpdates.prototype, 'start');
    const screen = await openScreen('/site/react-learn');
    const held = start.mock.calls[0]?.[0];
    expect(held?.()).toBe(true);
    await go(screen, '/today');
    // Out of sight, but timed, so still loaded.
    expect(held?.()).toBe(true);
    session().discard();
    await settle(screen.harness);
    expect(held?.()).toBe(false);

    // StudyLM's AI works inside its page: a reload would stop it.
    await go(screen, '/studylm/39');
    await go(screen, '/today');
    expect(held?.()).toBe(true);
  });

  it('opens its first page again in a new frame', async () => {
    const screen = await openScreen('/site/react-learn');
    const first = frame(screen.root);
    await arrive(screen);
    await screen.press(/first page/);
    expect(frame(screen.root)).not.toBe(first);
    expect(frame(screen.root)?.src).toBe('https://react.dev/learn');
    expect(text(screen.root.querySelector('.where-line'))).toBe(
      'Opening react.dev…',
    );
  });

  it('asks what to do with something else being timed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-08T09:00:00'));
    const screen = await openScreen('/today');
    session().start(material('ddia'), 'read');
    vi.setSystemTime(new Date('2026-12-08T09:20:00'));
    await go(screen, '/site/react-learn');
    const side = screen.root.querySelector('#site-side');
    expect(text(side)).toMatch(/Timing Designing Data-Intensive.*20:00/);
    expect(document.activeElement).toBe(side);
    expect(session().isOn('ddia')).toBe(true);

    await screen.press(/Log it and time this/);
    expect(session().isOn('react-learn')).toBe(true);
    expect(screen.store.state().logs.at(-1)).toMatchObject({ h: 0.35 });
  });

  it('keeps timing when the learner opens it in a new tab too', async () => {
    const screen = await openScreen('/site/react-learn');
    const link = screen.root.querySelector<HTMLAnchorElement>(
      '.actions a[target="_blank"]',
    );
    expect(link?.href).toBe('https://react.dev/learn');
    expect(link?.rel).toBe('noopener noreferrer');
    link?.click();
    await settle(screen.harness);
    expect(session().outside()).toBe(true);
    expect(path()).toBe('/site/react-learn');
  });

  it('says when the site is slow, until it arrives', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const opening = openScreen('/site/react-learn');
    await vi.advanceTimersByTimeAsync(100);
    const screen = await opening;
    const strip = () => text(screen.root.querySelector('.strip'));
    expect(strip()).toBe('');
    await vi.advanceTimersByTimeAsync(10_000);
    screen.harness.fixture.detectChanges();
    expect(strip()).toMatch(/react\.dev is taking a while/);
    vi.useRealTimers();
    await arrive(screen);
    expect(strip()).toBe('');
  });

  it('is open once its page is there, whatever its trackers still load', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    });
    const opening = openScreen('/site/react-learn');
    await vi.advanceTimersByTimeAsync(100);
    const screen = await opening;
    const where = () => {
      screen.harness.fixture.detectChanges();
      return text(screen.root.querySelector('.where-line'));
    };
    await vi.advanceTimersByTimeAsync(4_000);
    expect(where()).toBe('Opening react.dev…');
    // The page replaces the blank one, and never says it has loaded.
    Object.defineProperty(frame(screen.root), 'contentDocument', {
      configurable: true,
      value: null,
    });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(where()).toBe('Opening react.dev…');
    await vi.advanceTimersByTimeAsync(1_500);
    expect(where()).toBe('react.dev');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(where()).toBe('react.dev');
    expect(text(screen.root.querySelector('.strip'))).toBe('');
  });

  it('waits for a connection, with the timer', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { root, harness } = await openScreen('/site/react-learn');
    expect(frame(root)).toBeNull();
    expect(text(root.querySelector('st-site-view .state'))).toMatch(
      /You're offline/,
    );
    expect(session().current()).toBeNull();

    online.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    await settle(harness);
    expect(frame(root)?.src).toBe('https://react.dev/learn');
    expect(session().isOn('react-learn')).toBe(true);
    // Losing it later leaves the page where it is.
    online.mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    await settle(harness);
    expect(frame(root)).not.toBeNull();
  });

  it('has the timer, the notes and Explain beside the site', async () => {
    const screen = await openScreen('/site/react-learn');
    const { root, press } = screen;
    const button = root.querySelector<HTMLElement>('.timer');
    button?.click();
    await settle(screen.harness);
    expect(button?.getAttribute('aria-expanded')).toBe('true');
    const side = root.querySelector('#site-side');
    expect(text(side?.querySelector('h3'))).toBe('Study session');
    expect(side?.querySelector('st-study-panel [role="timer"]')).not.toBeNull();
    expect(side?.querySelector('st-status-select')).not.toBeNull();

    // Escape closes it, and the focus goes back to its button.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(screen.harness);
    expect(root.querySelector('#site-side')).toBeNull();
    expect(document.activeElement).toBe(button);

    await press(/^Explain$/);
    await settle(screen.harness);
    expect(root.querySelector('st-tutor')).not.toBeNull();
    expect(text(root.querySelector('#site-side'))).toMatch(
      /Study Track can't read react\.dev/,
    );
  });

  it('asks before a locked session is left', async () => {
    const screen = await openScreen('/site/react-learn');
    session().lock();
    // The router waits for the answer, so nothing here is stable yet.
    const leaving = TestBed.inject(Router).navigateByUrl('/today');
    await vi.waitFor(() =>
      expect(TestBed.inject(FocusLock).asking()).toBe(true),
    );
    TestBed.inject(FocusLock).answer(false);
    expect(await leaving).toBe(false);
    await settle(screen.harness);
    expect(path()).toBe('/site/react-learn');
    expect(screen.root.querySelector('st-site-view.away')).toBeNull();
    session().unlock();
  });
});

describe('a site nobody checked', () => {
  it('is tried in the app, and the answer is remembered', async () => {
    const screen = await openScreen('/today');
    await go(screen, `/site/${own()}`);
    const strip = () => text(screen.root.querySelector('.strip'));
    expect(strip()).toBe('');
    await arrive(screen);
    expect(strip()).toMatch(/Is example\.com showing below\?/);
    await screen.press(/Yes, it shows/);
    expect(strip()).toBe('');
    expect(TestBed.inject(StudyPrefs).site('example.com')).toBe('inside');
    expect(JSON.parse(localStorage.getItem('studytrack.sites') ?? '')).toEqual({
      'example.com': 'inside',
    });
  });

  it('goes to a tab of its own when it does not show, until asked back', async () => {
    const screen = await openScreen('/today');
    const id = own();
    await go(screen, `/site/${id}`);
    await arrive(screen);
    await screen.press(/No, open it in a new tab/);
    expect(path()).toBe(`/study/${id}`);
    expect(frame(screen.root)).toBeNull();
    // Timed where it's studied now: outside the app.
    expect(session().current()).toMatchObject({ kind: 'open', outside: true });
    const views = TestBed.inject(MaterialViews);
    expect(views.link(material(id))).toEqual(['/study', id]);
    expect(text(screen.root.querySelector('.open'))).toMatch(
      /You chose a new tab for example\.com/,
    );

    await screen.press(/Show it in the app again/);
    expect(views.link(material(id))).toEqual(['/site', id]);
    await screen.press(/Study it here/);
    expect(path()).toBe(`/site/${id}`);
  });
});

describe('where a material opens', () => {
  it('leads every list to the site, the player or the Study view', async () => {
    const screen = await openScreen('/plan');
    const main = Array.from(
      screen.root.querySelectorAll<HTMLAnchorElement>('.main a'),
    );
    const to = (name: string) =>
      main.find((a) => text(a) === name)?.getAttribute('href');
    expect(to('Learn React')).toBe('/site/react-learn');
    expect(main.filter((a) => a.target === '_blank')).toEqual([]);

    const views = TestBed.inject(MaterialViews);
    expect(views.link(material('gha-docs'))).toEqual(['/study', 'gha-docs']);
    expect(views.link(material('react-learn'))).toEqual([
      '/site',
      'react-learn',
    ]);
  });

  it('sends a site that refuses to the Study view, which says why', async () => {
    const { root } = await openScreen('/site/gha-docs');
    expect(path()).toBe('/study/gha-docs');
    expect(text(root.querySelector('.open'))).toMatch(
      /docs\.github\.com doesn't let other apps show its pages/,
    );
    expect(text(root.querySelector('.open'))).not.toMatch(/Study it here/);
    expect(frame(root)).toBeNull();
  });

  it('knows a material that is gone', async () => {
    const { root } = await openScreen('/site/nothing');
    expect(path()).toBe('/study/nothing');
    expect(text(root.querySelector('#study-title'))).toBe('Material not found');
  });

  it('offers the split view only where the browser has one', () => {
    const chrome = (version: string, mobile = false, tab = true) =>
      ({
        navigator: {
          userAgentData: {
            mobile,
            brands: [{ brand: 'Google Chrome', version }],
          },
        },
        matchMedia: () => ({ matches: tab }),
      }) as unknown as Window;
    expect(canSplit(chrome('145'))).toBe(true);
    expect(canSplit(chrome('144'))).toBe(false);
    expect(canSplit(chrome('150', true))).toBe(false);
    expect(canSplit(chrome('150', false, false))).toBe(false);
    expect(canSplit(window)).toBe(false);
    expect(canSplit(null)).toBe(false);
  });
});

describe('StudyLM inside the app', () => {
  it('gets the skill and the notes once, and keeps the timer at hand', async () => {
    const screen = await openScreen('/site/react-learn');
    const site = frame(screen.root);
    const skill = material('react-learn').skills[0];
    await screen.press(/Study in StudyLM/);
    expect(path()).toBe(`/studylm/${skill}?m=react-learn`);
    const lm =
      screen.root.querySelector<HTMLIFrameElement>('st-study-lm iframe');
    const address = new URL(lm?.src ?? '');
    expect(address.pathname).toBe('/roadmap');
    expect(address.searchParams.get('from')).toBe('studytrack');
    expect(address.searchParams.get('focus')).toMatch(/Learn React/);
    // The site waits behind it.
    expect(screen.root.querySelector('st-site-view.away')).not.toBeNull();

    // An hour logged meanwhile changes the notes, not the page.
    screen.store.state().res['react-learn'] = 'done';
    screen.store.say('changed');
    await settle(screen.harness);
    expect(screen.root.querySelector('st-study-lm iframe')).toBe(lm);

    const timer =
      screen.root.querySelector<HTMLAnchorElement>('st-study-lm .timer');
    expect(timer?.getAttribute('href')).toBe('/site/react-learn');

    // And back: the same page of the site, not a new start.
    await screen.press(/^Back to/, screen.root.querySelector('st-study-lm'));
    expect(path()).toBe('/site/react-learn');
    expect(site).not.toBeNull();
    expect(frame(screen.root)).toBe(site);
    expect(screen.root.querySelector('st-site-view.away')).toBeNull();
  });

  it('works on out of sight, and is as you left it when you come back', async () => {
    const screen = await openScreen('/studylm/39?m=react-learn');
    const { root } = screen;
    const [left] = studyLms(root);

    await go(screen, '/today');
    expect(studyLms(root)).toHaveLength(1);
    expect(studyLms(root)[0]).toBe(left);
    expect(root.querySelector('st-study-lm')?.classList).toContain('away');

    // Asked for again from a later page, it is still the one you left.
    await go(screen, '/studylm/39?m=react-learn&p=4');
    expect(studyLms(root)[0]).toBe(left);
    expect(root.querySelector('st-study-lm')?.classList).not.toContain('away');

    // Starting again takes a press, and gets the notes of now.
    await screen.press(/Start again/, root.querySelector('st-study-lm'));
    expect(studyLms(root)).toHaveLength(1);
    expect(studyLms(root)[0]).not.toBe(left);
    const notes = new URL(studyLms(root)[0].src).searchParams.getAll('focus');
    expect(notes.join('')).toMatch(/at page 4/);
  });

  it('is open on each skill by itself, on three at most', async () => {
    const [a, b, c, d] = Array.from({ length: 60 }, (_, i) => i + 1).filter(
      inStudyLm,
    );
    const screen = await openScreen(`/studylm/${a}`);
    await go(screen, `/studylm/${b}`);
    await go(screen, `/studylm/${c}`);
    const views = () => Array.from(screen.root.querySelectorAll('st-study-lm'));
    const onScreen = () => views().filter((v) => !v.matches('.away'));
    const [first, second, third] = views();
    expect(views()).toHaveLength(3);
    expect(onScreen()).toEqual([third]);

    // Back on the first, so the second is the one not seen for the longest.
    await go(screen, `/studylm/${a}`);
    expect(onScreen()).toEqual([first]);

    // A browser loads a frame again when it is only moved, so nothing but
    // the second may leave its place, not even for a moment.
    const taken: Node[] = [];
    const watch = new MutationObserver((changes) =>
      changes.forEach((c) => taken.push(...Array.from(c.removedNodes))),
    );
    watch.observe(first.parentElement as Element, { childList: true });
    await go(screen, `/studylm/${d}`);
    watch.disconnect();
    expect(views()).toHaveLength(3);
    expect(views()).toEqual(expect.arrayContaining([first, third]));
    expect(taken.filter((n) => n instanceof Element)).toEqual([second]);
  });

  it('has no page for a skill it has no place for', async () => {
    await openScreen('/studylm/99');
    expect(path()).toBe('/learn');
  });
});
