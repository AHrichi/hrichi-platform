import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { DemoMode } from '../demo/demo-mode';
import { type AppLang, BARQ_LANGUAGES, BarqI18n } from '../i18n/barq-i18n';
import { BARQ_APP, DEMO_ADDRESS } from '../state/barq-app';
import { BarqSession } from '../state/barq-session';
import { VenueToday } from '../state/venue-today';
import { TourLayer } from '../tours/tour-layer';
import { TourStarter } from '../tours/tour-starter';
import { BoltMark } from '../ui/bolt-mark';
import { LtIcon } from '../ui/icon';
import { MenuDetails } from '../ui/menu-details';
import { KeepPlace } from './keep-place';

/**
 * What BARQ's two apps have around every page (ADR-0072): the brand, the
 * language, the demo's banner, the page. Each app's shell puts its own
 * places in it, as a `<nav>`, and may add a line above the page, as an
 * `<aside>`.
 */
@Component({
  selector: 'lt-app-frame',
  imports: [
    BoltMark,
    KeepPlace,
    LtIcon,
    MenuDetails,
    RouterLink,
    RouterOutlet,
    TourLayer,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app-frame.html',
  styleUrls: ['./menu.scss', './app-frame.scss'],
  // The theme of the day recolours everything in the frame (ADR-0033).
  host: { '[attr.data-look]': 'venue.theme()?.look ?? null' },
})
export class AppFrame {
  /** Said beside the brand, in English, when this isn't the players' app. */
  readonly part = input<string>();
  /** On a phone, places sit over the page's end: it leaves them room. */
  readonly overBar = input(false);

  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  protected readonly tour = inject(TourStarter);
  protected readonly venue = inject(VenueToday);
  private readonly demo = inject(DemoMode);
  private readonly router = inject(Router);
  private readonly langs = viewChild('langs', { read: MenuDetails });
  protected readonly otherSide = inject(DEMO_ADDRESS)(
    inject(BARQ_APP).demo === 'player' ? 'manager' : 'player',
  );
  protected readonly languages = BARQ_LANGUAGES;
  /** The language asked for couldn't be fetched: no connection. */
  protected readonly notRead = signal(false);

  constructor() {
    // Learn early whether the service is on, so the banner can say so.
    void this.session.api();
    // And whether they joined or left the team since they signed in here.
    void this.session.refresh();
    // The lobby replaces this frame: without this, each old one stayed.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      // The demo's door asks nobody anything.
      if (
        event instanceof NavigationEnd &&
        !/^\/demo\b/.test(event.urlAfterRedirects)
      ) {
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

  protected async setLanguage(lang: AppLang): Promise<void> {
    this.notRead.set(false);
    if (await this.i18n.setLanguage(lang)) this.langs()?.close();
    else this.notRead.set(true);
  }

  protected leaveDemo(): void {
    this.demo.leave();
    void this.router.navigateByUrl('/demo');
  }
}
