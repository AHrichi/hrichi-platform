import { effect, ErrorHandler, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import {
  deviceOf,
  type ErrorReport,
  fingerprint,
  MAX_REPORTS_PER_LOAD,
  routeShape,
  scrub,
  shortStack,
} from '@ah/products/gabes/domain';
import { BUILD } from './build-stamp';
import { ParkSession } from './park-session';
import { PARK_REMOTE } from './park-remote.token';

/**
 * Feature 24: errors on this phone reach the developer. Each one is
 * cleaned here first (no email, number, token or query string), sent to
 * the venue's own project, once per kind per page load, at most 20 per
 * load. With no signal they wait in memory for the next one. Reporting
 * never throws and never reports itself.
 */
@Injectable({ providedIn: 'root' })
export class ErrorReporter {
  private readonly remote = inject(PARK_REMOTE);
  private readonly session = inject(ParkSession);
  private readonly router = inject(Router);
  private readonly seen = new Set<string>();
  private readonly waiting: ErrorReport[] = [];
  private sent = 0;
  private sending = false;

  constructor() {
    globalThis.addEventListener?.('online', () => void this.send());
    // An error before sign-in waits for someone to send it as.
    effect(() => {
      if (this.session.me()) void this.send();
    });
  }

  report(error: unknown): void {
    try {
      const e =
        error instanceof Error
          ? error
          : new Error(typeof error === 'string' ? error : 'Unknown error');
      const name = scrub(e.name || 'Error', 100);
      const message = scrub(e.message || '');
      const stack = shortStack(e.stack);
      const print = fingerprint(name, message, stack);
      if (this.seen.has(print)) return;
      if (this.seen.size >= MAX_REPORTS_PER_LOAD) return;
      this.seen.add(print);
      this.waiting.push({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        fingerprint: print,
        name,
        message,
        stack,
        route: routeShape(this.router.url),
        device: deviceOf(globalThis.navigator?.userAgent ?? ''),
        build: BUILD,
      });
      void this.send();
    } catch {
      // Reporting must never be the next error.
    }
  }

  /** Sends what waits, if someone is signed in to send it as. */
  private async send(): Promise<void> {
    if (this.sending || !this.session.me()) return;
    this.sending = true;
    try {
      while (this.waiting.length > 0 && this.sent < MAX_REPORTS_PER_LOAD) {
        const next = this.waiting[0] as ErrorReport;
        try {
          await this.remote.reportError(next);
          this.sent += 1;
        } catch (error) {
          // No signal: keep it for the next try. Refused (too many, or
          // signed out): let it go rather than loop.
          if ((error as { kind?: string }).kind === 'offline') return;
        }
        this.waiting.shift();
      }
    } finally {
      this.sending = false;
    }
  }
}

/** Angular's error handler, plus a report to the venue's project. */
@Injectable()
export class GabesErrorHandler extends ErrorHandler {
  private readonly reporter = inject(ErrorReporter);

  override handleError(error: unknown): void {
    super.handleError(error);
    this.reporter.report(error);
  }
}
