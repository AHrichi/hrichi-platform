import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { AhButton, AhModal } from '@ah/ui';
import { filter, map } from 'rxjs';
import { BarqSession } from '../state/barq-session';
import { VenueDesk } from '../state/venue-desk';
import { TourStarter } from '../tours/tour-starter';
import { LtIcon } from '../ui/icon';
import { TeamGate } from './team-gate';
import { TeamI18n } from './team-i18n';
import { AREAS, pageAt, pageOf } from './team-map';

/**
 * The frame around every team page: five tabs, the page's title and one
 * line, the "?" that explains it, and the way back to its area. The venue's
 * desk is loaded once here and shared by the pages.
 */
@Component({
  selector: 'lt-team-frame',
  imports: [AhButton, AhModal, LtIcon, RouterLink, RouterOutlet, TeamGate],
  providers: [VenueDesk],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './team-frame.html',
  styleUrls: ['../screens/screen.scss', './team-frame.scss'],
  // The words may be borrowed from English inside an Arabic page.
  host: { '[attr.lang]': 'team.lang()', '[attr.dir]': 'team.dir()' },
})
export class TeamFrame {
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);
  private readonly session = inject(BarqSession);
  private readonly router = inject(Router);
  private readonly tour = inject(TourStarter);
  private readonly help = viewChild<ElementRef<HTMLElement>>('help');

  protected readonly areas = AREAS;
  protected readonly helpOpen = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly page = computed(() => pageAt(this.url()));
  /** A guide being followed shows its own title. */
  protected readonly following = computed(() =>
    /^\/staff\/guides\/./.test(this.url()),
  );
  protected readonly words = computed(
    () => this.team.t().pages[this.page().key],
  );
  /** The area above this page, or null on an area's own page. */
  protected readonly above = computed(() => {
    const page = this.page();
    return page.key === page.area && !this.following()
      ? null
      : pageOf(page.area);
  });
  protected readonly allowed = computed(
    () => this.page().open || this.desk.state() === 'ready',
  );

  /** The tour, from this page on. */
  protected showMe(): void {
    this.helpOpen.set(false);
    void this.tour.start(
      'team',
      this.help()?.nativeElement ?? null,
      this.page().path,
    );
  }

  constructor() {
    // Whoever signs in while a page is open (or starts the demo) sees it.
    const who = computed(() => this.session.player()?.id ?? null);
    effect(() => {
      who();
      untracked(() => void this.desk.load());
    });
  }
}
