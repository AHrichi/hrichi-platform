import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type IncidentLog,
  type ParkRegister,
  remoteErrorKind,
  type ScreeningLog,
} from '@ah/products/gabes/data-access';
import {
  cinemaSummary,
  type DashboardDays,
  type Drill,
  INCIDENT_KINDS,
  incidentSummary,
  parkDay,
  periodOf,
  type RideTotal,
  ridesSummary,
  safetySummary,
} from '@ah/products/gabes/domain';
import { AhButton, AhFoldSection } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

/** What each card reads; null while loading or when it couldn't be read. */
interface Sources {
  readonly rides: readonly RideTotal[] | null;
  readonly incidents: IncidentLog | null;
  readonly screenings: ScreeningLog | null;
  readonly register: ParkRegister | null;
  readonly drills: readonly Drill[] | null;
}

const NOTHING: Sources = {
  rides: null,
  incidents: null,
  screenings: null,
  register: null,
  drills: null,
};

/**
 * Feature 20: the owner's dashboard (`staff.manage`). Rides, movie
 * nights, incidents and safety for the last 7 or 30 days, compared with
 * the period before, and what needs a look first. Built from what the
 * app records; takings and visitors wait for features 19 and V2.
 */
@Component({
  selector: 'ga-dashboard-screen',
  imports: [AhFoldSection, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-screen.html',
  styleUrls: ['../inputs/inputs.scss', './dashboard-screen.scss'],
})
export class DashboardScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly kinds = INCIDENT_KINDS;

  protected readonly days = signal<DashboardDays>(7);
  private readonly sources = signal<Sources>(NOTHING);
  protected readonly loading = signal(false);
  protected readonly offline = signal(false);
  private readonly now = signal(new Date());

  private readonly today = computed(() => parkDay(this.now()));
  protected readonly period = computed(() =>
    periodOf(this.today(), this.days()),
  );

  protected readonly rides = computed(() => {
    const totals = this.sources().rides;
    return totals ? ridesSummary(totals, this.period()) : null;
  });

  protected readonly cinema = computed(() => {
    const log = this.sources().screenings;
    return log
      ? cinemaSummary(log.screenings, log.counts, this.period(), this.now())
      : null;
  });

  protected readonly incidents = computed(() => {
    const log = this.sources().incidents;
    return log
      ? incidentSummary(log.incidents, log.notes, this.period())
      : null;
  });

  protected readonly safety = computed(() => {
    const { register, drills } = this.sources();
    if (!register || !drills || !this.board.loaded()) return null;
    return safetySummary(
      {
        plans: register.plans,
        inspections: register.inspections,
        equipment: register.equipment,
        equipmentChecks: register.equipmentChecks,
        wear: register.wear,
        qualifications: this.board.qualifications(),
        drills,
      },
      this.today(),
    );
  });

  /** What needs a look, worst first; empty when all is well. */
  protected readonly attention = computed(() => {
    const t = this.i18n.t().dashboard;
    const s = this.safety();
    const i = this.incidents();
    const items: { text: string; link: string; level: 'danger' | 'warning' }[] =
      [];
    if (s && s.inspectionsOverdue > 0) {
      items.push({
        text: t.overdueInspections(this.i18n.num(s.inspectionsOverdue)),
        link: '/inspections',
        level: 'danger',
      });
    }
    if (s && s.gearNeedsCheck > 0) {
      items.push({
        text: t.gearToCheck(this.i18n.num(s.gearNeedsCheck)),
        link: '/equipment',
        level: 'warning',
      });
    }
    if (s && s.certificatesLapsed > 0) {
      items.push({
        text: t.lapsedCertificates(this.i18n.num(s.certificatesLapsed)),
        link: '/qualifications',
        level: 'warning',
      });
    }
    if (i && i.open > 0) {
      items.push({
        text: t.openIncidents(this.i18n.num(i.open)),
        link: '/incidents',
        level: 'warning',
      });
    }
    return items;
  });

  /** Ride bars against the busiest activity. */
  protected readonly topRides = computed(() =>
    Math.max(0, ...(this.rides()?.byActivity.map((a) => a.rides) ?? [])),
  );

  constructor() {
    void this.load();
    if (!this.board.loaded()) void this.board.load();
  }

  protected choose(days: DashboardDays): void {
    this.days.set(days);
  }

  protected async load(): Promise<void> {
    this.now.set(new Date());
    this.loading.set(true);
    // The longest period and the one before it: 60 days of rides.
    const longest = periodOf(this.today(), 30);
    const [rides, incidents, screenings, register, drills] =
      await Promise.allSettled([
        this.remote.rideTotals(longest.previousFrom, longest.to),
        this.remote.incidents(),
        this.remote.screenings(),
        this.remote.register(),
        this.remote.drills(),
      ]);
    const ok = <T>(r: PromiseSettledResult<T>): T | null =>
      r.status === 'fulfilled' ? r.value : null;
    this.sources.set({
      rides: ok(rides),
      incidents: ok(incidents),
      screenings: ok(screenings),
      register: ok(register),
      drills: ok(drills),
    });
    this.offline.set(
      [rides, incidents, screenings, register, drills].some(
        (r) =>
          r.status === 'rejected' && remoteErrorKind(r.reason) === 'offline',
      ),
    );
    this.loading.set(false);
  }

  /** "Up 12% on the period before", or why there's no comparison. */
  protected change(change: number | null): string {
    const t = this.i18n.t().dashboard;
    if (change === null) return t.noComparison;
    if (change === 0) return t.same;
    const percent = this.i18n.num(Math.abs(change));
    return change > 0 ? t.up(percent) : t.down(percent);
  }

  protected activityName(id: string): string {
    return this.board.activity(id)?.name[this.i18n.lang()] ?? '—';
  }

  protected bar(rides: number): number {
    const top = this.topRides();
    return top === 0 ? 0 : Math.round((100 * rides) / top);
  }

  protected seats(entries: number, capacity: number): string {
    return this.i18n.num(
      capacity === 0 ? 0 : Math.round((100 * entries) / capacity),
    );
  }

  protected day(day: string): string {
    return this.i18n.day(day);
  }

  protected occurredDay(iso: string): string {
    return this.i18n.day(parkDay(new Date(iso)));
  }
}
