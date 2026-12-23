import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { TourService } from '@ah/platform/tour';
import { DemoParkRemote } from '@ah/products/gabes/data-access';
import type { Lang } from '@ah/products/gabes/domain';
import { AH_HINT_NAME, AhButton, AhSegmentedControl, AhTips } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesMark } from '../ui/gabes-mark';
import { GABES_LANGUAGES, GabesI18n } from '../i18n/gabes-i18n';
import { CheckSync } from '../park/check-sync';
import { GABES_FOCUS } from '../park/focus';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';
import { GabesLookService } from './gabes-look';
import { GabesUpdates } from './gabes-updates';
import { ThemePicker } from './theme-picker';
import { SearchSheet } from '../build/search/search-sheet';
import { BuildIcon } from '../build/shared/build-icon';
import { PageHelpSheet } from '../build/help/page-help-sheet';
import { TourLayer } from '../wizard/tour-layer';
import { WizardService } from '../wizard/wizard.service';

/** The app's frame: the name, the places to go, the language, the page. */
@Component({
  selector: 'ga-shell',
  host: {
    '(document:keydown.control.k)': 'onSearchKey($event)',
    '(document:keydown.meta.k)': 'onSearchKey($event)',
  },
  imports: [
    AhButton,
    AhSegmentedControl,
    AhTips,
    BuildIcon,
    GabesMark,
    PageHelpSheet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    SearchSheet,
    ThemePicker,
    TourLayer,
  ],
  // The i next to a word, named in the app's language.
  providers: [
    {
      provide: AH_HINT_NAME,
      useFactory: () => {
        const i18n = inject(GabesI18n);
        return (about: string) =>
          `${about} (${i18n.t().tour.help.toLocaleLowerCase()})`;
      },
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gabes-shell.html',
  styleUrl: './gabes-shell.scss',
})
export class GabesShell {
  protected readonly i18n = inject(GabesI18n);
  protected readonly sync = inject(CheckSync);
  protected readonly session = inject(ParkSession);
  private readonly router = inject(Router);
  protected readonly signOutRefused = signal(false);
  protected readonly isDemo = inject(ParkBoard).isDemo;
  private readonly remote = inject(PARK_REMOTE);
  /** Only the demo has a "no signal" switch. */
  protected readonly demoRemote =
    this.remote instanceof DemoParkRemote ? this.remote : null;
  protected readonly noSignal = signal(false);
  /** The quick search is open. */
  protected readonly searching = signal(false);
  /** The page's "?" is open. */
  protected readonly helping = signal(false);
  protected readonly updates = inject(GabesUpdates);
  private readonly focus = inject(GABES_FOCUS);
  /**
   * This version (`GABES_FOCUS` is `build`, ADR-0039): no park menu. The
   * app's frame brings its own areas, with the account and sign-out.
   */
  protected readonly focused = computed(() => this.focus === 'build');
  /** The page on screen is in the app's frame, which has its own margins. */
  protected readonly framed = signal(false);
  protected readonly pending = computed(() => this.sync.pendingCount());
  protected readonly languages = GABES_LANGUAGES.map((l) => ({
    value: l.id,
    label: l.nativeName,
  }));

  protected readonly wizard = inject(WizardService);
  protected readonly tour = inject(TourService);

  /** Where the tour's targets live: the whole app. */
  protected readonly root = inject(ElementRef<HTMLElement>).nativeElement;

  constructor() {
    // Applies the colour style kept on this phone from the start.
    inject(GabesLookService);
    const title = inject(Title);
    effect(() => title.setTitle(this.i18n.t().app.name));
    void this.sync.start();
    afterNextRender(() => this.updates.start());
  }

  /** Ctrl+K (or Cmd+K), from anywhere; again, it closes. */
  protected onSearchKey(event: Event): void {
    if (!this.focused() || !this.session.ready()) return;
    event.preventDefault();
    this.searching.update((on) => !on);
  }

  protected setLanguage(lang: Lang): void {
    this.i18n.setLanguage(lang);
  }

  /** Refused while this person's events wait: they'd be sent as no one. */
  protected async signOut(): Promise<void> {
    const done = await this.session.signOut();
    this.signOutRefused.set(!done);
    if (done) await this.router.navigateByUrl('/sign-in');
  }

  /** The tour for the page on screen, or the tour page when none covers it. */
  protected help(opener: HTMLElement): void {
    if (!this.wizard.startHere(this.router.url, opener)) {
      void this.router.navigateByUrl('/tour');
    }
  }

  protected toggleSignal(event: Event): void {
    const off = (event.target as HTMLInputElement).checked;
    this.noSignal.set(off);
    this.demoRemote?.setOnline(!off);
    if (!off) void this.sync.flush();
  }
}
