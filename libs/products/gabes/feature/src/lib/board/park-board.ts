import { computed, inject, Injectable, signal } from '@angular/core';
import type { ParkDay } from '@ah/products/gabes/data-access';
import {
  type Activity,
  type ActivityStatus,
  activityStatus,
  type CheckEvent,
  type DutyRole,
  type WindReading,
} from '@ah/products/gabes/domain';
import { CheckSync } from '../park/check-sync';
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
    const local = this.sync.waiting();
    const known = new Set(day.checks.map((c) => c.id));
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
          duties: day.duties,
          wind: day.wind,
          now: this.now(),
          windMaxAgeMinutes: day.windMaxAgeMinutes,
        }),
        crew: day.duties
          .filter((d) => d.activityId === activity.id)
          .map((d) => ({ role: d.role, name: names.get(d.staffId) ?? '' })),
        savedOnPhone: here.some((c) => c.passed && c.status === 'pending'),
        refused: here
          .filter((c) => c.status === 'rejected')
          .map((c) => c.error ?? ''),
      };
    });
  });

  readonly lastGust = computed<WindReading | null>(() => {
    const wind = this.day()?.wind ?? [];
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
    return this.day()?.staff[0]?.id ?? 'unknown';
  }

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
