import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { IncidentLog } from '@ah/products/gabes/data-access';
import type { Incident } from '@ah/products/gabes/domain';
import { AhBadge, AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { CheckSync } from '../park/check-sync';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';
import { IncidentNotice, IncidentView, KIND_VARIANT } from './incident-view';

interface Row {
  readonly incident: Incident;
  /** Still on this phone. */
  readonly waiting: boolean;
  readonly closed: boolean;
}

/**
 * Feature 9: the incident log, newest first. Reports still on this phone
 * show at the top until they're sent. Staff see their own reports; people
 * with `incidents.manage` see them all (the database decides).
 */
@Component({
  selector: 'ga-incidents-screen',
  imports: [AhBadge, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './incidents-screen.html',
  styleUrls: [
    '../inputs/inputs.scss',
    '../register/register.scss',
    './incidents.scss',
  ],
})
export class IncidentsScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  protected readonly view = inject(IncidentView);
  private readonly board = inject(ParkBoard);
  private readonly sync = inject(CheckSync);
  private readonly remote = inject(PARK_REMOTE);
  private readonly notice = inject(IncidentNotice);

  private readonly log = signal<IncidentLog | null>(null);
  protected readonly failure = signal('');
  /** What the report screen said on its way back here. */
  protected readonly message = signal(this.notice.message());

  protected readonly loaded = computed(() => this.log() !== null);

  protected readonly rows = computed<readonly Row[]>(() => {
    const log = this.log();
    const sent = log?.incidents ?? [];
    const known = new Set(sent.map((i) => i.id));
    const waiting = this.sync
      .waitingIncidents()
      .filter((r) => !known.has(r.id))
      .map((r) => ({ incident: r.incident, waiting: true, closed: false }));
    const rows = sent.map((incident) => ({
      incident,
      waiting: false,
      closed: this.view.closed(incident, log),
    }));
    return [...waiting, ...rows].sort((a, b) =>
      b.incident.occurredAt.localeCompare(a.incident.occurredAt),
    );
  });

  constructor() {
    this.notice.message.set('');
    void this.load();
    if (!this.board.loaded()) void this.board.load();
    // A report sent from the outbox shows as sent without a reload.
    const reload = () => void this.load();
    this.sync.whenSent(reload);
    inject(DestroyRef).onDestroy(() => this.sync.stopWhenSent(reload));
  }

  protected variant(row: Row) {
    return KIND_VARIANT[row.incident.kind];
  }

  private async load(): Promise<void> {
    try {
      this.log.set(await this.remote.incidents());
      this.failure.set('');
    } catch {
      this.log.update((l) => l ?? { incidents: [], notes: [] });
      this.failure.set(this.i18n.t().incident.offline);
    }
  }
}
