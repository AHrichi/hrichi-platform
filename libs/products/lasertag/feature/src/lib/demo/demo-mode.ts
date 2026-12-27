import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import type { KeyValueStore } from '@ah/products/lasertag/data-access';
import { BarqI18n } from '../i18n/barq-i18n';
import { BarqSession, type DemoRole } from '../state/barq-session';
import type { DemoVenue } from './demo-venue';

/** Remembers, for this tab only, which side of the demo is open. */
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
 * service, so it follows the real rules and sends nothing. The venue is
 * built once per visit and shared by both sides, so what the player books
 * shows at the manager's counter. A reload starts it afresh.
 */
@Injectable({ providedIn: 'root' })
export class DemoMode {
  private readonly session = inject(BarqSession);
  private readonly i18n = inject(BarqI18n);
  private readonly storage = inject(DEMO_STORAGE);
  private venue?: Promise<DemoVenue>;

  readonly starting = signal<DemoRole | null>(null);
  readonly failed = signal(false);

  async start(as: DemoRole): Promise<boolean> {
    this.starting.set(as);
    this.failed.set(false);
    try {
      this.venue ??= import('./demo-venue').then((m) =>
        m.buildDemoVenue(this.i18n.lang()),
      );
      this.session.enterDemo((await this.venue).side(as));
      this.remember(as);
      return true;
    } catch {
      this.venue = undefined;
      this.failed.set(true);
      this.remember(null);
      return false;
    } finally {
      this.starting.set(null);
    }
  }

  leave(): void {
    this.remember(null);
    this.venue = undefined;
    this.session.leaveDemo();
  }

  /** The side this tab had open before a reload, if any. */
  remembered(): DemoRole | null {
    try {
      const value = this.storage?.getItem(KEY);
      return value === 'player' || value === 'manager' ? value : null;
    } catch {
      return null;
    }
  }

  private remember(as: DemoRole | null): void {
    try {
      if (as) this.storage?.setItem(KEY, as);
      else this.storage?.removeItem(KEY);
    } catch {
      // Blocked storage: a reload just leaves the demo.
    }
  }
}

/** After a reload inside the demo, starts it again before any screen. */
export const resumeDemo: CanActivateFn = () => {
  const mode = inject(DemoMode);
  const as = mode.remembered();
  return as && !inject(BarqSession).demo()
    ? mode.start(as).then(() => true)
    : true;
};
