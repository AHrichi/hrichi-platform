import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  Career,
  MatchListItem,
  ModeId,
} from '@ah/products/lasertag/domain';
import { AhAlert } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';

/** The player's career at a glance, then every game, newest first. */
@Component({
  selector: 'lt-games-screen',
  imports: [AhAlert, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './games-screen.html',
  styleUrls: ['../screen.scss', './games-screen.scss'],
})
export class GamesScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);

  protected readonly games = signal<readonly MatchListItem[] | null>(null);
  protected readonly career = signal<Career | null>(null);
  protected readonly problem = signal<string | null>(null);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      const [games, career] = await Promise.all([
        api.myMatches(),
        api.career(),
      ]);
      this.games.set(games);
      this.career.set(career);
    } catch (error) {
      this.problem.set(this.i18n.error(problemOf(error).code));
    }
  }

  protected mode(id: string): string {
    return this.i18n.t().modes[id as ModeId] ?? id;
  }

  protected minutes(seconds: number): string {
    return this.i18n.t().games.minutes(this.i18n.num(seconds / 60));
  }

  protected percent(share: number): string {
    return `${this.i18n.num(share * 100)} %`;
  }

  protected hours(seconds: number): string {
    const minutes = Math.round(seconds / 60);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
  }
}
