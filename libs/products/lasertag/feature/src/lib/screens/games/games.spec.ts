import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  badgeToken,
  FIRST_VENUE_SLUG,
  simulate,
  summarize,
  teamsFor,
} from '@ah/products/lasertag/domain';
import { fakeCredential } from '@ah/products/lasertag/server/testing';
import { BarqSession } from '../../state/barq-session';
import {
  BOOTSTRAP,
  fakeBackend,
  setupBarq,
  setupTeam,
} from '../../testing/fake-backend';

type Backend = ReturnType<typeof fakeBackend>;

async function settle(harness: RouterTestingHarness, rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

const ISOLATES = new RegExp(
  `[${String.fromCharCode(0x2066)}${String.fromCharCode(0x2069)}]`,
  'g',
);
const text = (harness: RouterTestingHarness) =>
  (harness.routeNativeElement?.textContent ?? '')
    .replace(ISOLATES, '')
    .replace(/\s+/g, ' ');

const button = (harness: RouterTestingHarness, name: string) =>
  [...(harness.routeNativeElement?.querySelectorAll('button, a') ?? [])].find(
    (b) => b.textContent?.trim() === name,
  ) as HTMLElement | undefined;

/** Someone signing up on their own phone, straight through the service. */
async function phoneSignUp(backend: Backend, handle: string) {
  const started = await backend.service.signupStart({
    handle,
    displayName: handle,
    birthYear: 2000,
    language: 'en',
    country: 'TN',
  });
  return backend.service.signupFinish({
    challengeId: started.challengeId,
    credential: fakeCredential(
      `cred-${handle}`,
      backend.passkeys.lastChallenge(),
    ),
  });
}

/** A venue with an open session where `player` wears V-01. */
async function sessionWith(
  backend: Backend,
  staffToken: string,
  player: { badgeKey: string; player: { id: string } },
) {
  await backend.service.staffClaim(staffToken, FIRST_VENUE_SLUG, {
    code: BOOTSTRAP,
  });
  const venue = await backend.service.venue(staffToken, FIRST_VENUE_SLUG);
  const opened = await backend.service.openSession(
    staffToken,
    FIRST_VENUE_SLUG,
    {
      mapId: venue.maps[0].id,
    },
  );
  await backend.service.checkIn(staffToken, opened.session.id, {
    badge: await badgeToken(player.badgeKey, player.player.id, new Date()),
    gear: 'V-01',
  });
  return { venue, sessionId: opened.session.id };
}

afterEach(() => vi.unstubAllGlobals());

describe('a match at the counter', () => {
  it('plays, skips to the end and is saved for its players', async () => {
    const backend = setupTeam();
    const session = TestBed.inject(BarqSession);
    const player = await phoneSignUp(backend, 'rayen_9');
    await session.signUp({
      handle: 'boss_1',
      displayName: 'Boss',
      birthYear: 1990,
      language: 'en',
      country: 'TN',
    });
    await sessionWith(backend, session.session()?.token ?? '', player);
    await session.refresh();

    const harness = await RouterTestingHarness.create('/counter');
    await settle(harness, 12);
    expect(text(harness)).toContain('Play a match');
    button(harness, 'Start the match')?.click();
    await settle(harness);
    expect(text(harness)).toContain('Live');
    expect(
      harness.routeNativeElement?.querySelector('lt-arena-map svg'),
    ).not.toBeNull();
    button(harness, 'Skip to the end')?.click();
    await settle(harness, 16);
    expect(text(harness)).toContain('Match saved.');

    const games = await backend.service.myMatches(player.token);
    expect(games).toHaveLength(1);
  });
});

/** Nour, signed in on this phone, with one saved team match. */
async function nourWithAGame() {
  const backend = setupBarq();
  const session = TestBed.inject(BarqSession);
  await session.signUp({
    handle: 'nour_7',
    displayName: 'Nour',
    birthYear: 2001,
    language: 'en',
    country: 'TN',
  });
  const me = session.session();
  if (!me) throw new Error('signed out');
  const boss = await phoneSignUp(backend, 'boss_1');
  const { venue, sessionId } = await sessionWith(backend, boss.token, me);

  const vest = venue.gear.find((g) => g.label === 'V-01')?.id ?? null;
  const slots = teamsFor('team-deathmatch', 4).map((team, i) => ({
    team,
    weapon: 'rifle' as const,
    gearId: i === 0 ? vest : null,
    label: `Bot ${i + 1}`,
  }));
  const arena = { widthM: 30, lengthM: 20, measured: false };
  const log = simulate({
    mode: 'team-deathmatch',
    durationS: 120,
    seed: 9,
    arena,
    slots,
  });
  const saved = await backend.service.uploadMatch(boss.token, sessionId, {
    mode: log.mode,
    startedAt: new Date(Date.now() + 1000).toISOString(),
    durationS: 120,
    seed: 9,
    simulated: true,
    arena,
    slots: log.slots,
    summary: summarize(log),
  });
  return { backend, boss, saved };
}

describe('my games', () => {
  it('shows the career, the list, and a game with my heat map', async () => {
    const { saved } = await nourWithAGame();
    const harness = await RouterTestingHarness.create('/games');
    await settle(harness);
    expect(text(harness)).toContain('Career');
    expect(text(harness)).toContain('Team match');

    await harness.navigateByUrl(`/games/${saved.matchId}`);
    await settle(harness);
    const page = text(harness);
    // How it ended comes first, then everyone, then all the numbers.
    expect(
      harness.routeNativeElement?.querySelector('h1')?.textContent,
    ).toMatch(/You won|You lost|A draw/);
    expect(button(harness, 'Share my result')).toBeDefined();
    expect(page).toContain('All my numbers');
    expect(page).toContain('@nour_7 (you)');
    expect(page).toContain('Bot 2 (bot)');
    // The sign is +, minus (U+2212) or plus-minus (U+00B1).
    const signs = `+${String.fromCharCode(0x2212)}${String.fromCharCode(0xb1)}`;
    expect(page).toMatch(new RegExp(`Skill [${signs}][0-9]+`));
    const map = harness.routeNativeElement?.querySelector('lt-arena-map svg');
    expect(map?.getAttribute('aria-label')).toMatch(
      /^You spent \d+ % of the game in the /,
    );
  });
});

describe('before the heat map opens', () => {
  it('shows the game and how far I walked, not where', async () => {
    const { backend, boss, saved } = await nourWithAGame();
    await backend.service.setLaunch(boss.token, FIRST_VENUE_SLUG, {
      features: [],
    });
    const harness = await RouterTestingHarness.create(
      `/games/${saved.matchId}`,
    );
    await settle(harness, 12);
    const page = text(harness);
    expect(page).toContain('All my numbers');
    expect(page).toContain('Distance');
    expect(page).not.toContain('Where you went');
    expect(page).not.toMatch(/% of the game in the/);
  });
});

describe('progress and the leaderboard', () => {
  it('shows my level, card, challenges and badges', async () => {
    await nourWithAGame();
    const harness = await RouterTestingHarness.create('/progress');
    await settle(harness);
    const page = text(harness);
    expect(page).toContain('Level ');
    expect(page).toContain('Player card');
    expect(page).toContain('This week’s challenges');
    expect(page).toMatch(/[0-9]+ of 20 earned/);
    const firstGame = [
      ...(harness.routeNativeElement?.querySelectorAll('.badge') ?? []),
    ].find((b) => b.textContent?.includes('First game'));
    expect(firstGame?.classList.contains('locked')).toBe(false);
    expect(
      harness.routeNativeElement?.querySelectorAll('ah-progress-bar').length,
    ).toBe(4);
  });

  it('ranks me this week and switches to the whole country', async () => {
    await nourWithAGame();
    const harness = await RouterTestingHarness.create('/leaderboard');
    await settle(harness);
    expect(text(harness)).toContain('@nour_7 (you)');
    expect(text(harness)).toContain('start again every Monday');
    button(harness, 'Whole country')?.click();
    button(harness, 'All time')?.click();
    await settle(harness);
    expect(text(harness)).toContain('@nour_7 (you)');
    expect(text(harness)).not.toContain('start again every Monday');
  });
});
