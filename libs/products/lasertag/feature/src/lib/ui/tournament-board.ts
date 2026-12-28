import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import {
  champion,
  nextGame,
  type Seat,
  startOf,
  tableOf,
  teamIn,
  type Tournament,
} from '@ah/products/lasertag/domain/tournament';
import { BarqI18n } from '../i18n/barq-i18n';
import { EVENING_EN } from '../i18n/evening-words';

const letterOf = (group: number) => String.fromCharCode(65 + group);

/** Who sits here: a team, or the place it will come from. */
export function seatName(t: Tournament, seat: Seat): string {
  const words = EVENING_EN.tournament;
  const team = teamIn(t, seat);
  if (team !== null) return t.teams[team];
  if (seat.from === 'group') {
    const group = letterOf(seat.group);
    return seat.place === 0 ? words.firstOf(group) : words.secondOf(group);
  }
  if (seat.from === 'draw') return '';
  const game = String(t.games.findIndex((g) => g.id === seat.game) + 1);
  return seat.from === 'winner' ? words.winnerOf(game) : words.loserOf(game);
}

/** "Group A", "Semi-final"; nothing for a league, where all are the same. */
export function stageName(game: Tournament['games'][number]): string {
  const words = EVENING_EN.tournament;
  if (game.stage === 'league') return '';
  return game.group === null
    ? words.stages[game.stage]
    : words.group(letterOf(game.group));
}

/**
 * A tournament to follow: who leads, who plays next and when, and every
 * score. Whoever keeps the scores presses a game to write it.
 */
@Component({
  selector: 'lt-tournament-board',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tournament-board.html',
  styleUrl: './tournament-board.scss',
  // Only English words exist for it so far (`EVENING_EN`).
  host: { lang: 'en', dir: 'ltr' },
})
export class TournamentBoard {
  private readonly i18n = inject(BarqI18n);
  readonly tournament = input.required<Tournament>();
  /** Games can be pressed, to write their score. */
  readonly keeping = input(false);
  /** The game whose score is being written. */
  readonly picked = input<string | null>(null);
  readonly pick = output<string>();

  protected readonly t = EVENING_EN.tournament;
  protected readonly winner = computed(() => {
    const t = this.tournament();
    const team = champion(t);
    return team === null ? null : this.t.champion(t.teams[team]);
  });

  protected readonly tables = computed(() => {
    const t = this.tournament();
    if (t.format === 'knockout') return [];
    const n = (value: number) => this.i18n.num(value);
    const groups =
      t.format === 'league'
        ? [null]
        : [...new Set(t.games.flatMap((g) => g.group ?? []))].sort();
    return groups.map((group) => ({
      id: group ?? 0,
      name: group === null ? this.t.table : this.t.group(letterOf(group)),
      rows: tableOf(t, group).map((row, i) => {
        const difference = row.scored - row.against;
        return {
          team: row.team,
          place: n(i + 1),
          name: t.teams[row.team],
          played: n(row.played),
          won: n(row.won),
          drawn: n(row.drawn),
          lost: n(row.lost),
          difference: difference > 0 ? `+${n(difference)}` : n(difference),
          points: n(row.points),
        };
      }),
    }));
  });

  protected readonly games = computed(() => {
    const t = this.tournament();
    const next = nextGame(t)?.id;
    return t.games.map((g, i) => ({
      id: g.id,
      number: this.i18n.num(i + 1),
      time: this.i18n.venueTime(startOf(t, i)),
      stage: stageName(g),
      a: seatName(t, g.a),
      b: seatName(t, g.b),
      ready: teamIn(t, g.a) !== null && teamIn(t, g.b) !== null,
      score: g.score && g.score.map((s) => this.i18n.num(s)),
      /** 1 when the first team won, -1 the second, 0 neither. */
      won: g.score ? Math.sign(g.score[0] - g.score[1]) : 0,
      next: g.id === next,
    }));
  });
}
