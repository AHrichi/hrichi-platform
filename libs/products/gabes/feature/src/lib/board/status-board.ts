import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type ActivityState,
  hoursOn,
  parkDay,
  type StatusReason,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ActivityIcon } from '../ui/activity-icon';
import { ParkInfoStore } from '../park-info/park-info-store';
import { ParkSession } from '../park/park-session';
import { type BoardRow, ParkBoard } from './park-board';

const VARIANT: Record<ActivityState, BadgeVariant> = {
  open: 'success',
  paused: 'warning',
  closed: 'danger',
};

/**
 * Features 8 and 12: what may run now, and why not. The state is always
 * written out, never shown by colour alone.
 */
@Component({
  selector: 'ga-status-board',
  imports: [ActivityIcon, AhBadge, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './status-board.html',
  styleUrl: './status-board.scss',
})
export class StatusBoard {
  protected readonly i18n = inject(GabesI18n);
  protected readonly board = inject(ParkBoard);
  protected readonly session = inject(ParkSession);
  private readonly park = inject(ParkInfoStore);

  /** Today's hours, as the owner set them; nothing until they have. */
  protected readonly hoursToday = computed(() => {
    const info = this.park.info();
    if (!info || (info.week.length === 0 && info.exceptions.length === 0)) {
      return null;
    }
    const day = hoursOn(parkDay(new Date()), info.week, info.exceptions);
    const t = this.i18n.t().park;
    return day.periods.length === 0
      ? t.closedToday
      : t.openToday(
          this.i18n.list(day.periods.map((p) => t.period(p.opens, p.closes))),
        );
  });

  /** The owner's notice for the team. */
  protected readonly notice = computed(
    () => this.park.info()?.texts.notice ?? null,
  );

  constructor() {
    void this.board.load();
    void this.park.load();
  }

  protected variant(state: ActivityState): BadgeVariant {
    return VARIANT[state];
  }

  /** A ride tap, kept on the phone first; said aloud for screen readers. */
  protected async ride(row: BoardRow, delta: 1 | -1): Promise<void> {
    const id = row.activity.id;
    if (delta < 0 && this.board.ridesToday(id) <= 0) return;
    await this.board.recordRide(id, delta);
    this.board.announcement.set(
      this.i18n
        .t()
        .board.rideCounted(
          row.activity.name[this.i18n.lang()],
          this.i18n.num(this.board.ridesToday(id)),
        ),
    );
  }

  /** A failure stands, and no clearance for it waits on this phone. */
  protected clearDue(row: BoardRow): boolean {
    return (
      this.session.can('checks.clear') &&
      !row.savedOnPhone &&
      row.status.reasons.some((r) => r.code === 'failed-check')
    );
  }

  /** The opening checklist is due: nothing opened it, and none waits here. */
  protected openingDue(row: BoardRow): boolean {
    return (
      this.session.can('checks.record') &&
      !row.savedOnPhone &&
      row.status.reasons.some((r) => r.code === 'no-opening-check')
    );
  }

  /** The closing checklist is due: it opened today and isn't closed yet. */
  protected closingDue(row: BoardRow): boolean {
    return (
      this.session.can('checks.record') &&
      !row.savedOnPhone &&
      !row.status.reasons.some(
        (r) => r.code === 'no-opening-check' || r.code === 'closed-for-day',
      )
    );
  }

  protected stateLabel(state: ActivityState): string {
    return this.i18n.t().board[state];
  }

  protected reasonText(reason: StatusReason): string {
    const r = this.i18n.t().reasons;
    const roles = this.i18n.t().roles;
    switch (reason.code) {
      case 'no-opening-check':
        return r.noOpeningCheck;
      case 'failed-check':
        return r.failedCheck;
      case 'closed-for-day':
        return r.closedForDay;
      case 'missing-crew':
        return r.missingCrew(
          this.i18n.list(reason.roles.map((role) => roles[role])),
        );
      case 'unqualified-crew':
        return r.unqualifiedCrew(
          this.i18n.list(reason.roles.map((role) => roles[role])),
        );
      case 'no-wind-limit':
        return r.noWindLimit;
      case 'no-wind-reading':
        return r.noWindReading;
      case 'stale-wind-reading':
        return r.staleWindReading(this.i18n.num(reason.minutes));
      case 'inspection-due': {
        const plan = this.board.plan(reason.planId);
        return r.inspectionDue(plan ? plan.title[this.i18n.lang()] : '');
      }
      case 'too-windy':
        return r.tooWindy(
          this.i18n.num(reason.gustKmh),
          this.i18n.num(reason.limitKmh),
        );
    }
  }

  protected async report(row: BoardRow): Promise<void> {
    const t = this.i18n.t();
    await this.board.reportFault(row.activity.id, t.board.faultNote);
    this.board.announcement.set(
      t.board.reportedFault(row.activity.name[this.i18n.lang()]),
    );
  }
}
