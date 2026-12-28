import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  BOARD_SCOPES,
  type BoardPeriod,
  type BoardScope,
  type BoardView,
  FIRST_VENUE_SLUG,
  type LaunchFeature,
} from '@ah/products/lasertag/domain';
import { ActivatedRoute } from '@angular/router';
import { AhAlert, AhSegmentedControl } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';

/** Boards of people who can only find each other once their feature is open. */
const NEEDS: Partial<Record<BoardScope, LaunchFeature>> = {
  friends: 'friends',
  clan: 'clans',
};

/**
 * Who is on top: this venue or the whole country, this week, season or
 * all time. Weekly is first, so a newcomer can lead something.
 */
@Component({
  selector: 'lt-board-screen',
  imports: [AhAlert, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-screen.html',
  styleUrls: ['../screen.scss', './board-screen.scss'],
})
export class BoardScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  private readonly venue = inject(VenueToday);

  /** `?scope=friends` from a link opens that board. */
  protected readonly scope = signal<BoardScope>(
    scopeFrom(inject(ActivatedRoute).snapshot.queryParamMap.get('scope')),
  );
  protected readonly period = signal<BoardPeriod>('week');
  protected readonly view = signal<BoardView | null>(null);
  protected readonly problem = signal<string | null>(null);
  private asked = 0;

  protected readonly scopes = computed(() => {
    const s = this.i18n.t().board.scopes;
    return BOARD_SCOPES.filter((value) => {
      const needs = NEEDS[value];
      return !needs || this.venue.opens(needs);
    }).map((value) => ({ value, label: s[value] }));
  });
  protected readonly periods = computed(() => {
    const p = this.i18n.t().board.periods;
    return [
      { value: 'week' as const, label: p.week },
      { value: 'season' as const, label: p.season },
      { value: 'all' as const, label: p.all },
    ];
  });

  constructor() {
    void this.load();
  }

  protected setScope(scope: BoardScope): void {
    this.scope.set(scope);
    void this.load();
  }

  protected setPeriod(period: BoardPeriod): void {
    this.period.set(period);
    void this.load();
  }

  /** The latest choice wins: an older answer arriving late is dropped. */
  private async load(): Promise<void> {
    if (!this.session.player()) return;
    const ask = ++this.asked;
    this.view.set(null);
    this.problem.set(null);
    try {
      const api = await this.session.api();
      const view = await api.leaderboard(
        FIRST_VENUE_SLUG,
        this.scope(),
        this.period(),
      );
      if (ask === this.asked) this.view.set(view);
    } catch (error) {
      if (ask === this.asked) {
        this.problem.set(this.i18n.error(problemOf(error).code));
      }
    }
  }
}

function scopeFrom(value: string | null): BoardScope {
  return BOARD_SCOPES.find((s) => s === value) ?? 'venue';
}
