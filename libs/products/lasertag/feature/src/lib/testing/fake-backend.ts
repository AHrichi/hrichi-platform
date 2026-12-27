import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  type KeyValueStore,
  type PasskeyDevice,
  PasskeyError,
} from '@ah/products/lasertag/data-access';
import { createService, MemoryRepository } from '@ah/products/lasertag/server';
import {
  fakeCredential,
  fakePasskeys,
  inMemoryFetch,
} from '@ah/products/lasertag/server/testing';
import { SiteConfigService } from '@ah/shared/site-config';
import { LiveRooms } from '../demo/live-rooms';
import { LASERTAG_ROUTES } from '../lasertag.routes';
import { OPEN_SOCKET, PASSKEYS, SESSION_STORAGE } from '../state/barq-session';

export const BOOTSTRAP = 'test-warehouse-claim';
const BASE = 'http://edge.test';

/**
 * The real service in memory behind `fetch`, as lasertag-edge would answer,
 * and a passkey device that echoes the server's challenge. Screens run
 * against the same rules as production, without a network or a browser
 * authenticator.
 */
export function fakeBackend(now?: () => Date) {
  const passkeys = fakePasskeys();
  const service = createService({
    repo: new MemoryRepository(),
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: BOOTSTRAP,
    now,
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

/** TestBed with BARQ's routes, the fake backend and a site config naming it. */
export function setupBarq(now?: () => Date) {
  const backend = fakeBackend(now);
  vi.stubGlobal('fetch', backend.fetcher);
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter(LASERTAG_ROUTES),
      { provide: PASSKEYS, useValue: backend.device },
      { provide: SESSION_STORAGE, useValue: backend.storage },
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
  return backend;
}
