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
import {
  TourHost,
  type TourRoute,
  TourService,
  type TourStepText,
} from '@ah/platform/tour';
import { DemoParkRemote } from '@ah/products/gabes/data-access';
import type { Lang } from '@ah/products/gabes/domain';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesMark } from '../ui/gabes-mark';
import { GABES_LANGUAGES, GabesI18n } from '../i18n/gabes-i18n';
import { CheckSync } from '../park/check-sync';
import { canBuild } from '../park/guards';
import { GABES_FOCUS } from '../park/focus';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';
import { GabesLookService } from './gabes-look';
import { GabesUpdates } from './gabes-updates';
import { ThemePicker } from './theme-picker';
import { WizardService } from '../wizard/wizard.service';

/** The app's frame: the name, the places to go, the language, the page. */
@Component({
  selector: 'ga-shell',
  imports: [
    AhButton,
    AhSegmentedControl,
    GabesMark,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ThemePicker,
    TourHost,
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
  protected readonly updates = inject(GabesUpdates);
  private readonly focus = inject(GABES_FOCUS);
  /**
   * Building (`GABES_FOCUS`), for whoever may build: no park menu. The
   * construction module brings its own, with the account and sign-out.
   */
  protected readonly focused = computed(
    () => this.focus === 'build' && canBuild(this.session),
  );
  protected readonly pending = computed(() => this.sync.pendingCount());
  protected readonly languages = GABES_LANGUAGES.map((l) => ({
    value: l.id,
    label: l.nativeName,
  }));

  protected readonly wizard = inject(WizardService);
  protected readonly tour = inject(TourService);

  /** Where the tour's targets live: the whole app. */
  protected readonly root = inject(ElementRef<HTMLElement>).nativeElement;

  /** The tour's words, in the reader's language. */
  protected readonly tourText = computed(() => {
    const steps = this.i18n.t().tour.steps as Record<string, TourStepText>;
    return (id: string) => steps[id] ?? { title: id, body: '' };
  });

  /** A step's screen, from the app's root. */
  protected readonly tourNavigate = (route: TourRoute) =>
    this.router.navigate(['/' + route.path], { queryParams: route.query });

  /** The bands the tour's card keeps clear of: the build module's phone bar. */
  protected readonly tourInsets = () => {
    const bar = globalThis.document?.querySelector<HTMLElement>(
      'ga-build-layout nav.bottom',
    );
    return { top: 0, bottom: bar?.offsetParent ? bar.offsetHeight : 0 };
  };

  constructor() {
    // Applies the colour style kept on this phone from the start.
    inject(GabesLookService);
    const title = inject(Title);
    effect(() => title.setTitle(this.i18n.t().app.name));
    void this.sync.start();
    afterNextRender(() => this.updates.start());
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

  protected toggleSignal(event: Event): void {
    const off = (event.target as HTMLInputElement).checked;
    this.noSignal.set(off);
    this.demoRemote?.setOnline(!off);
    if (!off) void this.sync.flush();
  }
}
