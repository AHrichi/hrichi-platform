import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG, isOver } from '@ah/products/lasertag/domain';
import { BarqSession } from '../state/barq-session';
import { setupBarq, setupTeam } from '../testing/fake-backend';
import { DemoMode } from './demo-mode';
import { buildDemoVenue, DEMO_MANAGER, DEMO_PLAYER } from './demo-venue';

const text = (h: RouterTestingHarness) =>
  h.routeNativeElement?.textContent?.replace(/\s+/g, ' ') ?? '';

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !done(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  expect(done()).toBe(true);
}

describe('the made-up venue', () => {
  // A season's third day, a day in its middle, late at night, a new year.
  it.each([
    ['2026-12-30T10:00:00Z', 4],
    ['2027-01-23T15:30:00Z', 4],
    ['2027-02-18T22:50:00Z', 4],
    ['2026-12-31T23:30:00Z', 0],
    ['2027-05-09T06:00:00Z', 4],
  ])('has a history and a full day on %s', async (at, evenings) => {
    const now = new Date(at);
    const venue = await buildDemoVenue('en', () => now);
    const player = venue.side('player').signed;
    const manager = venue.side('manager').signed;
    expect(player.player.handle).toBe(DEMO_PLAYER);
    expect(manager.player.handle).toBe(DEMO_MANAGER);
    expect(manager.player.staff).toEqual([
      { venue: FIRST_VENUE_SLUG, role: 'manager' },
    ]);

    const { service } = venue;
    const games = await service.myMatches(player.token);
    expect(games).toHaveLength(8);
    expect(games.every((g) => Date.parse(g.startedAt) <= now.getTime())).toBe(
      true,
    );
    const clan = await service.myClan(player.token);
    expect(clan.clan?.tag).toBe('WLF');
    expect(clan.clan?.members).toBe(4);
    const friends = await service.friends(player.token);
    expect(friends.friends).toHaveLength(2);
    expect(friends.incoming).toHaveLength(1);
    expect(await service.myBookings(player.token)).toHaveLength(1);
    expect((await service.fights(player.token))[0]?.status).toBe('proposed');
    expect(await service.children(player.token)).toHaveLength(1);

    // The evenings people paid for are behind us, and fill no inbox.
    const { events } = await service.teamEvents(
      manager.token,
      FIRST_VENUE_SLUG,
    );
    const paid = events.filter((e) => / open evening$/.test(e.title));
    expect(paid.every((e) => isOver(e, now))).toBe(true);
    expect(paid).toHaveLength(evenings);
    const { items } = await service.inbox(player.token);
    expect(JSON.stringify(items)).not.toContain(' open evening"');

    const today = await service.venueBookings(
      manager.token,
      FIRST_VENUE_SLUG,
      null,
    );
    expect(today.length).toBeGreaterThanOrEqual(4);
    const [open] = await service.openSessions(manager.token, FIRST_VENUE_SLUG);
    expect(open.roster.map((r) => r.vest)).toEqual([
      'V-01',
      'V-02',
      'V-03',
      'V-04',
    ]);
  });

  it('gives a badge the counter accepts', async () => {
    const venue = await buildDemoVenue('fr');
    const { signed, tryBadge } = venue.side('manager');
    const [open] = await venue.service.openSessions(
      signed.token,
      FIRST_VENUE_SLUG,
    );
    const after = await venue.service.checkIn(signed.token, open.session.id, {
      badge: await tryBadge(),
      gear: 'V-09',
    });
    expect(after.roster.at(-1)?.name).toContain(DEMO_PLAYER);
  });
});

describe('the demo mode', () => {
  it('opens from a link, shows its banner, and stores nothing', async () => {
    const backend = setupTeam();
    const network = vi.fn(backend.fetcher);
    vi.stubGlobal('fetch', network);
    const harness = await RouterTestingHarness.create('/demo?as=manager');
    const session = TestBed.inject(BarqSession);
    await until(() => TestBed.inject(Router).url === '/');
    await harness.fixture.whenStable();
    const shows = (words: string) =>
      until(() => {
        harness.detectChanges();
        return text(harness).includes(words);
      });
    await shows('A session is open: 4 of 10 players.');
    await harness.navigateByUrl('/counter');
    await shows('V-04');
    expect(session.player()?.handle).toBe(DEMO_MANAGER);
    expect(harness.fixture.nativeElement.textContent).toContain(
      'Demo: this venue and its people are made up.',
    );
    expect(backend.storage.getItem('barq.session.v1')).toBeNull();
    expect(network).not.toHaveBeenCalled();
    // The player's side is in the players' app.
    const other = harness.fixture.nativeElement.querySelector(
      '[data-tour="demo-switch"]',
    );
    expect(other.href).toBe('http://localhost:4315/demo?as=player');
    expect(backend.left).toEqual([]);
  });

  it('leaves for the team’s app when a link asks for the manager', async () => {
    const backend = setupBarq();
    const harness = await RouterTestingHarness.create('/demo?as=manager');
    await harness.fixture.whenStable();
    expect(backend.left).toEqual(['http://localhost:4322/demo?as=manager']);
    expect(TestBed.inject(BarqSession).demo()).toBeNull();
    // Both ways in are there for someone who stayed.
    const links = [
      ...harness.fixture.nativeElement.querySelectorAll('.sides a'),
    ].map((a) => (a as HTMLAnchorElement).href);
    expect(links).toEqual([
      'http://localhost:4322/demo?as=manager',
      'http://localhost:4322/workshop',
    ]);
  });

  it('gives the real session back when it ends', async () => {
    setupBarq();
    const session = TestBed.inject(BarqSession);
    await session.signUp({
      handle: 'real_one',
      displayName: 'Real',
      birthYear: 1995,
      language: 'en',
      country: 'TN',
    });
    const mode = TestBed.inject(DemoMode);
    expect(await mode.start()).toBe(true);
    expect(session.player()?.handle).toBe(DEMO_PLAYER);
    expect(mode.remembered()).toBe(true);
    mode.leave();
    expect(session.player()?.handle).toBe('real_one');
    expect(mode.remembered()).toBe(false);
    // The real service answers again.
    expect((await (await session.api()).me()).player.handle).toBe('real_one');
  });
});
