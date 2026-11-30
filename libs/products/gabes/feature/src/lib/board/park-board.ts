import { computed, inject, Injectable, signal } from '@angular/core';
import type { ParkDay } from '@ah/products/gabes/data-access';
import {
  type Activity,
  type ActivityStatus,
  activityStatus,
  type DutyRole,
  type WindReading,
} from '@ah/products/gabes/domain';
import { PARK_REMOTE } from '../park/park-remote.token';

export interface CrewMember {
  readonly role: DutyRole;
  readonly name: string;
}

export interface BoardRow {
  readonly activity: Activity;
  readonly status: ActivityStatus;
  readonly crew: readonly CrewMember[];
}

/**
 * Today's park, and what each activity may do. The rules are the domain's
 * `activityStatus`, the same the server applies (review §3.2).
 */
@Injectable({ providedIn: 'root' })
export class ParkBoard {
  private readonly remote = inject(PARK_REMOTE);
  private readonly day = signal<ParkDay | null>(null);
  private readonly now = signal(new Date());

  readonly isDemo = this.remote.isDemo;
  readonly failed = signal(false);
  readonly loaded = computed(() => this.day() !== null);

  readonly rows = computed<readonly BoardRow[]>(() => {
    const day = this.day();
    if (!day) return [];
    const names = new Map(day.staff.map((s) => [s.id, s.fullName]));
    return day.activities.map((activity) => ({
      activity,
      status: activityStatus({
        activity,
        checks: day.checks.filter((c) => c.activityId === activity.id),
        duties: day.duties,
        wind: day.wind,
        now: this.now(),
        windMaxAgeMinutes: day.windMaxAgeMinutes,
      }),
      crew: day.duties
        .filter((d) => d.activityId === activity.id)
        .map((d) => ({ role: d.role, name: names.get(d.staffId) ?? '' })),
    }));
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

  /**
   * A failed check from the board: the activity closes until someone allowed
   * to clears it. Who reported it comes from sign-in once that exists; the
   * demo uses its first made-up person.
   */
  async reportFault(activityId: string, note: string): Promise<void> {
    const day = this.day();
    const by = day?.staff[0]?.id ?? 'unknown';
    await this.remote.recordCheck({
      id: crypto.randomUUID(),
      activityId,
      kind: 'during-day',
      passed: false,
      at: new Date().toISOString(),
      by,
      note,
    });
    await this.load();
  }
}
