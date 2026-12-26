import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import type { AppPermission, Me } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { GABES_FOCUS } from '../park/focus';
import { ParkClient } from '../park/park-client';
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

/** Accounts are on, as on a real phone: someone signed in, or no one. */
function accounts(user: string | null) {
  const session = user ? { user: { id: user, user_metadata: {} } } : null;
  return {
    enabled: true,
    get: async () => ({
      auth: {
        getSession: async () => ({ data: { session } }),
        signOut: async () => ({ error: null }),
      },
    }),
  };
}

/** The app as it ships in this version (focus `build`), signed in. */
async function open(
  url: string,
  permissions?: readonly AppPermission[],
  client?: ReturnType<typeof accounts>,
) {
  db = new ParkDatabase(`frame-test-${++n}`);
  const remote = new DemoParkRemote();
  if (permissions) remote.me = async () => person(permissions);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
      { provide: GABES_FOCUS, useValue: 'build' },
      ...(client ? [{ provide: ParkClient, useValue: client }] : []),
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
      'Courses',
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
    // Notifications are everyone's: a teammate may nudge anyone (ADR-0066).
    expect(texts(root, '.rail .account-pages a')).toEqual(['Notifications']);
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

  it('opens the password and the tour beside the menu, like any page', async () => {
    const { harness, root } = await open('/account/password');
    const framed = () =>
      !!root.querySelector('.rail') &&
      !!root.querySelector('main.wide .page h1');
    expect(framed()).toBe(true);
    await harness.navigateByUrl('/tour');
    await until(harness, () => root.querySelector('h1')?.textContent !== '');
    expect(framed()).toBe(true);
  });

  it('keeps the page’s own margins where there is no menu', async () => {
    // No role yet: the password is theirs to change, with nowhere else to go.
    const { root, router } = await open('/account/password', ['checks.record']);
    expect(router.url).toBe('/account/password');
    expect(root.querySelector('h1')).not.toBeNull();
    expect(root.querySelector('.rail')).toBeNull();
    expect(root.querySelector('main')?.classList).not.toContain('wide');
  });

  it('shows the sign-in page with its margins, before any menu', async () => {
    const { root, router } = await open('/today', undefined, accounts(null));
    expect(router.url).toBe('/sign-in');
    expect(root.querySelector('.rail')).toBeNull();
    expect(root.querySelector('main')?.classList).not.toContain('wide');
  });

  it('lights the page on screen, not the one it is under', async () => {
    const { harness, root } = await open('/team/log');
    const lit = () => texts(root, '.rail a.active');
    await until(harness, () => lit().length > 0);
    expect(lit()).toEqual(['Action log']);
    await harness.navigateByUrl('/team?x=1');
    await until(harness, () => lit()[0] !== 'Action log');
    expect(lit()).toEqual(['Team and access']);
    // A thing inside a page still lights the page.
    await harness.navigateByUrl('/camps/demo-camp-1');
    await until(harness, () => lit()[0] === 'Camping');
    expect(lit()).toEqual(['Camping']);
  });

  it('keeps the password and signing out in the folded menu', async () => {
    const { harness, root } = await open(
      '/today',
      ['build.manage'],
      accounts('S-1'),
    );
    const named = () =>
      [...root.querySelectorAll('.rail .account :is(a, button)')].map((e) => [
        e.textContent?.trim(),
        e.getAttribute('title'),
      ]);
    // Open: the words are there to read, with no second name on hover.
    expect(named()).toEqual([
      ['Change my password', null],
      ['Sign out', null],
    ]);
    root.querySelector<HTMLElement>('.narrower')?.click();
    await until(harness, () => !!root.querySelector('.rail.narrow'));
    expect(named()).toEqual([
      ['Change my password', 'Change my password'],
      ['Sign out', 'Sign out'],
    ]);
  });
});
