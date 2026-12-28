import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { BarqSession } from '../state/barq-session';
import { GearLink } from '../state/gear-link';
import { BOOTSTRAP, setupBarq } from '../testing/fake-backend';

const ISOLATES = new RegExp(
  `[${String.fromCharCode(0x2066)}-${String.fromCharCode(0x2069)}]`,
  'g',
);
const root = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const text = (h: RouterTestingHarness) =>
  (root(h).textContent ?? '').replace(ISOLATES, '').replace(/\s+/g, ' ');
const button = (h: RouterTestingHarness, name: string) => {
  const found = [...root(h).querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === name,
  );
  if (!found) throw new Error(`No button ${name}`);
  return found;
};

/** Waits for a page's answer: pages load the first time they are opened. */
async function shows(h: RouterTestingHarness, words: string) {
  await vi.waitFor(
    () => {
      h.detectChanges();
      expect(text(h)).toContain(words);
    },
    { timeout: 10_000 },
  );
}

async function asManager() {
  const backend = setupBarq();
  const session = TestBed.inject(BarqSession);
  await session.signUp({
    handle: 'boss_1',
    displayName: 'Boss',
    birthYear: 1990,
    language: 'en',
    country: 'TN',
  });
  const token = session.session()?.token ?? '';
  await backend.service.staffClaim(token, FIRST_VENUE_SLUG, {
    code: BOOTSTRAP,
  });
  await session.refresh();
  return { ...backend, token };
}

beforeEach(() => localStorage.clear());

describe('the Workshop, open to everyone', () => {
  it('refuses a shot with a damaged flash, and takes it once repaired', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/workshop/shot');
    await shows(h, 'The vest reads: kit 7');
    root(h).querySelector<HTMLButtonElement>('.flash')?.click();
    h.detectChanges();
    expect(root(h).querySelector('.flash')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(text(h)).not.toContain('The vest reads');
    button(h, 'Repair the flashes').click();
    await shows(h, 'The vest reads: kit 7');
  }, 20_000);

  it('adds up the prices someone types, and keeps them here', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/workshop/parts');
    await shows(h, 'Total');
    const price = root(h).querySelector<HTMLInputElement>('.price input');
    if (!price) throw new Error('No price field');
    price.value = '30,5';
    price.dispatchEvent(new Event('change'));
    h.detectChanges();
    // Two kits and a gateway take five boards.
    expect(text(h)).toContain('152.5');
    expect(localStorage.getItem('barq.team.prices.v1')).toContain('30.5');
  }, 20_000);

  it('says so when 3D can’t be shown, and offers nothing to turn', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/workshop/shell');
    // jsdom has no WebGL, like a device without 3D.
    await shows(h, 'This device can’t show the 3D view');
    expect(text(h)).not.toContain('Drag to turn it');
    expect(root(h).querySelector('#shell-spread')).toBeNull();
    expect(text(h)).toContain('All good: it fits, it prints');
  }, 20_000);

  it('measures a range with pretend gear', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/workshop/test');
    await shows(h, 'Not connected');
    button(h, 'Use pretend gear').click();
    await shows(h, 'Vest 4');
    button(h, 'Start counting').click();
    const link = TestBed.inject(GearLink);
    // One shot that two sensors saw is one hit; someone else's isn't ours.
    const shot = { weapon: 'rifle', seq: 3 } as const;
    link.report({ type: 'shot', unit: 1, ...shot });
    for (const zone of ['front', 'back'] as const) {
      link.report({ type: 'hit', unit: 2, shooter: 1, zone, ...shot });
    }
    link.report({ type: 'hit', unit: 2, shooter: 3, zone: 'front', ...shot });
    await shows(h, '1 hits of 1 shots');
    button(h, 'Stop').click();
    h.detectChanges();
    button(h, 'Keep this result').click();
    await shows(h, '5 m: 100');
    await link.disconnect();
  }, 20_000);
});

describe('a guide', () => {
  it('goes one step at a time and remembers where someone stopped', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/guides/battery-care');
    await shows(h, 'Start');
    expect(button(h, 'Start').disabled).toBe(true);
    for (const box of root(h).querySelectorAll<HTMLInputElement>(
      'ah-check-item input',
    )) {
      box.click();
      h.detectChanges();
    }
    button(h, 'Start').click();
    await shows(h, 'Step 1 of');
    button(h, 'Next').click();
    await shows(h, 'Step 2 of');
    await h.navigateByUrl('/staff/guides');
    await shows(h, 'step 2');
  }, 20_000);

  it('says so when there is no such guide', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/guides/nope');
    await shows(h, 'All the guides');
  }, 20_000);
});

describe('getting into the team’s pages', () => {
  const who = {
    handle: 'boss_1',
    displayName: 'Boss',
    birthYear: 1990,
    language: 'en',
    country: 'TN',
  } as const;

  it('notices a sign-in while the page is open, then takes the set-up code', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/venue');
    await shows(h, 'This page needs an account of the venue’s team');
    const create = [...root(h).querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Create my badge'),
    );
    expect(create?.getAttribute('href')).toBe('/join?next=%2Fstaff%2Fvenue');

    await TestBed.inject(BarqSession).signUp(who);
    await shows(h, 'Set up this venue');
    const code = root(h).querySelector<HTMLInputElement>('#staff-claim');
    if (!code) throw new Error('No code field');
    code.value = BOOTSTRAP;
    code.dispatchEvent(new Event('input'));
    button(h, 'Become manager').click();
    await shows(h, 'Before opening day');
  }, 20_000);

  it('shows one row of places: the player’s wait in the menu', async () => {
    await asManager();
    const h = await RouterTestingHarness.create('/');
    const rows = () =>
      [...document.querySelectorAll('.bar')].map((bar) =>
        [...bar.querySelectorAll('a')].map((a) => a.textContent?.trim()),
      );
    await shows(h, 'Welcome back, Boss');
    expect(rows()).toEqual([['Home', 'Events', 'Book', 'Inbox', 'Venue']]);
    await h.navigateByUrl('/staff');
    await shows(h, 'What needs you now');
    expect(rows()).toEqual([
      ['Today', 'Counter', 'Arena', 'Workshop', 'Guides', 'Venue'],
    ]);
    const more = document.querySelector('.sheet')?.textContent;
    for (const place of ['Events', 'Book', 'Clan']) {
      expect(more).toContain(place);
    }
  }, 20_000);
});

describe('the Venue page', () => {
  it('folds each part behind a line, and opens the one a link asks for', async () => {
    await asManager();
    const h = await RouterTestingHarness.create('/staff/venue#kits');
    await shows(h, 'Before opening day');
    const open = () =>
      [...root(h).querySelectorAll('.ah-fold-toggle')]
        .filter((b) => b.getAttribute('aria-expanded') === 'true')
        .map((b) => b.textContent?.trim());
    expect(open()).toEqual(['Kits']);
    expect(text(h)).toMatch(/Before opening day ?\d+ of 10 done/);
    expect(text(h)).toContain('These are examples. Save your own.');
    expect(text(h)).toMatch(/Team ?Only you so far/);
  }, 20_000);

  it('keeps the venue’s pages for its team', async () => {
    setupBarq();
    const h = await RouterTestingHarness.create('/staff/venue');
    await shows(h, 'This page needs an account of the venue’s team.');
  }, 20_000);

  it('saves hours, ticks the list, repairs a kit and refuses with a reason', async () => {
    const { service, token } = await asManager();
    const h = await RouterTestingHarness.create('/staff/venue');
    await shows(h, 'These are examples. Save your own.');

    // Close Monday, then save.
    root(h)
      .querySelector<HTMLElement>('.days ah-switch button, .days input')
      ?.click();
    h.detectChanges();
    root(h)
      .querySelector<HTMLButtonElement>('form button[type=submit]')
      ?.click();
    await shows(h, 'Saved.');
    const view = () => service.venue(token, FIRST_VENUE_SLUG);
    expect((await view()).calendar.hours[1]).toEqual([0, 0]);
    expect((await view()).calendarSet).toBe(true);

    const insurance = [...root(h).querySelectorAll('ah-check-item')].find((c) =>
      c.textContent?.includes('Insurance signed'),
    );
    insurance?.querySelector('input')?.click();
    await vi.waitFor(async () =>
      expect((await view()).checks.insurance).toBeTruthy(),
    );

    const vest = root(h).querySelector<HTMLSelectElement>('.kits select');
    if (!vest) throw new Error('No kit');
    vest.value = 'repair';
    vest.dispatchEvent(new Event('change'));
    await vi.waitFor(async () =>
      expect((await view()).gear.some((g) => g.status === 'repair')).toBe(true),
    );

    // The only manager can't leave: the page says why.
    await vi.waitFor(() => {
      h.detectChanges();
      button(h, 'Remove').click();
      h.detectChanges();
      expect(text(h)).toContain('Remove @boss_1 from the team?');
    });
    button(h, 'Remove').click();
    await shows(h, 'A venue keeps at least one manager.');
  }, 30_000);
});
