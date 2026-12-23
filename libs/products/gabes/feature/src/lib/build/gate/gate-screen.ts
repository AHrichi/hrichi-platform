import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ScanConflict } from '@ah/products/gabes/domain';
import { seatsLabel } from '@ah/products/gabes/domain/site';
import { AhBadge, AhButton } from '@ah/ui';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { ParkSession } from '../../park/park-session';
import { SITE_ADMIN } from '../website/site-admin.token';
import { GATE_COPY, type GateRow, GateStore } from './gate-store';
import { PageLead } from '../help/page-lead';

/**
 * The ticket gate's first page (ADR-0045): tonight's and the coming movie
 * nights, each one's tickets downloaded while there is signal, and for the
 * bookings team, the tickets let in twice.
 */
@Component({
  selector: 'ga-gate-screen',
  imports: [PageLead, AhBadge, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gate-screen.html',
  styleUrls: ['../build.scss', './gate-screen.scss'],
})
export class GateScreen {
  protected readonly app = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  private readonly store = inject(GateStore);
  private readonly site = inject(SITE_ADMIN);

  protected readonly t = computed(() => GATE_COPY[this.app.lang()]);
  protected readonly rows = signal<readonly GateRow[] | null>(null);
  protected readonly online = signal(true);
  protected readonly conflicts = signal<readonly ScanConflict[] | null>(null);
  protected readonly notes = signal<Readonly<Record<string, string>>>({});
  protected readonly busy = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly failure = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    const { rows, online } = await this.store.nights();
    this.rows.set(rows);
    this.online.set(online);
    if (online && this.session.can('bookings.manage')) {
      await this.loadConflicts();
    }
  }

  private async loadConflicts(): Promise<void> {
    try {
      this.conflicts.set(await this.site.scanConflicts());
    } catch {
      this.conflicts.set(null);
    }
  }

  protected when(iso: string): string {
    return `${this.app.day(iso.slice(0, 10))} · ${this.app.time(iso)}`;
  }

  protected time(iso: string): string {
    return this.app.time(iso);
  }

  protected seats(c: ScanConflict): string {
    return seatsLabel(c.seats, null, this.app.lang());
  }

  protected money(millimes: number): string {
    return this.app.money(millimes);
  }

  protected num(n: number): string {
    return this.app.num(n);
  }

  protected note(id: string, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.notes.update((n) => ({ ...n, [id]: value }));
  }

  protected async resolve(c: ScanConflict): Promise<void> {
    this.busy.set(c.id);
    this.failure.set('');
    try {
      await this.site.resolveScanConflict(
        c.id,
        (this.notes()[c.id] ?? '').trim().slice(0, 500),
      );
      this.conflicts.update(
        (list) => list?.filter((x) => x.id !== c.id) ?? null,
      );
      this.message.set(this.t().resolved);
    } catch {
      this.failure.set(this.t().failed);
    } finally {
      this.busy.set(null);
    }
  }
}
