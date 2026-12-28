import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { type CanActivateFn, RedirectCommand, Router } from '@angular/router';
import {
  ARENA_THEMES,
  FIRST_VENUE_BOOKING,
  FIRST_VENUE_SLUG,
  isArenaTheme,
  isOpen,
  type LaunchFeature,
  localDay,
  type Theme,
  themeOn,
  type VenueNow,
} from '@ah/products/lasertag/domain';
import { BarqSession, SESSION_STORAGE } from './barq-session';

type BarqApi = Awaited<ReturnType<BarqSession['api']>>;

export const VENUE_TODAY_KEY = 'barq.venue-now.v1';
/** Moving from page to page asks again at most this often. */
const FRESH_MS = 5 * 60_000;

/**
 * What the venue says to everyone's app (ADR-0070), signed in or not: the
 * features that are open, what the arena wears, the next evening. The last
 * answer stays on the device, so the app opens the way it was left, without
 * a connection too.
 */
@Injectable({ providedIn: 'root' })
export class VenueToday {
  private readonly session = inject(BarqSession);
  private readonly storage = inject(SESSION_STORAGE);
  private readonly inDemo = computed(() => this.session.demo() !== null);
  private asked: Asked | null = null;

  /** Null until the venue answered: everything is open then. */
  readonly view = linkedSignal<boolean, VenueNow | null>({
    // The demo's venue is another one: neither hears of the other.
    source: this.inDemo,
    computation: (demo) => (demo ? null : this.kept()),
  });

  /** An event's theme or the manager's, else the calendar's. */
  readonly theme = computed<Theme | null>(() => {
    const worn = this.view()?.theme ?? null;
    return isArenaTheme(worn)
      ? ARENA_THEMES[worn]
      : themeOn(localDay(new Date(), FIRST_VENUE_BOOKING));
  });

  /** The next evening, unless the last answer is so old that it is over. */
  readonly next = computed(() => {
    const next = this.view()?.next ?? null;
    return next && Date.parse(next.end) > Date.now() ? next : null;
  });

  opens(feature: LaunchFeature): boolean {
    return isOpen(this.view()?.launch ?? null, feature);
  }

  /** Asks the venue; `force` when something was just changed there. */
  async refresh(force = false): Promise<void> {
    const api = await this.session.api();
    const last = this.asked;
    if (!force && last?.api === api && Date.now() - last.at < FRESH_MS) {
      return last.answer;
    }
    const asked: Asked = { api, at: Date.now(), answer: Promise.resolve() };
    this.asked = asked;
    asked.answer = this.ask(asked);
    return asked.answer;
  }

  private async ask(asked: Asked): Promise<void> {
    try {
      const view = await asked.api.venueNow(FIRST_VENUE_SLUG);
      // Asked again since, or the demo began or ended: not this one's turn.
      if (this.asked !== asked) return;
      if ((await this.session.api()) !== asked.api) return;
      this.view.set(view);
      if (!this.inDemo()) this.keep(view);
    } catch {
      // No connection: what was known stays, and the next page asks again.
      if (this.asked === asked) this.asked = null;
    }
  }

  private keep(view: VenueNow): void {
    try {
      this.storage.setItem(VENUE_TODAY_KEY, JSON.stringify(view));
    } catch {
      // Private mode or full: it is asked again on the next visit.
    }
  }

  private kept(): VenueNow | null {
    try {
      const kept = JSON.parse(this.storage.getItem(VENUE_TODAY_KEY) ?? 'null');
      return typeof kept === 'object' && kept && 'launch' in kept ? kept : null;
    } catch {
      return null;
    }
  }
}

interface Asked {
  readonly api: BarqApi;
  readonly at: number;
  answer: Promise<void>;
}

/** How long a link waits for the venue before deciding without it. */
const PATIENCE_MS = 3_000;

/**
 * Keeps a page for the day its feature opens. Until then its link shows a
 * page that says so, under the same address, so it works from that day on.
 */
export const opened =
  (feature: LaunchFeature): CanActivateFn =>
  async (_route, { url }) => {
    const venue = inject(VenueToday);
    const router = inject(Router);
    if (!venue.view() || !venue.opens(feature)) {
      // "Not yet" is never said from an old answer.
      const answer = venue.refresh(venue.view() !== null);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const patience = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, PATIENCE_MS);
      });
      await Promise.race([answer, patience]);
      clearTimeout(timer);
    }
    return (
      venue.opens(feature) ||
      new RedirectCommand(router.parseUrl(`/soon/${feature}`), {
        browserUrl: url,
      })
    );
  };
