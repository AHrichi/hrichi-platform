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
    expect(texts(root, 'nav.bottom > a')).toEqual([
      'Today',
      'Site',
      'Guides',
      'Tools',
    ]);
    expect(texts(root, 'nav.bottom > button')).toEqual(['Menu']);
    expect(texts(root, '.areas .area strong')).toEqual([
      'Site',
      'Guides',
      'Tools',
    ]);
  });

  it('shows each area’s pages under it in the side menu, the team last for the owner', async () => {
    const { root } = await open('/today');
    const groups = [...root.querySelectorAll('.rail .group')];
    expect(
      groups.map((g) => g.querySelector('.area')?.textContent?.trim()),
    ).toEqual(['Today', 'Site', 'Guides', 'Tools']);
    expect(texts(groups[3] as HTMLElement, 'ul a')).toEqual([
      'Calculators',
      'Measure',
      'Stock',
      'Weather',
    ]);
    expect(texts(root, '.rail .account-pages a')).toEqual([
      'Calendar',
      'Public website',
      'Requests and tickets',
      'Movie nights',
      'Ticket gate',
      'Camping',
      'Notifications',
      'Team and access',
    ]);
  });

  it('opens an area’s own page with a tile for each of its pages', async () => {
    const { root } = await open('/guides');
    expect(root.querySelector('h1')?.textContent).toBe('Guides');
    expect(texts(root, '.tile strong')).toEqual([
      'Start here',
      'How-to videos',
      'Safety',
      'Knots & gear',
      'Library',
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
