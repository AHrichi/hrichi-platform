import { computed, inject, Injectable, signal } from '@angular/core';
import type { ParkDay } from '@ah/products/gabes/data-access';
import {
  type Activity,
  type ActivityStatus,
  activityStatus,
  type CheckEvent,
  type Duty,
  type DutyRole,
  type InspectionPlan,
  inspectionStatus,
  parkDay,
  ridesOn,
  type WindReading,
} from '@ah/products/gabes/domain';
import { CheckSync } from '../park/check-sync';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';

export interface CrewMember {
  readonly role: DutyRole;
  readonly name: string;
}

export interface BoardRow {
  readonly activity: Activity;
  readonly status: ActivityStatus;
  readonly crew: readonly CrewMember[];
  /** A passed checklist saved on this phone but not yet on the server. */
  readonly savedOnPhone: boolean;
  /** Why the server refused this activity's checks, if it did. */
  readonly refused: readonly string[];
}

/**
 * Today's park, and what each activity may do. The rules are the domain's
 * `activityStatus`, the same the server applies (review §3.2).
 *
 * Checks still on this phone count one way only: a failure closes the
 * activity at once (fail-safe), but a pass waits until the server has it,
 * so an offline phone records and never authorises.
 */
@Injectable({ providedIn: 'root' })
export class ParkBoard {
  private readonly remote = inject(PARK_REMOTE);
  private readonly sync = inject(CheckSync);
  private readonly session = inject(ParkSession);
  private readonly day = signal<ParkDay | null>(null);
  private readonly now = signal(new Date());

  readonly isDemo = this.remote.isDemo;
  readonly failed = signal(false);
  readonly loaded = computed(() => this.day() !== null);
  /** The last thing done, read out to screen readers on the board. */
  readonly announcement = signal('');
  readonly checklists = computed(() => this.day()?.checklists ?? []);
  readonly activities = computed(() => this.day()?.activities ?? []);

  constructor() {
    this.sync.whenSent(() => void this.load());
  }

  readonly rows = computed<readonly BoardRow[]>(() => {
    const day = this.day();
    if (!day) return [];
    const names = new Map(day.staff.map((s) => [s.id, s.fullName]));
    const today = parkDay(this.now());
    const inspections = day.plans.map((plan) => ({
      plan,
      state: inspectionStatus(plan, day.inspections, today).state,
    }));
    // Only active staff hold a post: someone deactivated after the rota was
    // set no longer counts as on duty (fail-safe).
    const duties = day.duties.filter((d) => names.has(d.staffId));
    const local = this.sync.waiting();
    const known = new Set(day.checks.map((c) => c.id));
    const knownWind = new Set(day.wind.map((w) => w.id));
    const localWind = this.sync
      .waitingWind()
      .filter((w) => !knownWind.has(w.id));
    return day.activities.map((activity) => {
      const here = local.filter(
        (c) => c.activityId === activity.id && !known.has(c.id),
      );
      const localFailures: CheckEvent[] = here.filter((c) => !c.passed);
      return {
        activity,
        status: activityStatus({
          activity,
          checks: [
            ...day.checks.filter((c) => c.activityId === activity.id),
            ...localFailures,
          ],
          duties,
          qualifications: day.qualifications,
          // A gust over this activity's limit pauses it at once; a calm one
          // waits for the server, like a passed check (fail-safe).
          wind: [
            ...day.wind,
            ...localWind.filter(
              (w) =>
                activity.windLimitKmh !== null &&
                w.gustKmh > activity.windLimitKmh,
            ),
          ],
          now: this.now(),
          windMaxAgeMinutes: day.windMaxAgeMinutes,
          inspections,
        }),
        crew: duties
          .filter((d) => d.activityId === activity.id)
          .map((d) => ({ role: d.role, name: names.get(d.staffId) ?? '' })),
        savedOnPhone: here.some((c) => c.passed && c.status === 'pending'),
        refused: here
          .filter((c) => c.status === 'rejected')
          .map((c) => c.error ?? ''),
      };
    });
  });

  /** The latest reading, this phone's unsent ones included. */
  readonly lastGust = computed<WindReading | null>(() => {
    const wind = [...(this.day()?.wind ?? []), ...this.sync.waitingWind()];
    return (
      [...wind].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null
    );
  });

  async load(): Promise<void> {
    this.failed.set(false);
    try {
      const day = await this.remote.today();
      this.now.set(new Date());
      this.day.set(day);
    } catch {
      this.failed.set(true);
    }
  }

  activity(id: string): Activity | null {
    return this.activities().find((a) => a.id === id) ?? null;
  }

  /**
   * Who is recording. Sign-in comes next; until then the demo uses its
   * first made-up person.
   */
  currentStaffId(): string {
    return this.session.me()?.staffId ?? 'unknown';
  }

  /** An inspection plan, for naming it in a reason. */
  plan(id: string): InspectionPlan | null {
    return this.day()?.plans.find((p) => p.id === id) ?? null;
  }

  /** The check behind a `failed-check` reason, wherever it is now. */
  check(id: string): CheckEvent | null {
    return (
      this.day()?.checks.find((c) => c.id === id) ??
      this.sync.waiting().find((c) => c.id === id) ??
      null
    );
  }

  /**
   * Rides at an activity today: the server's, plus taps still on this
   * phone (refused ones left out).
   */
  ridesToday(activityId: string): number {
    const server = this.day()?.rides ?? [];
    const known = new Set(server.map((r) => r.id));
    const waiting = this.sync
      .waitingRides()
      .filter((r) => !known.has(r.id) && r.status !== 'rejected');
    return ridesOn(activityId, parkDay(new Date()), [...server, ...waiting]);
  }

  /** A ride tap from this phone: saved here first, then sent. */
  async recordRide(activityId: string, delta: 1 | -1): Promise<void> {
    await this.sync.saveRide({
      id: crypto.randomUUID(),
      activityId,
      delta,
      at: new Date().toISOString(),
      by: this.currentStaffId(),
    });
  }

  /** A gust reading from this phone: saved here first, then sent. */
  async recordWind(gustKmh: number): Promise<void> {
    await this.sync.saveWind({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      gustKmh,
      by: this.currentStaffId(),
    });
  }

  /** Today's rota, saved whole. Needs a connection; throws a RemoteError. */
  async saveRota(duties: readonly Duty[]): Promise<void> {
    await this.remote.saveRota(parkDay(new Date()), duties);
    await this.load();
  }

  readonly duties = computed(() => this.day()?.duties ?? []);
  /** Every certificate on record, for the rota and the qualifications screen. */
  readonly qualifications = computed(() => this.day()?.qualifications ?? []);
  readonly staff = computed(() => this.day()?.staff ?? []);

  /** A check from this phone: saved here first, then sent. */
  async record(check: CheckEvent): Promise<void> {
    await this.sync.save(check);
  }

  /**
   * A failed check from the board: the activity closes until someone allowed
   * to clears it.
   */
  async reportFault(activityId: string, note: string): Promise<void> {
    await this.record({
      id: crypto.randomUUID(),
      activityId,
      kind: 'during-day',
      passed: false,
      at: new Date().toISOString(),
      by: this.currentStaffId(),
      note,
    });
  }
}
