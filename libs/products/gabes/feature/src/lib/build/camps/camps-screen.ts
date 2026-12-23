import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  type Camp,
  campCounts,
  campPhase,
  type CampPhase,
  campTodos,
  fullNights,
  isDate,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, AhProgressBar, AhTabs } from '@ah/ui';
import { ParkSession } from '../../park/park-session';
import { CalendarBack, CalendarReturn } from '../calendar/calendar-back';
import { NotificationInvite } from '../notifications/notification-invite';
import { TeamNotifications } from '../notifications/team-notifications';
import { SITE_ADMIN } from '../website/site-admin.token';
import { CampForm } from './camp-form';
import { CampSettingsForm } from './camp-settings';
import { CampStore } from './camp-store';
import { CampsI18n } from './camps-i18n';
import { PageLead } from '../help/page-lead';
import { Unsaved } from '../shared/unsaved';

type Tab = 'camps' | 'site';

/**
 * Camping (ADR-0050): the camps to come with what each still needs, the
 * past ones, and the camping site's settings on a second tab.
 */
@Component({
  selector: 'ga-camps-screen',
  imports: [
    PageLead,
    AhBadge,
    AhButton,
    AhProgressBar,
    AhTabs,
    CalendarBack,
    CampForm,
    CampSettingsForm,
    NotificationInvite,
    RouterLink,
    Unsaved,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camps-screen.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampsScreen {
  protected readonly i18n = inject(CampsI18n);
  protected readonly store = inject(CampStore);
  protected readonly session = inject(ParkSession);
  private readonly site = inject(SITE_ADMIN);
  private readonly router = inject(Router);
  private readonly arrived = inject(TeamNotifications).arrived;
  private readonly route = inject(ActivatedRoute);
  private readonly toCalendar = inject(CalendarReturn);

  protected readonly tab = signal<Tab>('camps');
  protected readonly planning = signal(false);
  /** The first night the calendar asked for. */
  protected readonly firstNight = signal('');
  /** Groups that asked on the website for a night, not answered yet. */
  protected readonly asking = signal(0);
  /** False: visitors have no camping page to find; null: not known. */
  protected readonly inActivities = signal<boolean | null>(null);

  protected readonly tabs = computed(() => {
    const t = this.i18n.t().tabs;
    return [
      { id: 'camps' as Tab, label: t.camps },
      { id: 'site' as Tab, label: t.site },
    ];
  });

  private readonly rows = computed(() =>
    this.store.camps().map((camp) => {
      const bookings = this.store.bookingsOf(camp.id);
      return {
        camp,
        phase: campPhase(camp, this.store.today()),
        people: campCounts(bookings).people,
        todos: campTodos(
          camp,
          bookings,
          this.store.settings(),
          this.store.today(),
        ),
      };
    }),
  );
  protected readonly coming = computed(() =>
    this.rows().filter((r) => r.phase !== 'past' && !r.camp.cancelled),
  );
  protected readonly past = computed(() =>
    this.rows()
      .filter((r) => r.phase === 'past' || r.camp.cancelled)
      .reverse(),
  );
  protected readonly full = computed(() => {
    const today = this.store.today();
    return fullNights(
      this.store.camps(),
      (id) => campCounts(this.store.bookingsOf(id)).people,
      this.store.settings().capacity,
    ).filter((n) => n.night >= today);
  });

  constructor() {
    void this.store.load();
    void this.look();
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      this.tab.set(q.get('tab') === 'site' ? 'site' : 'camps');
      const day = q.get('new');
      if (day && isDate(day)) {
        this.firstNight.set(day);
        this.planning.set(true);
      }
    });
    effect(() => {
      if (this.arrived()) untracked(() => void this.store.load());
    });
  }

  private readonly settings = viewChild(CampSettingsForm);
  private readonly unsaved = viewChild.required(Unsaved);
  /** The camping site's settings hold something nobody saved. */
  protected readonly dirty = computed(() => !!this.settings()?.changed());

  /** Leaving the page, or its settings, asks first when they changed. */
  mayLeave(): boolean | Promise<boolean> {
    return !this.dirty() || this.unsaved().ask();
  }

  protected readonly saveFirst = async (): Promise<boolean> => {
    await this.settings()?.save();
    return !this.dirty();
  };

  protected async setTab(tab: Tab): Promise<void> {
    if (tab !== this.tab() && !(await this.mayLeave())) return;
    void this.router.navigate([], {
      queryParams: { tab: tab === 'camps' ? null : tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Cancelled: back to the calendar if that is where it came from. */
  protected leave(): void {
    this.planning.set(false);
    this.toCalendar.go(this.route);
  }

  protected planned(id: string): void {
    this.planning.set(false);
    const camp = this.store.camps().find((c) => c.id === id);
    if (this.toCalendar.go(this.route, camp?.startsOn)) return;
    void this.router.navigate(['/camps', id]);
  }

  protected phaseText(c: Camp, phase: CampPhase): string {
    const t = this.i18n.t();
    return c.cancelled ? t.cancelled : t.phases[phase];
  }

  /** What the website has to do with it; each part may not be theirs. */
  private async look(): Promise<void> {
    if (this.session.can('bookings.manage')) {
      const requests = await this.site.requests().catch(() => []);
      this.asking.set(
        requests.filter((r) => r.nights && !r.campId && r.status === 'new')
          .length,
      );
    }
    if (this.session.can('site.manage')) {
      const edition = await this.site.edition().catch(() => null);
      this.inActivities.set(
        edition
          ? edition.draft.activities.some(
              (a) => a.kind === 'camping' && a.visible,
            )
          : null,
      );
    }
  }
}
