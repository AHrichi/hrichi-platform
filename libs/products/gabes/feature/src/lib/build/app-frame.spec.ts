import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import type { AppPermission, Me } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { GABES_FOCUS } from '../park/focus';
import { PARK_DATABASE, PARK_REMOTE } from '../park/park-remote.token';

/** Renders until `done()` holds: zoneless, and the stores are async. */
async function until(
  harness: RouterTestingHarness,
  done: () => boolean = () => false,
  rounds = 60,
) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done()) return;
  }
}

let n = 0;
let db: ParkDatabase;

function person(permissions: readonly AppPermission[]): Me {
  return {
    staffId: 'S-1',
    fullName: 'Ines K.',
    roleId: 'test',
    permissions: [...permissions],
  };
}

/** The app as it ships in this version (focus `build`), signed in. */
async function open(url: string, permissions?: readonly AppPermission[]) {
  db = new ParkDatabase(`frame-test-${++n}`);
  const remote = new DemoParkRemote();
  if (permissions) remote.me = async () => person(permissions);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
      { provide: GABES_FOCUS, useValue: 'build' },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => !!root.querySelector('h1'));
  return { harness, root, router: TestBed.inject(Router) };
}

const texts = (root: HTMLElement, selector: string) =>
  [...root.querySelectorAll(selector)].map((e) =>
    e.textContent?.replace(/\s+/g, ' ').trim(),
  );

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('the app’s frame (ADR-0039)', () => {
  it('opens on Today, with the four areas in the phone bar and the Menu', async () => {
    const { root, router } = await open('/');
    expect(router.url).toBe('/today');
    expect(root.querySelector('h1')?.textContent).toBe('Today');
    expect(texts(root, 'nav.bottom > a .label')).toEqual([
      'Today',
      'Visitors',
      'Site',
      'Guides',
    ]);
    expect(texts(root, 'nav.bottom > button')).toEqual(['Menu']);
    expect(texts(root, '.areas .area strong')).toEqual([
      'Visitors',
      'Site',
      'Guides and tools',
    ]);
  });

  it('shows each area’s pages under it in the side menu, the team last for the owner', async () => {
    const { root } = await open('/today');
    const groups = [...root.querySelectorAll('.rail .group')];
    expect(
      groups.map((g) =>
        g.querySelector('.area > span:not(.tally)')?.textContent?.trim(),
      ),
    ).toEqual(['Today', 'Visitors', 'Site', 'Guides and tools']);
    expect(texts(groups[1] as HTMLElement, 'ul a')).toEqual([
      'Calendar',
      'Requests and tickets',
      'Movie nights',
      'Ticket gate',
      'Camping',
      'Public website',
    ]);
    expect(texts(root, '.rail .account-pages a')).toEqual([
      'Notifications',
      'Team and access',
      'Action log',
      'Resources',
    ]);
  });

  it('opens the visitors’ pages first, and keeps the area on screen open', async () => {
    const { harness, root } = await open('/today');
    const list = (key: string) =>
      root.querySelector<HTMLElement>(`#rail-${key}`)?.hidden;
    const fold = (name: string) =>
      root.querySelector<HTMLElement>(
        `.unfold[aria-label="Show the pages of ${name}"]`,
      );
    expect([list('visitors'), list('site')]).toEqual([false, true]);
    await harness.navigateByUrl('/site/plan');
    await until(harness, () => list('site') === false);
    expect(list('site')).toBe(false);
    // Folded by hand: remembered, but never while one of its pages is open.
    fold('Visitors')?.click();
    await until(harness, () => list('visitors') === true);
    expect(list('visitors')).toBe(true);
    expect(localStorage.getItem('gabes-menu-open')).toBe('[]');
    await harness.navigateByUrl('/requests');
    await until(harness, () => list('visitors') === false);
    expect(list('visitors')).toBe(false);
  });

  it('counts who waits for an answer on the Visitors area', async () => {
    const { harness, root } = await open('/today');
    await until(harness, () => !!root.querySelector('.bottom .tally'));
    const count = Number(root.querySelector('.bottom .tally')?.textContent);
    expect(count).toBeGreaterThan(0);
    expect(
      root.querySelector('.rail .area .ah-visually-hidden')?.textContent,
    ).toBe(`${count} waiting for you`);
  });

  it('opens an area’s own page with a tile for each of its pages', async () => {
    const { root } = await open('/guides');
    expect(root.querySelector('h1')?.textContent).toBe('Guides and tools');
    expect(texts(root, 'ga-page-tiles h2')).toEqual([
      'Learn',
      'Calculate and measure',
    ]);
    expect(texts(root, '.tile strong')).toEqual([
      'Start here',
      'How-to videos',
      'Safety',
      'Knots & gear',
      'Library',
      'Calculators',
      'Measure',
      'Weather',
    ]);
    const bar = root.querySelector('nav.bottom a.active');
    expect(bar?.textContent?.trim()).toBe('Guides');
  });

  it('sends an address from before the areas to the page’s new place', async () => {
    const { harness, router } = await open('/today');
    await harness.navigateByUrl('/build/calc?tab=anchor');
    expect(router.url).toBe('/tools/calc?tab=anchor');
    await harness.navigateByUrl('/build');
    expect(router.url).toBe('/today');
  });

  it('keeps the park’s screens switched off in this version', async () => {
    const { harness, router } = await open('/today');
    await harness.navigateByUrl('/emergency');
    expect(router.url).toBe('/today');
    await harness.navigateByUrl('/admin/staff');
    expect(router.url).toBe('/today');
  });

  it('leaves the team out for the crew, and keeps its page from them', async () => {
    const { harness, root, router } = await open('/today', ['build.record']);
    expect(texts(root, '.rail .account-pages a')).toEqual([]);
    // Nothing of the visitors' is theirs: the area isn't there either.
    expect(texts(root, 'nav.bottom > a .label')).toEqual([
      'Today',
      'Site',
      'Guides',
    ]);
    await harness.navigateByUrl('/team');
    await until(harness);
    expect(router.url).toBe('/today');
  });

  it('tells someone with no role to ask the owner', async () => {
    const { root, router } = await open('/today', ['checks.record']);
    expect(router.url).toBe('/no-access');
    expect(root.querySelector('h1')?.textContent).toBe(
      'Nothing to do here yet',
    );
  });
});
