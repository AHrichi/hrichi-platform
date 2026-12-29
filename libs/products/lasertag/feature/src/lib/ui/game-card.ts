import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MatchListItem, ModeId } from '@ah/products/lasertag/domain';
import { BarqI18n } from '../i18n/barq-i18n';

/** One game in a line: how it ended, in words, and the way to the rest. */
@Component({
  selector: 'lt-game-card',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().games;
    @let g = game();
    <a
      class="game"
      [routerLink]="['/games', g.id]"
      [attr.aria-label]="t.open(i18n.dateTime(g.startedAt))"
    >
      <span class="outcome" [class.won]="g.won">{{
        g.won ? t.won : t.lost
      }}</span>
      <span class="what">
        <strong>{{ t.place(g.placement, g.players) }}</strong>
        <span>{{ tally() }}</span>
        <span class="when"
          >{{ mode() }} · {{ i18n.dateTime(g.startedAt) }}</span
        >
      </span>
    </a>
  `,
  styles: `
    :host {
      display: block;
    }

    .game {
      display: grid;
      grid-template-columns: minmax(5.5rem, auto) minmax(0, 1fr);
      gap: var(--space-4);
      align-items: center;
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
      color: var(--color-text-default);
      text-decoration: none;
    }

    .game:hover {
      border-color: var(--color-accent-default);
    }

    .game:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }

    .outcome {
      padding-block: var(--space-1);
      padding-inline: var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--color-bg-raised);
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
      font-weight: var(--font-weight-semibold);
      text-align: center;
    }

    .outcome.won {
      background: var(--color-success-subtle);
      color: var(--color-success-default);
    }

    .what {
      display: grid;
      gap: 2px;
    }

    .when {
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }
  `,
})
export class GameCard {
  protected readonly i18n = inject(BarqI18n);
  readonly game = input.required<MatchListItem>();
  /** Label first: no "1 tags", in any language. */
  protected readonly tally = computed(() => {
    const { tags, deaths } = this.game();
    const label = this.i18n.t().game.columns;
    return `${label.tags} ${this.i18n.num(tags)} · ${label.deaths} ${this.i18n.num(deaths)}`;
  });
  protected readonly mode = computed(() => {
    const id = this.game().mode;
    return this.i18n.t().modes[id as ModeId] ?? id;
  });
}
