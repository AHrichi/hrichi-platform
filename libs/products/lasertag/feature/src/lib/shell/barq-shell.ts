import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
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
import { BARQ_LANGUAGES, BarqI18n } from '../i18n/barq-i18n';
import { BarqSession } from '../state/barq-session';
import { InboxCount } from '../state/inbox-count';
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
    this.router.events.subscribe((event) => {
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
    this.session.signOut();
    void this.router.navigateByUrl('/');
  }
}
