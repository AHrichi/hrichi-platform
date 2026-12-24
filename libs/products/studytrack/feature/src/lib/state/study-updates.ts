import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';

/** `ready`: a newer build is downloaded. `broken`: the cached copy can't update. */
export type StudyUpdateState = 'none' | 'ready' | 'broken';

/** How often an open tracker looks for a new version. */
const CHECK_EVERY_MS = 30 * 60 * 1000;

/**
 * Study Track caches itself through a service worker, so a new version
 * downloads in the background and would only show once every tab is closed.
 * This notices it while the tracker is open (when the tab comes back into
 * view and every half hour) and offers a reload; the next move to another
 * view loads it anyway. The tracker lives in localStorage, so a reload, or
 * clearing a broken cache, never touches it. After SerraCalc's.
 */
@Injectable({ providedIn: 'root' })
export class StudyUpdates {
  private readonly worker = inject(SwUpdate, { optional: true });
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly router = inject(Router, { optional: true });

  readonly state = signal<StudyUpdateState>('none');
  private readonly dismissed = signal(false);
  readonly visible = computed(
    () => this.state() !== 'none' && !this.dismissed(),
  );
  private started = false;

  /**
   * Starts watching; call once, in the browser. While `held` says so, the
   * next view doesn't bring the new version by itself; the offer stays.
   */
  start(held: () => boolean = () => false): void {
    const worker = this.worker?.isEnabled ? this.worker : null;
    const window = this.window;
    if (!worker || !window || this.started) return;
    this.started = true;

    worker.versionUpdates
      .pipe(filter((event) => event.type === 'VERSION_READY'))
      .subscribe(() => this.state.set('ready'));
    worker.unrecoverable.subscribe(() => this.state.set('broken'));

    const check = () => {
      if (this.state() === 'none')
        void worker.checkForUpdate().catch(() => false);
    };
    window.document.addEventListener('visibilitychange', () => {
      if (window.document.visibilityState === 'visible') check();
    });
    window.setInterval(check, CHECK_EVERY_MS);

    // Another view after an update: load it fresh, in the new version.
    this.router?.events
      .pipe(filter((event) => event instanceof NavigationStart))
      .subscribe((event) => {
        if (this.state() === 'ready' && !held()) void this.reload(event.url);
      });
  }

  dismiss(): void {
    this.dismissed.set(true);
  }

  /** Loads the new version (or, if the cached copy is broken, a fresh one). */
  async reload(url?: string): Promise<void> {
    const window = this.window;
    if (!window) return;
    if (this.state() === 'broken') {
      await this.clearCache();
    } else {
      await this.worker?.activateUpdate().catch(() => false);
    }
    if (url) window.location.assign(url);
    else window.location.reload();
  }

  /**
   * Drops the worker and what it cached, so every file comes from the
   * network. The tracker is in localStorage and stays; the worker registers
   * again on load.
   */
  private async clearCache(): Promise<void> {
    const window = this.window;
    if (!window) return;
    try {
      const registrations =
        (await window.navigator.serviceWorker?.getRegistrations()) ?? [];
      await Promise.all(registrations.map((r) => r.unregister()));
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      }
    } catch {
      // A plain reload still helps.
    }
  }
}
