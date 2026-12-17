import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type DayHours,
  hoursOn,
  isOpenAt,
  type OpeningException,
  PARK_TEXT_KEYS,
  parkClock,
  parkDay,
  type Period,
  type Price,
  upcomingExceptions,
  WEEKDAYS,
} from '@ah/products/gabes/domain';
import { AhBadge, AhFoldSection } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkSession } from '../park/park-session';
import { ParkInfoStore } from './park-info-store';

interface PriceGroup {
  readonly key: string;
  readonly name: string;
  readonly prices: readonly Price[];
}

/**
 * Feature 6, the staff's side: what to tell a visitor at the gate or on
 * the phone. Today's hours first, then the usual week and the days that
 * differ, the prices by activity, and the owner's texts. Kept on the
 * phone for when the signal goes.
 */
@Component({
  selector: 'ga-park-info-screen',
  imports: [AhFoldSection, AhBadge, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './park-info-screen.html',
  styleUrls: ['../inputs/inputs.scss', './park-info-screen.scss'],
})
export class ParkInfoScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  protected readonly store = inject(ParkInfoStore);
  private readonly board = inject(ParkBoard);
  private readonly now = signal(new Date());
  protected readonly weekdays = WEEKDAYS;
  /** Texts for visitors; the notice is the team's, shown on the board. */
  protected readonly textKeys = PARK_TEXT_KEYS.filter((k) => k !== 'notice');

  protected readonly today = computed<DayHours | null>(() => {
    const info = this.store.info();
    return info
      ? hoursOn(parkDay(this.now()), info.week, info.exceptions)
      : null;
  });

  protected readonly openNow = computed(() => {
    const today = this.today();
    return today !== null && isOpenAt(today, parkClock(this.now()));
  });

  protected readonly upcoming = computed<readonly OpeningException[]>(() => {
    const info = this.store.info();
    return info ? upcomingExceptions(info.exceptions, parkDay(this.now())) : [];
  });

  /** The whole park first, then each activity in the board's order. */
  protected readonly priceGroups = computed<readonly PriceGroup[]>(() => {
    const prices = this.store.info()?.prices ?? [];
    const lang = this.i18n.lang();
    const groups: PriceGroup[] = [];
    const park = prices.filter((p) => p.activityId === null);
    if (park.length > 0) {
      groups.push({
        key: 'park',
        name: this.i18n.t().park.wholePark,
        prices: park,
      });
    }
    for (const a of this.board.activities()) {
      const mine = prices.filter((p) => p.activityId === a.id);
      if (mine.length > 0) {
        groups.push({ key: a.id, name: a.name[lang], prices: mine });
      }
    }
    // A price for an activity no longer listed still shows.
    const known = new Set(groups.flatMap((g) => g.prices.map((p) => p.id)));
    const rest = prices.filter((p) => !known.has(p.id));
    if (rest.length > 0 && this.board.loaded()) {
      groups.push({ key: 'other', name: '—', prices: rest });
    }
    return groups;
  });

  constructor() {
    void this.store.load();
    if (!this.board.loaded()) void this.board.load();
  }

  protected periods(periods: readonly Period[]): string {
    const t = this.i18n.t().park;
    return this.i18n.list(periods.map((p) => t.period(p.opens, p.closes)));
  }

  protected weekdayPeriods(weekday: number): readonly Period[] {
    return (this.store.info()?.week ?? [])
      .filter((p) => p.weekday === weekday)
      .sort((a, b) => a.opens.localeCompare(b.opens));
  }

  protected exceptionHours(x: OpeningException): string {
    const t = this.i18n.t().park;
    return x.closed || x.opens === null || x.closes === null
      ? t.closed
      : t.period(x.opens, x.closes);
  }
}
