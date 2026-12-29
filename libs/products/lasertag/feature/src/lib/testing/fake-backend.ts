import {
  type EnvironmentProviders,
  type Provider,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import {
  type KeyValueStore,
  type PasskeyDevice,
  PasskeyError,
} from '@ah/products/lasertag/data-access';
import {
  createService,
  MemoryRepository,
  type MemorySeed,
  type PushSender,
  WORKING_VENUE_SEED,
} from '@ah/products/lasertag/server';
import {
  fakeCredential,
  fakePasskeys,
  inMemoryFetch,
} from '@ah/products/lasertag/server/testing';
import { SiteConfigService } from '@ah/shared/site-config';
import { LiveRooms } from '../demo/live-rooms';
import { LASERTAG_ROUTES, providePlayersApp } from '../lasertag.routes';
import { LEAVE_FOR } from '../state/barq-app';
import {
  BarqSession,
  OPEN_SOCKET,
  PASSKEYS,
  SESSION_STORAGE,
} from '../state/barq-session';
import { PUSH_DEVICE } from '../state/push-device';
import { provideTeamApp, TEAM_APP_ROUTES } from '../team-app.routes';
import { FakePhone } from './fake-phone';

export const BOOTSTRAP = 'test-warehouse-claim';
const BASE = 'http://edge.test';

/**
 * The real service in memory behind `fetch`, as lasertag-edge would answer,
 * and a passkey device that echoes the server's challenge. Screens run
 * against the same rules as production, without a network or a browser
 * authenticator. Its kits work, unless `venue` says otherwise.
 */
export function fakeBackend(
  now?: () => Date,
  push: PushSender | null = null,
  venue = WORKING_VENUE_SEED,
) {
  const passkeys = fakePasskeys();
  const service = createService({
    repo: new MemoryRepository(venue),
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: BOOTSTRAP,
    now,
    push,
  });
  let credentialCount = 0;
  const device: PasskeyDevice & { cancelNext: boolean } = {
    cancelNext: false,
    supported: () => true,
    async create() {
      if (device.cancelNext) {
        device.cancelNext = false;
        throw new PasskeyError('cancelled');
      }
      credentialCount += 1;
      return fakeCredential(
        `cred-${credentialCount}`,
        passkeys.lastChallenge(),
      );
    },
    async get() {
      return fakeCredential('cred-1', passkeys.lastChallenge());
    },
  };
  const memory = new Map<string, string>();
  const storage: KeyValueStore = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
    removeItem: (key) => void memory.delete(key),
  };
  return {
    service,
    passkeys,
    device,
    fetcher: inMemoryFetch(service),
    rooms: new LiveRooms(),
    storage,
  };
}

interface Setup {
  readonly push?: PushSender;
  readonly phone?: FakePhone;
  readonly venue?: MemorySeed;
}

/**
 * TestBed with the players' app, the fake backend and a site config naming
 * it. `push` lets news reach phones; `phone` is what this one can do;
 * `venue` is what the venue starts with. `left` lists the addresses the app
 * left for.
 */
export const setupBarq = (now?: () => Date, more: Setup = {}) =>
  setup(now, more, [provideRouter(LASERTAG_ROUTES), providePlayersApp()]);

/** The same, with the team's app (ADR-0072). */
export const setupTeam = (now?: () => Date, more: Setup = {}) =>
  setup(now, more, [provideRouter(TEAM_APP_ROUTES), provideTeamApp()]);

function setup(
  now: (() => Date) | undefined,
  { push, phone = new FakePhone(), venue }: Setup,
  app: (Provider | EnvironmentProviders)[],
) {
  const left: string[] = [];
  const backend = fakeBackend(now, push, venue);
  vi.stubGlobal('fetch', backend.fetcher);
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      ...app,
      { provide: LEAVE_FOR, useValue: (to: string) => left.push(to) },
      { provide: PASSKEYS, useValue: backend.device },
      { provide: SESSION_STORAGE, useValue: backend.storage },
      { provide: PUSH_DEVICE, useValue: phone },
      {
        provide: OPEN_SOCKET,
        useValue: (url: string) => backend.rooms.open(url),
      },
      {
        provide: SiteConfigService,
        useValue: { load: async () => ({ lasertagUrl: BASE }) },
      },
    ],
  });
  return { ...backend, phone, left };
}

/** Someone new, signed in on this phone; their token. */
export async function signUpHere(
  handle: string,
  displayName = handle,
): Promise<string> {
  const session = TestBed.inject(BarqSession);
  await session.signUp({
    handle,
    displayName,
    birthYear: 1990,
    language: 'en',
    country: 'TN',
  });
  return session.session()?.token ?? '';
}

/** The team's app, with the venue's manager signed in on this phone. */
export async function asManager(...how: Parameters<typeof setupTeam>) {
  const backend = setupTeam(...how);
  const token = await signUpHere('boss_1', 'Boss');
  await backend.service.staffClaim(token, FIRST_VENUE_SLUG, {
    code: BOOTSTRAP,
  });
  await TestBed.inject(BarqSession).refresh();
  return { ...backend, token };
}
