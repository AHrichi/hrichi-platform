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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { AhButton, AhModal } from '@ah/ui';
import { distinctUntilChanged, filter, map, skip, startWith } from 'rxjs';
import { BarqSession } from '../state/barq-session';
import { VenueDesk } from '../state/venue-desk';
import { TourStarter } from '../tours/tour-starter';
import { LtIcon } from '../ui/icon';
import { EventDesk } from './events/event-desk';
import { FindPanel } from './find/find-panel';
import { Finder } from './find/finder';
import { TeamGate } from './team-gate';
import { TeamI18n } from './team-i18n';
import { AREAS, insideOf, ON_PHONES, pageAt, pageOf } from './team-map';
import { WayDesk } from './way/way-desk';

/**
 * The frame around every team page: a tab for each area and one for every
 * page there is, the page's title and one line, the "?" that explains it,
 * and the way back to its area. The venue's desk is loaded once here and
 * shared by the pages.
 */
@Component({
  selector: 'lt-team-frame',
  imports: [
    AhButton,
    AhModal,
    FindPanel,
    LtIcon,
    RouterLink,
    RouterOutlet,
    TeamGate,
  ],
  providers: [VenueDesk, EventDesk, WayDesk],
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

  protected readonly finder = inject(Finder);

  protected readonly areas = AREAS;
  protected readonly onPhones = ON_PHONES;
  protected readonly helpOpen = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly page = computed(() => pageAt(this.url()));
  /** A guide being followed, or one event, shows its own title. */
  protected readonly inside = computed(() => insideOf(this.url()));
  protected readonly words = computed(
    () => this.team.t().pages[this.page().key],
  );
  /** What is above this page, or null on an area's own page. */
  protected readonly above = computed(() => {
    const t = this.team.t();
    const page = this.page();
    const path = this.inside();
    if (path === page.path) return { path, name: t.pages[page.key].title };
    if (path) return { path, name: t.events.one };
    return page.key === page.area
      ? null
      : { path: pageOf(page.area).path, name: t.areas[page.area] };
  });
  protected readonly allowed = computed(
    () => this.page().open || this.desk.state() === 'ready',
  );

  /** The tour, from this page on. */
  protected showMe(): void {
    this.helpOpen.set(false);
    void this.tour.start(this.help()?.nativeElement ?? null, this.page().path);
  }

  constructor() {
    // Whoever signs in while a page is open (or starts the demo) sees it.
    const who = computed(() => this.session.player()?.id ?? null);
    effect(() => {
      who();
      untracked(() => void this.desk.load());
    });
    // Not for the page they came in by: that has just loaded it all.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        map((e) => e.urlAfterRedirects),
        startWith(this.router.url),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        // The phone's Back button leaves the page, and the list with it.
        this.finder.open.set(false);
        void this.desk.recheck();
      });
  }
}
