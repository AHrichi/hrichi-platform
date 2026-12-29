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
import { featuredModes } from '@ah/products/lasertag/domain';
import { DemoMode } from '../demo/demo-mode';
import { BarqI18n } from '../i18n/barq-i18n';
import { themeLine } from '../i18n/theme-line';
import { AppInstall } from '../state/app-install';
import { ADDRESS_IN } from '../state/barq-app';
import { BarqSession, SESSION_STORAGE } from '../state/barq-session';
import { InboxCount } from '../state/inbox-count';
import { phoneFlag } from '../state/phone-flag';
import type { PhoneNews } from '../state/phone-news';
import { VenueToday } from '../state/venue-today';
import { LtIcon } from '../ui/icon';
import { MenuDetails } from '../ui/menu-details';
import { AppFrame } from './app-frame';
import { OpenPlaces, type Place } from './open-places';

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
  private readonly open = inject(OpenPlaces);
  private readonly more = viewChild('more', { read: MenuDetails });
  private readonly url = signal(this.router.url);

  /** Said where it matters: at the door and when choosing a day. */
  protected readonly banner = computed(() => {
    const theme = this.venue.theme();
    if (!theme || !/^\/(book|events)?(\?|$)/.test(this.url())) return null;
    const t = this.i18n.t();
    return {
      name: themeLine(t, theme.id),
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
  /**
   * The same five places for every player, whatever opens later: a tab that
   * moves is one people press by mistake (ADR-0074).
   */
  protected readonly places = computed<readonly Place[]>(() => {
    const t = this.i18n.t();
    const home: Place = { path: '/', name: t.app.home, icon: 'home' };
    const events: Place = {
      path: '/events',
      name: t.evening.title,
      icon: 'events',
    };
    if (!this.session.player()) return [home, events];
    return [
      home,
      events,
      { path: '/games', name: t.app.games, icon: 'games' },
      { path: '/badge', name: t.app.badge, icon: 'badge' },
      { path: '/inbox', name: t.app.inbox, icon: 'inbox' },
    ];
  });
  /** The rest, behind one button and on the home page. */
  protected readonly rest = computed<readonly Place[]>(() => {
    const claim = { path: '/claim', name: this.i18n.t().app.claim };
    return [...this.open.places(), claim];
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
