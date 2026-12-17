import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  lastDays,
  parkDay,
  type RideTable,
  type RideTotal,
  rideTable,
} from '@ah/products/gabes/domain';
import { AhButton, AhFoldSection } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

/**
 * Feature 16: ride counts, day by day for two weeks, and each activity's
 * share of the last 30 days. Everyone on the team reads them; the taps
 * are made on the board.
 */
@Component({
  selector: 'ga-rides-screen',
  imports: [AhFoldSection, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rides-screen.html',
  styleUrls: ['../inputs/inputs.scss', './rides-screen.scss'],
})
export class RidesScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);

  private readonly totals = signal<readonly RideTotal[] | null>(null);
  protected readonly failure = signal('');
  protected readonly loading = signal(false);
  private readonly today = signal(parkDay(new Date()));

  protected readonly fortnight = computed<RideTable | null>(() =>
    this.table(14),
  );
  protected readonly month = computed<RideTable | null>(() => this.table(30));

  /** The busiest activity's 30 days, for the bars. */
  protected readonly top = computed(() => {
    const m = this.month();
    return m
      ? Math.max(0, ...m.activities.map((a) => m.activityTotal(a.id)))
      : 0;
  });

  constructor() {
    void this.load();
    if (!this.board.loaded()) void this.board.load();
  }

  private table(days: number): RideTable | null {
    const totals = this.totals();
    if (!totals) return null;
    return rideTable(
      totals,
      this.board.activities(),
      lastDays(this.today(), days),
    );
  }

  protected async load(): Promise<void> {
    const t = this.i18n.t().rides;
    this.today.set(parkDay(new Date()));
    const days = lastDays(this.today(), 30);
    this.loading.set(true);
    this.failure.set('');
    try {
      this.totals.set(
        await this.remote.rideTotals(days.at(-1) as string, this.today()),
      );
    } catch (error) {
      this.failure.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.loading.set(false);
    }
  }

  /** "Tue 1": short enough for a phone; two weeks never repeat one. */
  protected dayLabel(day: string): string {
    return new Intl.DateTimeFormat(this.i18n.locale(), {
      weekday: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${day}T00:00:00Z`));
  }

  /** The full date, for screen readers and a long press. */
  protected dayName(day: string): string {
    return this.i18n.day(day);
  }

  protected share(total: number, all: number): string {
    const percent = all === 0 ? 0 : Math.round((100 * total) / all);
    return this.i18n
      .t()
      .rides.share(this.i18n.num(total), this.i18n.num(percent));
  }

  protected bar(total: number): number {
    const top = this.top();
    return top === 0 ? 0 : Math.round((100 * total) / top);
  }
}
