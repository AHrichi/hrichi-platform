import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  FIRST_VENUE_SLUG,
  type LaunchFeature,
  type VenueNow,
} from '@ah/products/lasertag/domain';
import {
  announced,
  managerElsewhere,
  page,
  press,
  pressable,
  seen,
  shows,
} from '../testing/evenings';
import { setupBarq } from '../testing/fake-backend';
import { FakePhone } from '../testing/fake-phone';
import { BarqSession } from './barq-session';
import { VENUE_TODAY_KEY, VenueToday } from './venue-today';

afterEach(() => vi.unstubAllGlobals());

/** A venue whose manager opened these features, and Nour on this phone. */
async function venueWith(
  features: readonly LaunchFeature[] | null,
  more: Parameters<typeof setupBarq>[1] = {},
) {
  const backend = setupBarq(undefined, more);
  const boss = await managerElsewhere(backend);
  const open = (next: readonly LaunchFeature[] | null) =>
    backend.service.setLaunch(boss, FIRST_VENUE_SLUG, { features: next });
  await open(features);
  await TestBed.inject(BarqSession).signUp({
    handle: 'nour_7',
    displayName: 'Nour',
    birthYear: 2001,
    language: 'en',
    country: 'TN',
  });
  return { ...backend, boss, open };
}

const menu = () =>
  [...document.querySelectorAll('.nav .places a, .nav .sheet a')].map(seen);

describe('features that open one by one', () => {
  it('leaves what is closed out of the menu and of the home page', async () => {
    const v = await venueWith([]);
    const h = await RouterTestingHarness.create('/');
    await shows(h, 'Welcome back, Nour');
    await vi.waitFor(() => expect(menu()).not.toContain('Clan'));
    expect(menu()).toEqual([
      'Home',
      'Events',
      'Games',
      'Badge',
      'Inbox',
      'Family',
      'Claim stats',
    ]);
    const cards = () => [...document.querySelectorAll('.tile')].map(seen);
    await vi.waitFor(() => {
      h.detectChanges();
      expect(cards()).toEqual(['Family']);
    });

    await v.open(null);
    await TestBed.inject(VenueToday).refresh(true);
    h.detectChanges();
    expect(menu()).toContain('Clan');
    expect(cards()).toEqual([
      'Book',
      'My bookings',
      'My progress',
      'Leaderboard',
      'Friends',
      'Clan',
      'Family',
    ]);
  });

  it('answers a link to one with a page that says so, at the same address', async () => {
    const v = await venueWith(['heatmap', 'leaderboard']);
    const h = await RouterTestingHarness.create('/clan');
    await shows(h, 'Not open yet');
    expect(seen(h.routeNativeElement?.querySelector('lt-soon-screen h1'))).toBe(
      'Clan',
    );
    expect(TestBed.inject(Location).path()).toBe('/clan');
    await h.navigateByUrl('/leaderboard');
    await shows(h, 'Leaderboard');
    expect(page(h)).not.toContain('Not open yet');
    // Boards of friends and clans wait for theirs.
    const scopes = [
      ...(h.routeNativeElement?.querySelectorAll('[role=radio], label') ?? []),
    ].map(seen);
    expect(scopes).toContain('This venue');
    expect(scopes).not.toContain('Friends');

    // The day it opens, the same link works at once.
    await v.open(null);
    await h.navigateByUrl('/clan');
    await shows(h, 'Found the clan');
  });

  it('has no fights in a clan before booking opens', async () => {
    const v = await venueWith(['friends', 'clans']);
    const { token } = TestBed.inject(BarqSession).session() ?? { token: '' };
    await v.service.createClan(token, {
      name: 'Lightning Wolves',
      tag: 'WLF',
      motto: '',
      venue: FIRST_VENUE_SLUG,
    });
    const h = await RouterTestingHarness.create('/clans/WLF');
    await shows(h, 'Lightning Wolves');
    const tabs = () => [...document.querySelectorAll('[role=tab]')].map(seen);
    expect(tabs()).not.toContain('Fights');
    await v.open(null);
    await TestBed.inject(VenueToday).refresh(true);
    h.detectChanges();
    expect(tabs()).toContain('Fights');
  });
});

describe('what the venue says today', () => {
  const said: VenueNow = { launch: [], theme: 'neon', next: null };

  it('stays on the device: the app opens as it was left, offline too', async () => {
    const backend = setupBarq();
    backend.storage.setItem(VENUE_TODAY_KEY, JSON.stringify(said));
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    const h = await RouterTestingHarness.create('/');
    await shows(h, 'Play laser tag, keep every score');
    const venue = TestBed.inject(VenueToday);
    await venue.refresh(true);
    expect(venue.opens('clans')).toBe(false);
    expect(venue.theme()?.id).toBe('neon');
    expect(document.querySelector('.theme-banner strong')?.textContent).toBe(
      'Neon',
    );
  });

  it('opens everything when what was kept can’t be read', () => {
    const backend = setupBarq();
    backend.storage.setItem(VENUE_TODAY_KEY, '{"launch":');
    const venue = TestBed.inject(VenueToday);
    expect(venue.view()).toBeNull();
    expect(venue.opens('booking')).toBe(true);
  });

  it('asks once for many pages, and again when something was changed', async () => {
    const backend = setupBarq();
    const boss = await managerElsewhere(backend);
    const asked = vi.fn(backend.fetcher);
    vi.stubGlobal('fetch', asked);
    const venue = TestBed.inject(VenueToday);
    await Promise.all([venue.refresh(), venue.refresh()]);
    await venue.refresh();
    expect(asked).toHaveBeenCalledTimes(1);
    await backend.service.setTheme(boss, FIRST_VENUE_SLUG, {
      theme: 'jungle',
    });
    await venue.refresh();
    expect(venue.theme()?.id).not.toBe('jungle');
    await venue.refresh(true);
    expect(venue.theme()?.id).toBe('jungle');
    expect(
      JSON.parse(backend.storage.getItem(VENUE_TODAY_KEY) ?? '{}').theme,
    ).toBe('jungle');
  });

  it('forgets the next evening once it is over', async () => {
    const backend = setupBarq();
    const boss = await managerElsewhere(backend);
    const soon = new Date(Date.now() + 60 * 60_000).toISOString();
    await announced(backend, boss, { title: 'Tonight', start: soon });
    const venue = TestBed.inject(VenueToday);
    await venue.refresh();
    const next = venue.next();
    expect(next?.title).toBe('Tonight');
    if (!next) return;
    venue.view.update(
      (v) => v && { ...v, next: { ...next, end: '2026-01-01T00:00:00.000Z' } },
    );
    expect(venue.next()).toBeNull();
  });
});

describe('BARQ on the phone', () => {
  const offer = () => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    return Object.assign(event, { prompt: vi.fn(async () => undefined) });
  };

  it('offers one button where the browser can, and only once', async () => {
    await venueWith(null);
    const h = await RouterTestingHarness.create('/badge');
    await shows(h, 'nour_7');
    expect(page(h)).not.toContain('Put BARQ on your phone');
    const event = offer();
    globalThis.dispatchEvent(event);
    // The browser's own banner stays away: ours says what it is for.
    expect(event.defaultPrevented).toBe(true);
    await press(h, 'Add it');
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(page(h)).not.toContain('Put BARQ on your phone');
  });

  it('explains it on an iPhone, and stays away after "Not now"', async () => {
    const phone = new FakePhone();
    phone.supported = 'install-first';
    const v = await venueWith(null, { phone });
    const h = await RouterTestingHarness.create('/');
    await shows(h, 'Press Share at the bottom of the screen');
    expect(pressable(h, 'Add it')).toBeUndefined();
    await press(h, 'Not now');
    expect(page(h)).not.toContain('Put BARQ on your phone');
    expect(v.storage.getItem('barq.install-later.v1')).toBe('1');
  });
});
