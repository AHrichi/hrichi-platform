import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import type { KeyValueStore } from '@ah/products/lasertag/data-access';
import { accountLang, BarqI18n } from '../i18n/barq-i18n';
import { BARQ_APP } from '../state/barq-app';
import { BarqSession } from '../state/barq-session';
import type { DemoVenue } from './demo-venue';

/** Remembers, for this tab only, that the demo is open. */
export const DEMO_STORAGE = new InjectionToken<KeyValueStore | null>(
  'BARQ demo storage',
  {
    providedIn: 'root',
    factory: () => {
      try {
        return globalThis.sessionStorage ?? null;
      } catch {
        return null;
      }
    },
  },
);

const KEY = 'barq.demo.v1';

/**
 * The demo (ADR-0069): a made-up venue that runs in this page on the real
 * service, so it follows the real rules and sends nothing. Each app shows
 * its own side of it (ADR-0072), in its own page: what the player books
 * doesn't show at the manager's counter. A reload starts it afresh.
 */
@Injectable({ providedIn: 'root' })
export class DemoMode {
  private readonly session = inject(BarqSession);
  private readonly i18n = inject(BarqI18n);
  private readonly storage = inject(DEMO_STORAGE);
  private readonly as = inject(BARQ_APP).demo;
  private venue?: Promise<DemoVenue>;

  readonly starting = signal(false);
  readonly failed = signal(false);

  async start(): Promise<boolean> {
    this.starting.set(true);
    this.failed.set(false);
    try {
      this.venue ??= import('./demo-venue').then((m) =>
        m.buildDemoVenue(accountLang(this.i18n.lang())),
      );
      this.session.enterDemo((await this.venue).side(this.as));
      this.remember(true);
      return true;
    } catch {
      this.venue = undefined;
      this.failed.set(true);
      this.remember(false);
      return false;
    } finally {
      this.starting.set(false);
    }
  }

  leave(): void {
    this.remember(false);
    this.venue = undefined;
    this.session.leaveDemo();
  }

  /** Whether this tab was in the demo before a reload. */
  remembered(): boolean {
    try {
      return this.storage?.getItem(KEY) === this.as;
    } catch {
      return false;
    }
  }

  private remember(open: boolean): void {
    try {
      if (open) this.storage?.setItem(KEY, this.as);
      else this.storage?.removeItem(KEY);
    } catch {
      // Blocked storage: a reload just leaves the demo.
    }
  }
}

/** After a reload inside the demo, starts it again before any screen. */
export const resumeDemo: CanActivateFn = () => {
  const mode = inject(DemoMode);
  return mode.remembered() && !inject(BarqSession).demo()
    ? mode.start().then(() => true)
    : true;
};
