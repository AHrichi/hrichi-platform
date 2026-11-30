import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { CheckOutbox, type OutboxRow } from '@ah/products/gabes/data-access';
import type { CheckEvent } from '@ah/products/gabes/domain';
import { PARK_DATABASE, PARK_REMOTE } from './park-remote.token';

/** How often to retry while something waits, ms. */
const RETRY_MS = 30_000;

/**
 * Keeps the phone's outbox moving (review §3.2): sends after every save,
 * when the network comes back, when the app opens, and every 30 s while
 * anything waits. Background Sync isn't on iOS, so the app does it itself.
 */
@Injectable({ providedIn: 'root' })
export class CheckSync {
  private readonly outbox = new CheckOutbox(
    inject(PARK_DATABASE),
    inject(PARK_REMOTE),
  );
  private readonly sentListeners: (() => void)[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  /** Checks not yet on the server (pending or refused), oldest first. */
  readonly waiting = signal<readonly OutboxRow[]>([]);

  constructor() {
    const onOnline = () => void this.flush();
    globalThis.addEventListener?.('online', onOnline);
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      globalThis.removeEventListener?.('online', onOnline);
      this.stopTimer();
    });
  }

  /** Called once when the app opens. */
  async start(): Promise<void> {
    await this.flush();
  }

  /** Saves on the phone first, then tries to send. */
  async save(check: CheckEvent): Promise<void> {
    await this.outbox.save(check);
    await this.refresh();
    void this.flush();
  }

  /**
   * Never throws: a check that can't go now stays saved and waits for the
   * next try. Only a broken phone database (storage full or blocked) ends
   * up here, and the waiting list still shows what is stuck.
   */
  async flush(): Promise<void> {
    if (this.destroyed) return;
    try {
      const result = await this.outbox.flush();
      await this.refresh();
      if (result.sent > 0) {
        for (const listener of this.sentListeners) listener();
      }
    } catch (error) {
      if (!this.destroyed) console.error('Check sync failed', error);
    }
  }

  /** Runs after any check reaches the server, so the board reloads. */
  whenSent(listener: () => void): void {
    this.sentListeners.push(listener);
  }

  private async refresh(): Promise<void> {
    const rows = await this.outbox.waiting();
    this.waiting.set(rows);
    if (rows.some((r) => r.status === 'pending')) this.startTimer();
    else this.stopTimer();
  }

  private startTimer(): void {
    this.timer ??= setInterval(() => void this.flush(), RETRY_MS);
  }

  private stopTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }
}
