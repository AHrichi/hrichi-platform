import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import type { Lang, LaunchFeature } from '@ah/products/lasertag/domain';
import { AhSegmentedControl } from '@ah/ui';
import { DemoMode } from '../demo/demo-mode';
import { BARQ_LANGUAGES, BarqI18n } from '../i18n/barq-i18n';
import { EVENING_EN } from '../i18n/evening-words';
import { themeLine } from '../i18n/theme-line';
import { AppInstall } from '../state/app-install';
import {
  BarqSession,
  type DemoRole,
  SESSION_STORAGE,
} from '../state/barq-session';
import { InboxCount } from '../state/inbox-count';
import { phoneFlag } from '../state/phone-flag';
import type { PhoneNews } from '../state/phone-news';
import { VenueToday } from '../state/venue-today';
import { TourLayer } from '../tours/tour-layer';
import { TourStarter } from '../tours/tour-starter';
import { BoltMark } from '../ui/bolt-mark';
import { type IconName, LtIcon } from '../ui/icon';
import { MenuDetails } from '../ui/menu-details';
import { KeepPlace } from './keep-place';

interface Place {
  readonly path: string;
  readonly name: string;
  readonly icon?: IconName;
  /** Its name has no translation yet: read out as the English it is. */
  readonly english?: boolean;
  /** What must be open first; places without one are always there. */
  readonly feature?: LaunchFeature;
}

/** Kept on screen; the others wait behind "More". */
const EVERYDAY = ['/book', '/clan', '/games', '/badge'];

/**
 * BARQ's frame: the brand, the places to go, the language, the page. In the
 * team's part the player's places move into the menu, so there is one row of
 * places on screen, never two.
 */
@Component({
  selector: 'lt-shell',
  imports: [
    AhSegmentedControl,
    BoltMark,
    KeepPlace,
    LtIcon,
    MenuDetails,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TourLayer,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barq-shell.html',
  styleUrl: './barq-shell.scss',
  // The theme of the day recolours everything under the shell (ADR-0033).
  host: { '[attr.data-look]': 'venue.theme()?.look ?? null' },
})
export class BarqShell {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  protected readonly demo = inject(DemoMode);
  protected readonly tour = inject(TourStarter);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly storage = inject(SESSION_STORAGE);
  protected readonly inbox = inject(InboxCount);
  protected readonly venue = inject(VenueToday);
  private readonly more = viewChild('more', { read: MenuDetails });
  private readonly langs = viewChild('langs', { read: MenuDetails });
  private readonly url = signal(this.router.url);
  protected readonly inTeam = computed(() => /^\/staff\b/.test(this.url()));

  /** Said where it matters: at the door and when choosing a day. */
  protected readonly banner = computed(() => {
    const theme = this.venue.theme();
    if (!theme || !/^\/(book|events)?(\?|$)/.test(this.url())) return null;
    const t = this.i18n.t();
    return {
      ...themeLine(t, theme.id),
      featured: t.themes.featured(
        theme.modes.map((m) => t.modes[m]).join(', '),
      ),
    };
  });

  protected readonly languages = BARQ_LANGUAGES.map((l) => ({
    value: l.id,
    label: l.nativeName,
  }));
  private readonly events: Place = {
    path: '/events',
    name: EVENING_EN.title,
    icon: 'events',
    english: true,
  };
  /** What a player can go to: everything that is open (ADR-0070). */
  private readonly mine = computed<readonly Place[]>(() => {
    const t = this.i18n.t().app;
    const player = this.session.player();
    if (!player) return [];
    const all: readonly Place[] = [
      { path: '/book', name: t.book, icon: 'book', feature: 'booking' },
      { path: '/clan', name: t.clan, icon: 'clan', feature: 'clans' },
      { path: '/games', name: t.games, icon: 'games' },
      { path: '/badge', name: t.badge, icon: 'badge' },
      { path: '/progress', name: t.progress, feature: 'progress' },
      { path: '/leaderboard', name: t.board, feature: 'leaderboard' },
      { path: '/friends', name: t.friends, feature: 'friends' },
      { path: '/bookings', name: t.bookings, feature: 'booking' },
      ...(player.minor ? [] : [{ path: '/family', name: t.family }]),
    ];
    return all.filter((p) => !p.feature || this.venue.opens(p.feature));
  });
  /** The places of every day: never more than a phone has room for. */
  protected readonly places = computed<readonly Place[]>(() => {
    const t = this.i18n.t().app;
    const home: Place = { path: '/', name: t.home, icon: 'home' };
    if (!this.session.player()) return [home];
    const team = this.session.staffVenues().length > 0;
    return [
      home,
      this.events,
      ...this.mine()
        .filter((p) => EVERYDAY.includes(p.path))
        .slice(0, team ? 1 : 2),
      { path: '/inbox', name: t.inbox, icon: 'inbox' },
      ...(team
        ? [{ path: '/staff', name: t.staff, icon: 'venue' } as const]
        : []),
    ];
  });
  /** The rest, behind one button; all of them while the team's tabs show. */
  protected readonly rest = computed<readonly Place[]>(() => {
    const shown = this.places();
    const claim = { path: '/claim', name: this.i18n.t().app.claim };
    if (!this.session.player()) return [this.events, claim];
    return [
      ...(this.inTeam() ? shown.filter((p) => p.path !== '/staff') : []),
      ...this.mine().filter((p) => !shown.some((s) => s.path === p.path)),
      claim,
    ];
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const t = this.i18n.t();
      title.setTitle(`${t.app.name} · ${t.app.tagline}`);
    });
    // Learn early whether the service is on, so the banner can say so.
    void this.session.api();
    // And whether they joined the team since, for the way in to its pages.
    void this.session.refresh();
    // The browser offers to install the app once, early.
    inject(AppInstall);
    void this.phone().then((phone) => phone?.keepUp());
    // The lobby replaces this frame: without this, each old one stayed.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      this.url.set(event.urlAfterRedirects);
      this.more()?.close();
      void this.inbox.refresh(event.urlAfterRedirects.startsWith('/inbox'));
      // The demo's door asks nobody anything.
      if (!/^\/demo\b/.test(event.urlAfterRedirects)) {
        void this.venue.refresh();
      }
    });
  }

  /**
   * Past the header, on this page: every link is read from the app's root
   * (`<base href="/">`), so its address alone would lead home.
   */
  protected skip(event: Event, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }

  protected setLanguage(lang: Lang): void {
    this.i18n.setLanguage(lang);
    this.langs()?.close();
  }

  protected async signOut(): Promise<void> {
    if (this.session.demo()) this.demo.leave();
    else {
      await (await this.phone())?.forget();
      this.session.signOut();
    }
    void this.router.navigateByUrl('/');
  }

  /** Loaded only on a phone that was asked to ring for the news. */
  private async phone(): Promise<PhoneNews | null> {
    if (!phoneFlag(this.storage)) return null;
    try {
      const { PhoneNews } = await import('../state/phone-news');
      return this.injector.get(PhoneNews);
    } catch {
      // No connection to load it with: the next visit does.
      return null;
    }
  }

  /** The other side of the demo, at that side's first page. */
  protected async switchDemo(as: DemoRole): Promise<void> {
    if (await this.demo.start(as)) {
      await this.router.navigateByUrl(as === 'manager' ? '/staff' : '/');
    }
  }

  /** Walks through this side of the demo, one page after the other. */
  protected showAround(as: DemoRole, opener: HTMLElement): void {
    void this.tour.start(as === 'manager' ? 'team' : 'player', opener);
  }

  protected leaveDemo(): void {
    this.demo.leave();
    void this.router.navigateByUrl('/demo');
  }
}
