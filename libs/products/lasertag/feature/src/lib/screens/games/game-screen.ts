import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  HIT_ZONES,
  layoutFor,
  type MatchView,
  type ModeId,
  topZone,
} from '@ah/products/lasertag/domain';
import { AhAlert } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';
import { ArenaMap } from '../../ui/arena-map';
import { MatchRecap } from '../../ui/match-recap';

/**
 * One game: the result, the scoreboard, and the reader's own game in full,
 * with where they went. The heat map is the reader's alone (ADR-0033).
 */
@Component({
  selector: 'lt-game-screen',
  imports: [AhAlert, ArenaMap, MatchRecap, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './game-screen.html',
  styleUrls: ['../screen.scss', './game-screen.scss'],
})
export class GameScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  private readonly venue = inject(VenueToday);

  /** From the route (`/games/:id`). */
  private readonly id =
    inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly game = signal<MatchView | null>(null);
  protected readonly missing = signal(false);
  protected readonly zones = HIT_ZONES;

  constructor() {
    queueMicrotask(() => void this.load());
  }

  private async load(): Promise<void> {
    try {
      this.game.set(await (await this.session.api()).match(this.id));
    } catch {
      this.missing.set(true);
    }
  }

  protected readonly result = computed(() => {
    const game = this.game();
    if (!game) return '';
    const results = this.i18n.t().results;
    if (game.winner.startsWith('slot:')) {
      const slot = Number(game.winner.slice(5));
      const name = game.players.find((p) => p.slot === slot)?.name ?? '?';
      return results.solo(this.i18n.ltr(name));
    }
    return (
      (results as unknown as Record<string, string>)[game.winner] ?? game.winner
    );
  });

  /** Real gear doesn't know where players are: no map, no distance then. */
  protected readonly placed = computed(
    () => this.game()?.mine?.heatmap.counts.some((n) => n > 0) ?? false,
  );

  protected readonly mapped = computed(
    () => this.placed() && this.venue.opens('heatmap'),
  );

  /** The heat map in words: where the reader spent most of the game. */
  protected readonly heatText = computed(() => {
    const game = this.game();
    const mine = game?.mine;
    if (!game || !mine) return '';
    const top = topZone(mine.heatmap, layoutFor(game.arena));
    const t = this.i18n.t().game;
    return top
      ? t.heatmapAlt(
          this.i18n.t().zones[top.zone],
          this.i18n.num(Math.round(top.share * 100)),
        )
      : t.heatmapEmpty;
  });

  protected readonly nemesis = computed(() =>
    this.nameOf(this.game()?.mine?.stats.nemesis),
  );
  protected readonly victim = computed(() =>
    this.nameOf(this.game()?.mine?.stats.victim),
  );

  private nameOf(slot: number | null | undefined): string | null {
    if (slot === null || slot === undefined) return null;
    return this.game()?.players.find((p) => p.slot === slot)?.name ?? null;
  }

  protected mode(id: string): string {
    return this.i18n.t().modes[id as ModeId] ?? id;
  }

  protected team(id: string): string {
    return (this.i18n.t().teams as Record<string, string>)[id] ?? id;
  }

  protected percent(share: number): string {
    return `${this.i18n.num(share * 100)} %`;
  }

  protected clock(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  /** +12, −3, ±0: which way the game moved your skill. */
  protected signed(delta: number): string {
    const n = this.i18n.num(Math.abs(delta));
    return delta > 0 ? `+${n}` : delta < 0 ? `−${n}` : `±${n}`;
  }
}
