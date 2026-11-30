import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ActivityState, StatusReason } from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ActivityIcon } from '../ui/activity-icon';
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

  constructor() {
    void this.board.load();
  }

  protected variant(state: ActivityState): BadgeVariant {
    return VARIANT[state];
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
