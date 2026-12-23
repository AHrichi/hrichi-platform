import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  computed,
  inject,
  Injectable,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import {
  activeSeason,
  type Lang,
  type PublicSite,
  readPublicSite,
  SEASONS,
  seasonGreeting,
} from '@ah/products/gabes/domain/site';
import snapshot from '../../content/published.json';
import { SITE_API } from './site-api';

/** The park's day, `YYYY-MM-DD`, Africa/Tunis. */
export function parkToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * What the site shows (ADR-0041). It starts from the snapshot the build
 * prerendered, so the first paint matches the HTML; in the browser it then
 * asks the server once, and takes what the owner published since, and the
 * movie nights' seats left.
 */
@Injectable({ providedIn: 'root' })
export class SiteStore {
  private readonly api = inject(SITE_API);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private refreshed: Promise<void> | null = null;

  readonly site = signal<PublicSite>(readPublicSite(snapshot));
  readonly lang = signal<Lang>('fr');
  /**
   * The day the page was built for at first (the prerender writes it on
   * `<html data-day>`), so the browser's first paint matches the HTML;
   * then the real day, so a season that started since the build shows.
   */
  readonly today = signal(
    (this.browser &&
      inject(DOCUMENT).documentElement.getAttribute('data-day')) ||
      parkToday(),
  );
  /** True once the browser has heard from the server (or given up). */
  readonly live = signal(false);
  /**
   * The time pages decide by (an offer's end, the open day's state): the
   * build's at first, then the browser's, once a minute. The countdowns
   * tick on their own, every second.
   */
  readonly now = signal(Date.now());

  readonly openDay = computed(() => this.content().openDay);
  readonly openDayTaken = computed(() => this.site().openDayTaken);

  readonly content = computed(() => this.site().content);
  readonly season = computed(() =>
    activeSeason(this.content().theme, this.today()),
  );
  readonly look = computed(() => SEASONS[this.season()]);
  readonly greeting = computed(() =>
    seasonGreeting(this.content().theme, this.season(), this.lang()),
  );
  readonly heroImage = computed(() => {
    const own = this.content().theme.heroImages[this.season()];
    return own
      ? {
          url: own,
          alt: this.content().heroImage?.alt ?? { ar: '', fr: '', en: '' },
        }
      : this.content().heroImage;
  });

  /** Asks the server once per visit; later calls wait for the same answer. */
  refresh(): Promise<void> {
    if (!this.browser) return Promise.resolve();
    this.refreshed ??= this.api.publicSite().then((fresh) => {
      this.today.set(parkToday());
      this.now.set(Date.now());
      setInterval(() => this.now.set(Date.now()), 60_000);
      if (fresh && fresh.version >= this.site().version) {
        // Nothing published yet: keep the built-in content, take the nights.
        this.site.set(
          fresh.version === 0
            ? {
                ...this.site(),
                screenings: fresh.screenings,
                week: fresh.week,
                prices: fresh.prices,
                exceptions: fresh.exceptions,
                camping: fresh.camping,
                courses: fresh.courses,
              }
            : fresh,
        );
      }
      this.live.set(true);
    });
    return this.refreshed;
  }
}
