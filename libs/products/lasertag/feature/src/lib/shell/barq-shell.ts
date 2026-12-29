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
} from '@angular/router';
import {
  featuredModes,
  type LaunchFeature,
} from '@ah/products/lasertag/domain';
import { DemoMode } from '../demo/demo-mode';
import { BarqI18n } from '../i18n/barq-i18n';
import { EVENING_EN } from '../i18n/evening-words';
import { themeLine } from '../i18n/theme-line';
import { AppInstall } from '../state/app-install';
import { ADDRESS_IN } from '../state/barq-app';
import { BarqSession, SESSION_STORAGE } from '../state/barq-session';
import { InboxCount } from '../state/inbox-count';
import { phoneFlag } from '../state/phone-flag';
import type { PhoneNews } from '../state/phone-news';
import { VenueToday } from '../state/venue-today';
import { type IconName, LtIcon } from '../ui/icon';
import { MenuDetails } from '../ui/menu-details';
import { AppFrame } from './app-frame';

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

/** The players' app: the places to go, and the theme the arena wears. */
@Component({
  selector: 'lt-shell',
  imports: [AppFrame, LtIcon, MenuDetails, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barq-shell.html',
  styleUrls: ['./menu.scss', './barq-shell.scss'],
})
export class BarqShell {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  private readonly demo = inject(DemoMode);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly storage = inject(SESSION_STORAGE);
  protected readonly inbox = inject(InboxCount);
  private readonly venue = inject(VenueToday);
  private readonly more = viewChild('more', { read: MenuDetails });
  private readonly url = signal(this.router.url);

  /** Said where it matters: at the door and when choosing a day. */
  protected readonly banner = computed(() => {
    const theme = this.venue.theme();
    if (!theme || !/^\/(book|events)?(\?|$)/.test(this.url())) return null;
    const t = this.i18n.t();
    return {
      ...themeLine(t, theme.id),
      featured: t.themes.featured(
        featuredModes(theme.modes, this.venue.opens('modes'))
          .map((m) => t.modes[m])
          .join(', '),
      ),
    };
  });

  /** The team's own app, for those who are in the team. */
  private readonly teamAddress = inject(ADDRESS_IN)('team', '/');
  protected readonly teamApp = computed(() =>
    this.session.staffVenues().length > 0 ? this.teamAddress : null,
  );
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
    return [
      home,
      this.events,
      ...this.mine()
        .filter((p) => EVERYDAY.includes(p.path))
        .slice(0, 2),
      { path: '/inbox', name: t.inbox, icon: 'inbox' },
    ];
  });
  /** The rest, behind one button. */
  protected readonly rest = computed<readonly Place[]>(() => {
    const shown = this.places();
    const claim = { path: '/claim', name: this.i18n.t().app.claim };
    if (!this.session.player()) return [this.events, claim];
    return [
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
    // The browser offers to install the app once, early.
    inject(AppInstall);
    void this.phone().then((phone) => phone?.keepUp());
    // The lobby replaces this frame: without this, each old one stayed.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      this.url.set(event.urlAfterRedirects);
      this.more()?.close();
      void this.inbox.refresh(event.urlAfterRedirects.startsWith('/inbox'));
    });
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
}
