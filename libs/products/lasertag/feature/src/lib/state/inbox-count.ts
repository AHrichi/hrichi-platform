import { Injectable, inject, signal } from '@angular/core';
import { BarqSession } from './barq-session';

/**
 * The inbox's unread count for the nav, refreshed on navigation at most
 * once a minute: a cheap read, no push and no polling in the background.
 */
@Injectable({ providedIn: 'root' })
export class InboxCount {
  private readonly session = inject(BarqSession);
  private last = 0;
  readonly unread = signal(0);

  async refresh(force = false): Promise<void> {
    if (!this.session.player()) {
      this.unread.set(0);
      return;
    }
    const now = Date.now();
    if (!force && now - this.last < 60_000) return;
    this.last = now;
    try {
      const api = await this.session.api();
      this.unread.set((await api.inbox()).unread);
    } catch {
      // The count is a hint; the inbox page shows the real thing.
    }
  }
}
