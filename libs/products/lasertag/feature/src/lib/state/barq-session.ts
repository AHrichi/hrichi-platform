import {
  computed,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import {
  ApiError,
  browserPasskeys,
  clearSession,
  type KeyValueStore,
  LasertagApi,
  loadSession,
  type PasskeyDevice,
  PasskeyError,
  saveSession,
  type StoredSession,
} from '@ah/products/lasertag/data-access';
import type {
  ErrorDetail,
  GuestView,
  SignedIn,
  SignupStart,
} from '@ah/products/lasertag/domain';
import { SiteConfigService } from '@ah/shared/site-config';

/** The browser's passkeys; tests provide a fake. */
export const PASSKEYS = new InjectionToken<PasskeyDevice>('BARQ passkeys', {
  providedIn: 'root',
  factory: () => browserPasskeys,
});

/** Where the session is kept; `localStorage` when there is one. */
export const SESSION_STORAGE = new InjectionToken<KeyValueStore>(
  'BARQ session storage',
  {
    providedIn: 'root',
    factory: () => {
      try {
        if (globalThis.localStorage) return globalThis.localStorage;
      } catch {
        // Blocked storage: keep the session for this visit only.
      }
      const memory = new Map<string, string>();
      return {
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, value) => void memory.set(key, value),
        removeItem: (key) => void memory.delete(key),
      };
    },
  },
);

/** Opens a live board's socket; tests and the demo answer from memory. */
export const OPEN_SOCKET = new InjectionToken<(url: string) => WebSocket>(
  'BARQ live socket',
  { providedIn: 'root', factory: () => (url) => new WebSocket(url) },
);

export type DemoRole = 'player' | 'manager';

/** A made-up venue running inside this page, and who is signed in to it. */
export interface DemoSide {
  readonly as: DemoRole;
  readonly signed: SignedIn;
  readonly fetch: typeof fetch;
  readonly openSocket: (url: string) => WebSocket;
  /** A made-up player's badge right now, to try the counter's scan with. */
  readonly tryBadge: () => Promise<string>;
}

/** Never called: the demo's `fetch` answers before any network. */
const DEMO_URL = 'https://demo.invalid';

/** A failure as the screens show it: a copy key and, maybe, a detail. */
export interface Problem {
  readonly code: string;
  readonly detail?: ErrorDetail;
}

export function problemOf(error: unknown): Problem {
  if (error instanceof ApiError) {
    return {
      code: error.code,
      ...(error.detail ? { detail: error.detail } : {}),
    };
  }
  if (error instanceof PasskeyError) return { code: error.reason };
  return { code: 'generic' };
}

/**
 * The signed-in player on this device: sign-up, sign-in and recovery with a
 * passkey, then the session and badge key kept locally, so the badge works
 * offline. Every call to the server goes through `api()`.
 */
@Injectable({ providedIn: 'root' })
export class BarqSession {
  private readonly config = inject(SiteConfigService);
  private readonly passkeys = inject(PASSKEYS);
  private readonly storage = inject(SESSION_STORAGE);

  private readonly openLive = inject(OPEN_SOCKET);

  readonly session = signal<StoredSession | null>(loadSession(this.storage));
  /** Set while the demo runs; the real session waits in storage. */
  readonly demo = signal<DemoSide | null>(null);
  readonly player = computed(() => this.session()?.player ?? null);
  readonly staffVenues = computed(() => this.player()?.staff ?? []);
  readonly passkeysSupported = this.passkeys.supported();
  /** False when site-config.json names no BARQ service. */
  readonly serviceOn = signal(true);

  private apiPromise?: Promise<LasertagApi>;
  private demoApi?: Promise<LasertagApi>;

  /** The server's client: BARQ's service, or the demo's while it runs. */
  api(): Promise<LasertagApi> {
    if (this.demoApi) return this.demoApi;
    this.apiPromise ??= this.config.load().then((config) => {
      this.serviceOn.set(config.lasertagUrl !== null);
      return new LasertagApi({
        baseUrl: config.lasertagUrl,
        token: () => this.session()?.token ?? null,
      });
    });
    return this.apiPromise;
  }

  /** A live board's socket: a real one, or the demo's room in this page. */
  socket(url: string): WebSocket {
    return this.demo()?.openSocket(url) ?? this.openLive(url);
  }

  /**
   * Signs in to the made-up venue. Nothing of it is stored, and the real
   * session, if there is one, stays as it was until the demo ends.
   */
  enterDemo(side: DemoSide): void {
    this.demoApi = Promise.resolve(
      new LasertagApi({
        baseUrl: DEMO_URL,
        token: () => this.session()?.token ?? null,
        fetch: side.fetch,
      }),
    );
    this.demo.set(side);
    this.serviceOn.set(true);
    this.session.set({ ...side.signed });
  }

  /** Back to the real session, or to being signed out. */
  leaveDemo(): void {
    if (!this.demo()) return;
    this.demoApi = undefined;
    this.demo.set(null);
    this.session.set(loadSession(this.storage));
    // Read again whether the real service is on, for the banner.
    this.apiPromise = undefined;
    void this.api();
  }

  private keep(signed: SignedIn): void {
    this.session.set(
      this.demo() ? { ...signed } : saveSession(this.storage, signed),
    );
  }

  async signUp(input: SignupStart): Promise<void> {
    const api = await this.api();
    const started = await api.signupStart(input);
    const credential = await this.passkeys.create(started.options);
    this.keep(await api.signupFinish(started.challengeId, credential));
  }

  async signIn(): Promise<void> {
    const api = await this.api();
    const started = await api.signinStart();
    const credential = await this.passkeys.get(started.options);
    this.keep(await api.signinFinish(started.challengeId, credential));
  }

  async recover(code: string): Promise<void> {
    const api = await this.api();
    const started = await api.recoveryStart(code);
    const credential = await this.passkeys.create(started.options);
    this.keep(await api.recoveryFinish(started.challengeId, credential));
  }

  /**
   * The player and their staff roles, fresh from the server: someone may have
   * joined or left the team on another device since they signed in here.
   */
  async refresh(): Promise<void> {
    const current = this.session();
    if (!current) return;
    // Signed out, or in the demo, before the answer came: it's about someone
    // who isn't here any more, and must not bring them back.
    const gone = () => this.session()?.token !== current.token;
    try {
      const me = await (await this.api()).me();
      if (gone()) return;
      this.keep({ ...current, player: me.player, badgeKey: me.badgeKey });
    } catch (error) {
      if (gone()) return;
      // A session the server no longer accepts ends here; offline keeps it.
      if (error instanceof ApiError && error.code === 'UNAUTHORIZED') {
        this.signOut();
      }
    }
  }

  async claimGuest(code: string): Promise<GuestView> {
    return (await this.api()).claimGuest(code);
  }

  signOut(): void {
    if (this.demo()) {
      this.leaveDemo();
      return;
    }
    clearSession(this.storage);
    this.session.set(null);
  }
}
