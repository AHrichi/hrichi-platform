import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  effect,
  inject,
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
import {
  FIRST_VENUE_BOOKING,
  type Lang,
  localDay,
  type Theme,
  themeOn,
} from '@ah/products/lasertag/domain';
import { AhSegmentedControl } from '@ah/ui';
import { DemoMode } from '../demo/demo-mode';
import { BARQ_LANGUAGES, BarqI18n } from '../i18n/barq-i18n';
import { BarqSession, type DemoRole } from '../state/barq-session';
import { InboxCount } from '../state/inbox-count';
import { TourLayer } from '../tours/tour-layer';
import { TourStarter } from '../tours/tour-starter';
import { BoltMark } from '../ui/bolt-mark';

/** BARQ's frame: the brand, the places to go, the language, the page. */
@Component({
  selector: 'lt-shell',
  imports: [
    AhSegmentedControl,
    BoltMark,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TourLayer,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barq-shell.html',
  styleUrl: './barq-shell.scss',
  // A theme by date recolours everything under the shell (ADR-0033).
  host: { '[attr.data-look]': 'theme()?.look ?? null' },
})
export class BarqShell {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  protected readonly demo = inject(DemoMode);
  protected readonly tour = inject(TourStarter);
  private readonly router = inject(Router);
  protected readonly inbox = inject(InboxCount);
  private readonly more = viewChild<ElementRef<HTMLDetailsElement>>('more');

  /** Today's theme at the venue, worked out here: no server needed. */
  protected readonly theme = computed<Theme | null>(() =>
    themeOn(localDay(new Date(), FIRST_VENUE_BOOKING)),
  );
  protected readonly featured = computed(() => {
    const t = this.i18n.t();
    return (this.theme()?.modes ?? []).map((m) => t.modes[m]).join(', ');
  });

  protected readonly languages = BARQ_LANGUAGES.map((l) => ({
    value: l.id,
    label: l.nativeName,
  }));
  protected readonly isStaff = computed(
    () => this.session.staffVenues().length > 0,
  );

  constructor() {
    const title = inject(Title);
    effect(() => {
      const t = this.i18n.t();
      title.setTitle(`${t.app.name} · ${t.app.tagline}`);
    });
    // Learn early whether the service is on, so the banner can say so.
    void this.session.api();
    // The lobby replaces this frame: without this, each old one stayed.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const more = this.more()?.nativeElement;
      if (more) more.open = false;
      void this.inbox.refresh(event.urlAfterRedirects.startsWith('/inbox'));
    });
  }

  protected themeName(
    id: string,
  ): keyof ReturnType<BarqI18n['t']>['themes']['names'] {
    return id as keyof ReturnType<BarqI18n['t']>['themes']['names'];
  }

  protected setLanguage(lang: Lang): void {
    this.i18n.setLanguage(lang);
  }

  protected signOut(): void {
    if (this.session.demo()) this.demo.leave();
    else this.session.signOut();
    void this.router.navigateByUrl('/');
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
