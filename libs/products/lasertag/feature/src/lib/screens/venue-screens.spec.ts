import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  badgeToken,
  FIRST_VENUE_SLUG,
  type LobbyMessage,
  simulate,
  summarize,
  teamsFor,
} from '@ah/products/lasertag/domain';
import { fakeCredential } from '@ah/products/lasertag/server/testing';
import { BarqSession } from '../state/barq-session';
import { LobbyLink } from '../state/lobby-link';
import { LOBBY_NAME } from '../state/lobby-name';
import { VenueToday } from '../state/venue-today';
import {
  BOOTSTRAP,
  fakeBackend,
  setupBarq,
  setupTeam,
} from '../testing/fake-backend';

type Backend = ReturnType<typeof fakeBackend>;

async function settle(harness: RouterTestingHarness, rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

const ISOLATES = new RegExp(
  `[${String.fromCharCode(0x2066)}-${String.fromCharCode(0x2069)}]`,
  'g',
);
const text = (harness: RouterTestingHarness) =>
  (harness.routeNativeElement?.textContent ?? '')
    .replace(ISOLATES, '')
    .replace(/\s+/g, ' ');

const button = (harness: RouterTestingHarness, name: string) =>
  [...(harness.routeNativeElement?.querySelectorAll('button, a') ?? [])].find(
    (b) => b.textContent?.replace(ISOLATES, '').trim() === name,
  ) as HTMLElement | undefined;

function type(harness: RouterTestingHarness, selector: string, value: string) {
  const field = harness.routeNativeElement?.querySelector(
    selector,
  ) as HTMLInputElement | null;
  if (!field) throw new Error(`No field ${selector}`);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  harness.fixture.detectChanges();
}

async function phoneSignUp(backend: Backend, handle: string) {
  const started = await backend.service.signupStart({
    handle,
    displayName: handle,
    birthYear: 1990,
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

async function signedIn(handle: string) {
  const backend = setupBarq();
  const session = TestBed.inject(BarqSession);
  await session.signUp({
    handle,
    displayName: handle,
    birthYear: 1985,
    language: 'en',
    country: 'TN',
  });
  return { backend, session };
}

afterEach(() => vi.unstubAllGlobals());

describe('family', () => {
  it('makes a child account with consent, shows its badge and a phone code', async () => {
    await signedIn('mama_1');
    const harness = await RouterTestingHarness.create('/family');
    await settle(harness);
    expect(text(harness)).toContain('No child accounts yet.');
    type(harness, '#child-handle', 'yassine_10');
    type(harness, '#child-name', 'Yassine');
    type(harness, '#child-year', '2016');
    expect(button(harness, 'Make the account')?.hasAttribute('disabled')).toBe(
      true,
    );
    const consent = harness.routeNativeElement?.querySelector<HTMLInputElement>(
      'fieldset input[type=checkbox]',
    );
    consent?.click();
    harness.fixture.detectChanges();
    button(harness, 'Make the account')?.click();
    await settle(harness, 12);
    expect(text(harness)).toContain('@yassine_10');
    expect(text(harness)).toContain('Level 1');

    button(harness, 'Show their badge')?.click();
    await settle(harness);
    expect(
      harness.routeNativeElement?.querySelector('lt-live-badge lt-qr-code'),
    ).not.toBeNull();
    button(harness, 'A code for their phone')?.click();
    await settle(harness);
    expect(text(harness)).toMatch(/type [0-9A-Z]{5}-[0-9A-Z]{5} before/);
  });
});

describe('the recap', () => {
  it('tells my game in words on the game page', async () => {
    const { backend, session } = await signedIn('nour_7');
    const me = session.session();
    if (!me) throw new Error('signed out');
    const boss = await phoneSignUp(backend, 'boss_1');
    await backend.service.staffClaim(boss.token, FIRST_VENUE_SLUG, {
      code: BOOTSTRAP,
    });
    const venue = await backend.service.venue(boss.token, FIRST_VENUE_SLUG);
    const opened = await backend.service.openSession(
      boss.token,
      FIRST_VENUE_SLUG,
      {
        mapId: venue.maps[0].id,
      },
    );
    await backend.service.checkIn(boss.token, opened.session.id, {
      badge: await badgeToken(me.badgeKey, me.player.id, new Date()),
      gear: 'V-01',
    });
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
    const saved = await backend.service.uploadMatch(
      boss.token,
      opened.session.id,
      {
        mode: log.mode,
        startedAt: new Date(Date.now() + 1000).toISOString(),
        durationS: 120,
        seed: 9,
        simulated: true,
        arena,
        slots: log.slots,
        summary: summarize(log),
      },
    );
    const harness = await RouterTestingHarness.create(
      `/games/${saved.matchId}`,
    );
    await settle(harness);
    const recap =
      harness.routeNativeElement?.querySelector('lt-match-recap')
        ?.textContent ?? '';
    expect(recap).toContain('Your recap');
    // What the page says above it, big, isn't said again.
    expect(recap).not.toMatch(/You (won|finished)|A tough one|A draw/);
    expect(recap).not.toContain('Up for the rematch?');
    expect(
      harness.routeNativeElement?.querySelector('h1')?.textContent,
    ).toMatch(/You won|You lost|A draw/);
    // No assistant configured in tests: no AI button.
    expect(button(harness, 'Tell it like a commentator')).toBeUndefined();
  });
});

describe('the lobby screen', () => {
  it('shows what the counter sends: next game, live calls, the result', async () => {
    setupTeam();
    // Its own channel: BroadcastChannel reaches other test files' workers.
    const name = `lobby-test-${Math.random()}`;
    TestBed.overrideProvider(LOBBY_NAME, { useValue: name });
    const harness = await RouterTestingHarness.create('/lobby');
    await settle(harness);
    expect(text(harness)).toContain('BARQ lobby');
    const counter = new BroadcastChannel(name);
    const send = async (m: LobbyMessage) => {
      counter.postMessage(m);
      await new Promise((resolve) => setTimeout(resolve, 20));
      await settle(harness, 3);
    };
    await send({
      type: 'live',
      mode: 'free-for-all',
      clockS: 65,
      endS: 300,
      board: [{ slot: 0, name: 'Nour', team: 'solo', tags: 3 }],
      teamScores: {},
      feed: [{ t: 60_000, shooter: 'Nour', victim: 'Bot 2' }],
      call: { kind: 'streak', name: 'Nour', count: 3 },
    });
    expect(text(harness)).toContain('Nour: 3 in a row!');
    expect(text(harness)).toContain('1:05 / 5:00');
    await send({
      type: 'result',
      mode: 'free-for-all',
      winner: 'slot:0',
      board: [{ slot: 0, name: 'Nour', team: 'solo', tags: 3 }],
      mvp: 'Nour',
    });
    expect(text(harness)).toContain('Nour wins');
    expect(text(harness)).toContain('MVP: Nour');
    // No sign-in and no app frame on the TV.
    expect(document.querySelector('lt-app-frame')).toBeNull();
    counter.close();
  });

  it('wears the arena’s theme as soon as the counter knows it', async () => {
    // A day without a theme of its own.
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2027-05-01T10:00:00Z'),
    });
    setupTeam();
    TestBed.overrideProvider(LOBBY_NAME, {
      useValue: `lobby-test-${Math.random()}`,
    });
    const venue = TestBed.inject(VenueToday);
    venue.view.set({ launch: null, theme: null, next: null });
    const harness = await RouterTestingHarness.create('/lobby');
    const tv = harness.routeNativeElement;
    const wears = (look: string | undefined, name: string) =>
      vi.waitFor(() => {
        TestBed.tick();
        harness.detectChanges();
        expect(tv?.dataset['look']).toBe(look);
        expect(tv?.querySelector('.theme')?.textContent?.trim() ?? '').toBe(
          name,
        );
      });
    TestBed.inject(LobbyLink).send({ type: 'idle', next: null });
    await wears(undefined, '');
    venue.view.set({ launch: null, theme: 'circus', next: null });
    await wears('circus', 'Circus');
    // Halloween night, and the arena’s own theme came off.
    vi.setSystemTime(new Date('2027-10-31T18:00:00Z'));
    venue.view.set({ launch: null, theme: null, next: null });
    await wears('halloween', 'Halloween is on');
    vi.useRealTimers();
  });
});
