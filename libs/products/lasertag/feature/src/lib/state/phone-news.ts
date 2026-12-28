import { inject, Injectable, signal } from '@angular/core';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { BarqSession, SESSION_STORAGE } from './barq-session';
import { keepPhoneFlag, phoneFlag } from './phone-flag';
import { PUSH_DEVICE } from './push-device';

/**
 * Where news on this phone stands:
 * - `on` / `off`;
 * - `blocked`: refused in the browser's or the phone's settings;
 * - `install-first`: an iPhone only tells apps on its Home Screen;
 * - `unsupported`: this browser, or this copy of the app, can't;
 * - `demo`: the made-up venue rings no phone, and asks for nothing.
 */
export type PhoneState =
  | 'checking'
  | 'on'
  | 'off'
  | 'blocked'
  | 'install-first'
  | 'unsupported'
  | 'demo';

const DAY_MS = 86_400_000;
/** Signing out doesn't wait for a server that doesn't answer. */
const GOODBYE_MS = 3_000;

/**
 * The venue's news on this phone, also with the app closed (ADR-0070). The
 * browser holds the address, the server knows whose it is, and this keeps
 * the two in step.
 */
@Injectable({ providedIn: 'root' })
export class PhoneNews {
  private readonly session = inject(BarqSession);
  private readonly storage = inject(SESSION_STORAGE);
  private readonly push = inject(PUSH_DEVICE);

  readonly state = signal<PhoneState>('checking');
  readonly busy = signal(false);
  readonly failed = signal(false);

  /** Reads where this phone stands; asks the reader nothing. */
  async check(): Promise<void> {
    this.failed.set(false);
    if (this.session.demo()) return this.state.set('demo');
    const support = this.push.support();
    if (support === 'install-first') return this.state.set('install-first');
    if (support !== 'ready' || !(await this.push.registration())) {
      return this.state.set('unsupported');
    }
    const address = await this.push.current().catch(() => null);
    const mine =
      phoneFlag(this.storage)?.playerId === this.session.player()?.id;
    if (address && mine) this.state.set('on');
    else if (this.push.permission() === 'denied') this.state.set('blocked');
    else this.state.set('off');
  }

  /**
   * Lets the phone ask its question, then tells the server where to ring.
   * `key` was read before the tap: Safari only asks within one.
   */
  async turnOn(key: string): Promise<void> {
    await this.run(async () => {
      let address;
      try {
        address = await this.push.subscribe(key);
      } catch (error) {
        const permission = this.push.permission();
        if (permission === 'denied') return this.state.set('blocked');
        // The question was closed without an answer: nothing went wrong.
        if (permission !== 'granted') return;
        throw error;
      }
      try {
        await (await this.session.api()).pushOn(address);
      } catch (error) {
        await this.push.unsubscribe();
        throw error;
      }
      this.remember();
      this.state.set('on');
    });
  }

  async turnOff(): Promise<void> {
    await this.run(async () => {
      const address = await this.push.current();
      // The server first: if it can't be told, the phone stays as it was.
      if (address) await (await this.session.api()).pushOff(address.endpoint);
      await this.push.unsubscribe();
      keepPhoneFlag(this.storage, null);
      this.state.set('off');
    });
  }

  /**
   * Once a day, when the app opens on a phone that rings: tells the server
   * again. A browser may change its address by itself, and the server its
   * key; this catches both before the next evening is announced.
   */
  async keepUp(now = Date.now()): Promise<void> {
    const flag = phoneFlag(this.storage);
    const player = this.session.player();
    if (!flag || this.session.demo() || flag.playerId !== player?.id) return;
    if (now - flag.at < DAY_MS || this.push.permission() !== 'granted') return;
    try {
      const api = await this.session.api();
      const { pushKey } = await api.events(FIRST_VENUE_SLUG);
      if (!pushKey) return;
      await api.pushOn(await this.push.subscribe(pushKey));
      this.remember(now);
    } catch {
      // No connection, or the browser is busy: tomorrow does.
    }
  }

  /** Before signing out: a phone nobody is signed in on hears nothing. */
  async forget(): Promise<void> {
    if (this.session.demo() || !phoneFlag(this.storage)) return;
    const told = (async () => {
      const address = await this.push.current();
      if (address) await (await this.session.api()).pushOff(address.endpoint);
    })().catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      told,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, GOODBYE_MS);
      }),
    ]);
    clearTimeout(timer);
    // Even if the server wasn't told: its next message finds it gone.
    await this.push.unsubscribe().catch(() => null);
    keepPhoneFlag(this.storage, null);
    this.state.set('checking');
  }

  private remember(at = Date.now()): void {
    const playerId = this.session.player()?.id;
    if (playerId) keepPhoneFlag(this.storage, { playerId, at });
  }

  private async run(work: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    try {
      await work();
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
