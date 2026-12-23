import { inject, Injectable } from '@angular/core';
import { deviceOf, HERE_EVERY_MS } from '@ah/products/gabes/domain';
import { ParkSession } from './park-session';
import { PARK_REMOTE } from './park-remote.token';

/**
 * Who is on now (ADR-0055): while the app is open and in front, it tells
 * the server every two minutes that its person is there, with the kind of
 * device. Nothing else: not the page, not where. Only with a real server;
 * the demo has nobody else to show.
 */
@Injectable({ providedIn: 'root' })
export class Presence {
  private readonly remote = inject(PARK_REMOTE);
  private readonly session = inject(ParkSession);
  private started = false;
  private last = 0;

  keep(): void {
    if (this.started || !this.session.enabled) return;
    this.started = true;
    const tick = () => void this.say();
    setInterval(tick, HERE_EVERY_MS);
    globalThis.document?.addEventListener('visibilitychange', tick);
    globalThis.addEventListener?.('online', tick);
    tick();
  }

  private async say(): Promise<void> {
    if (globalThis.document?.visibilityState === 'hidden') return;
    if (globalThis.navigator?.onLine === false) return;
    await this.session.start();
    if (!this.session.ready()) return;
    const now = Date.now();
    // A quick switch back to the tab doesn't need another word.
    if (now - this.last < HERE_EVERY_MS / 2) return;
    this.last = now;
    await this.remote.iAmHere(deviceOf(globalThis.navigator?.userAgent ?? ''));
  }
}
