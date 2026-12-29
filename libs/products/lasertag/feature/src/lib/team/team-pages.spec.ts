import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { readyMade } from '@ah/products/lasertag/domain/arena';
import { FIRST_VENUE_SEED } from '@ah/products/lasertag/server';
import { BarqSession } from '../state/barq-session';
import { GearLink } from '../state/gear-link';
import { announced, managerElsewhere } from '../testing/evenings';
import {
  asManager,
  BOOTSTRAP,
  setupBarq,
  signUpHere,
} from '../testing/fake-backend';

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

  const bar = () =>
    [...document.querySelectorAll('.bar a')].map((a) => a.textContent?.trim());

  it('knows someone became the manager since they signed in here', async () => {
    const v = setupBarq();
    const token = await signUpHere('boss_1', 'Boss');
    const h = await RouterTestingHarness.create('/');
    await shows(h, 'Welcome back, Boss');
    // On another device, with this page still open.
    await v.service.staffClaim(token, FIRST_VENUE_SLUG, { code: BOOTSTRAP });
    await h.navigateByUrl('/staff/venue/launch');
    await shows(h, 'What players see');
    expect(text(h)).not.toContain('Only a manager can change this page');
    expect(button(h, 'Show only games and numbers').disabled).toBe(false);
  }, 20_000);

  it('shows the way in to someone added to the team since', async () => {
    const v = setupBarq();
    const token = await signUpHere('boss_1', 'Boss');
    await v.service.staffClaim(token, FIRST_VENUE_SLUG, { code: BOOTSTRAP });
    const h = await RouterTestingHarness.create('/');
    await vi.waitFor(() => {
      h.detectChanges();
      expect(bar()).toContain('Venue');
    });
  }, 20_000);

  it('closes to someone who left the team since', async () => {
    const v = setupBarq();
    const boss = await managerElsewhere(v);
    await signUpHere('helper_1');
    const id = TestBed.inject(BarqSession).player()?.id ?? '';
    await v.service.addStaff(boss, FIRST_VENUE_SLUG, {
      handle: 'helper_1',
      role: 'game-master',
    });
    const h = await RouterTestingHarness.create('/staff/venue');
    await shows(h, 'Before opening day');
    expect(TestBed.inject(BarqSession).staffVenues()).toHaveLength(1);
    await v.service.removeStaff(boss, FIRST_VENUE_SLUG, id);
    await h.navigateByUrl('/');
    await h.navigateByUrl('/staff');
    await shows(h, 'Set up this venue');
    await h.navigateByUrl('/');
    await vi.waitFor(() => {
      h.detectChanges();
      expect(bar()).not.toContain('Venue');
    });
  }, 20_000);

  it.each([
    ['who they are', /\/me$/],
    ['the venue', /\/venues\//],
  ])(
    'asks to sign in again once a session ended, when %s is answered last',
    async (_, last) => {
      const v = setupBarq();
      let slow = false;
      // Before anyone signs in: the app keeps the `fetch` it starts with.
      vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
        if (slow && last.test(String(args[0]))) {
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
        return v.fetcher(...args);
      });
      const token = await signUpHere('boss_1', 'Boss');
      await v.service.staffClaim(token, FIRST_VENUE_SLUG, { code: BOOTSTRAP });
      const session = TestBed.inject(BarqSession);
      const h = await RouterTestingHarness.create('/');
      await shows(h, 'Welcome back, Boss');
      const good = session.session();
      session.session.update((s) => s && { ...s, token: 'ended' });
      slow = true;
      await h.navigateByUrl('/staff/venue/launch');
      await shows(h, 'This page needs an account of the venue’s team');
      await new Promise((resolve) => setTimeout(resolve, 120));
      await shows(h, 'This page needs an account of the venue’s team');
      // Back in, with nothing left over from before.
      session.session.set(good);
      await shows(h, 'What players see');
      expect(root(h).querySelector('ah-alert')).toBeNull();
    },
    20_000,
  );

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

describe('the Today page', () => {
  it('shows the next evening people were told about, and its games', async () => {
    const v = await asManager();
    const start = (days: number) =>
      new Date(Date.now() + days * 86_400_000).toISOString();
    await announced(v, v.token, { title: 'Later on', start: start(9) });
    const h = await RouterTestingHarness.create('/staff');
    await shows(h, 'Later on');
    expect(text(h)).toContain('0 of 12 places taken');
    expect(text(h)).not.toContain('Open the tournament');

    // A closer one comes first; a draft doesn't, however close.
    const cup = await announced(v, v.token, {
      kind: 'tournament',
      title: 'Cup night',
      start: start(3),
    });
    await v.service.createEvent(v.token, FIRST_VENUE_SLUG, {
      kind: 'open',
      title: 'Only an idea',
      place: 'Somewhere',
      mapUrl: null,
      start: start(1),
      hours: 2,
      places: 8,
      price: null,
      theme: null,
      note: '',
    });
    await h.navigateByUrl('/staff/venue');
    await h.navigateByUrl('/staff');
    await shows(h, 'Cup night');
    expect(text(h)).not.toContain('Later on');
    expect(text(h)).not.toContain('Only an idea');
    const links = [...root(h).querySelectorAll('a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toContain(`/staff/venue/events/${cup}`);
    expect(links).toContain(`/staff/venue/events/${cup}/tournament`);
    expect(text(h)).toMatch(/\d+ of \d+ steps done/);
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

  it('starts with no kit, and counts each one as it is built', async () => {
    const v = await asManager(undefined, { venue: FIRST_VENUE_SEED });
    const h = await RouterTestingHarness.create('/staff');
    // Nothing to hand out: no session to open, here or at the counter.
    await shows(h, 'No kit is built yet.');
    expect(text(h)).toContain('No kit is ready, so there is nothing');
    expect(() => button(h, 'Open a session')).toThrow();
    await h.navigateByUrl('/staff/counter');
    await shows(h, 'No kit is ready, so there is nothing');
    expect(button(h, 'Open a session').disabled).toBe(true);

    await h.navigateByUrl('/staff/venue#kits');
    await shows(h, '12 kits are still to build.');
    const listed = () => [...root(h).querySelectorAll('.kits li')];
    expect(listed()).toHaveLength(0);
    expect(() => button(h, 'Add 2')).toThrow();
    button(h, 'Kit 01 is built').click();
    await shows(h, '11 kits are still to build.');
    expect(listed()).toHaveLength(1);
    const ready = async () =>
      (await v.service.venue(v.token, FIRST_VENUE_SLUG)).gear.filter(
        (g) => g.status === 'ready',
      );
    expect((await ready()).map((g) => g.label).sort()).toEqual([
      'B-01',
      'V-01',
    ]);

    // Pressed too early: both halves go back to "not built".
    for (const half of [0, 1]) {
      const select = listed()[0].querySelectorAll('select')[half];
      select.value = 'planned';
      select.dispatchEvent(new Event('change'));
      await vi.waitFor(async () =>
        expect(await ready()).toHaveLength(1 - half),
      );
      h.detectChanges();
    }
    await shows(h, '12 kits are still to build.');

    await h.navigateByUrl('/staff/venue#kits');
    button(h, 'Kit 01 is built').click();
    await shows(h, '11 kits are still to build.');
    await h.navigateByUrl('/staff');
    await shows(h, '1 of 1 kits ready');
    button(h, 'Open a session').click();
    await shows(h, 'Go to the counter');
  }, 30_000);

  it('shows the arena that is drawn there, with nothing to measure', async () => {
    const { service, token } = await asManager();
    const { maps } = await service.venue(token, FIRST_VENUE_SLUG);
    const { plan } = readyMade('starter');
    await service.useArena(token, FIRST_VENUE_SLUG, {
      mapId: maps[0].id,
      plan,
    });
    const h = await RouterTestingHarness.create('/staff/venue#arena');
    await shows(h, `Set up as “${plan.name}”.`);
    expect(root(h).querySelector('lt-arena-map svg')).not.toBeNull();
    expect(root(h).querySelector('#arena input')).toBeNull();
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
