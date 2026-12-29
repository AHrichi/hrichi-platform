import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MatchListItem, ProgressView } from '@ah/products/lasertag/domain';
import { AhButton, AhProgressBar } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { OpenPlaces } from '../../shell/open-places';
import { BarqSession } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';
import { GameCard } from '../../ui/game-card';
import { LtIcon } from '../../ui/icon';

/**
 * What a player comes back for (ADR-0074): the last game, how far the next
 * level is, and every other place that is open. Loaded for players only, so
 * a visitor's first page stays light.
 */
@Component({
  selector: 'lt-player-home',
  imports: [AhButton, AhProgressBar, GameCard, LtIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @if (last(); as game) {
      <section aria-labelledby="last-title">
        <h2 id="last-title">{{ t.welcome.last }}</h2>
        <lt-game-card [game]="game" />
      </section>
    } @else if (last() === null) {
      <section class="card" aria-labelledby="first-title">
        <h2 id="first-title">{{ t.welcome.first }}</h2>
        <p>{{ t.welcome.firstText }}</p>
        <div class="actions">
          <a ahButton="secondary" routerLink="/events">{{ t.games.see }}</a>
        </div>
      </section>
    }
    @if (progress(); as p) {
      <a class="card level" routerLink="/progress">
        <strong>{{ t.progress.level(i18n.num(p.level)) }}</strong>
        <ah-progress-bar
          variant="accent"
          [value]="p.xp - p.levelStartXp"
          [max]="p.nextLevelXp - p.levelStartXp"
          [hideLabel]="true"
          [label]="t.progress.xp(i18n.num(p.xp), i18n.num(p.nextLevelXp))"
        />
        <span class="hint">{{
          t.progress.toNext(
            i18n.num(p.nextLevelXp - p.xp),
            i18n.num(p.level + 1)
          )
        }}</span>
      </a>
    }
    @if (open.places().length > 0) {
      <section aria-labelledby="more-title">
        <h2 id="more-title">{{ t.welcome.more }}</h2>
        <ul class="tiles">
          @for (place of open.places(); track place.path) {
            <li>
              <a class="tile" [routerLink]="place.path">
                @if (place.icon; as icon) {
                  <lt-icon [name]="icon" />
                }
                {{ place.name }}
              </a>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styleUrl: '../screen.scss',
  styles: `
    :host,
    section {
      display: grid;
      gap: var(--space-3);
    }

    :host {
      gap: var(--space-5);
    }

    p {
      margin: 0;
    }

    .level {
      gap: var(--space-2);
      color: var(--color-text-default);
      text-decoration: none;
    }

    .level:hover,
    .tile:hover {
      border-color: var(--color-accent-default);
    }

    .level:focus-visible,
    .tile:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }

    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .tile {
      display: grid;
      gap: var(--space-2);
      align-content: center;
      min-block-size: 5.5rem;
      block-size: 100%;
      box-sizing: border-box;
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
      color: var(--color-text-default);
      font-weight: var(--font-weight-semibold);
      text-decoration: none;
    }

    .tile lt-icon {
      color: var(--color-accent-default);
    }
  `,
})
export class PlayerHome {
  protected readonly i18n = inject(BarqI18n);
  protected readonly open = inject(OpenPlaces);
  private readonly session = inject(BarqSession);
  private readonly venue = inject(VenueToday);

  /** Null when they never played; undefined until it is known. */
  protected readonly last = signal<MatchListItem | null | undefined>(undefined);
  protected readonly progress = signal<ProgressView | null>(null);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const api = await this.session.api();
      const games = await api.myMatches();
      this.last.set(games[0] ?? null);
      if (games.length > 0 && this.venue.opens('progress')) {
        this.progress.set(await api.progress());
      }
    } catch {
      // No connection: the badge and the tabs still work, and the games
      // page says what went wrong.
    }
  }
}
