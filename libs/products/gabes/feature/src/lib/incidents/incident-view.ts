import { inject, Injectable, signal } from '@angular/core';
import type { IncidentLog } from '@ah/products/gabes/data-access';
import {
  type Incident,
  type IncidentKind,
  isIncidentClosed,
  isoToParkTime,
} from '@ah/products/gabes/domain';
import type { BadgeVariant } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';

export const KIND_VARIANT: Record<IncidentKind, BadgeVariant> = {
  injury: 'danger',
  'near-miss': 'warning',
  equipment: 'warning',
  other: 'neutral',
};

/** A line saying what was said after a report was saved. */
@Injectable({ providedIn: 'root' })
export class IncidentNotice {
  readonly message = signal('');
}

/** How a report reads on the incident screens. */
@Injectable({ providedIn: 'root' })
export class IncidentView {
  private readonly i18n = inject(GabesI18n);
  private readonly board = inject(ParkBoard);

  where(incident: Incident): string {
    const t = this.i18n.t().incident;
    if (incident.activityId === null) return t.elsewhere;
    return (
      this.board.activity(incident.activityId)?.name[this.i18n.lang()] ??
      t.elsewhere
    );
  }

  when(incident: Incident): string {
    return this.i18n
      .t()
      .incident.reportedOn(
        this.i18n.day(isoToParkTime(incident.occurredAt).slice(0, 10)),
        this.i18n.time(incident.occurredAt),
      );
  }

  closed(incident: Incident, log: IncidentLog | null): boolean {
    return log !== null && isIncidentClosed(incident.id, log.notes);
  }
}
