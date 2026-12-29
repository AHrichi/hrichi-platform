import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import type { EventView } from '@ah/products/lasertag/domain';
import type { Tournament } from '@ah/products/lasertag/domain/tournament';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession } from '../../state/barq-session';
import { TournamentBoard } from '../../ui/tournament-board';

const MINUTE_MS = 60_000;
/** Games start early and end late: the scores follow a while around them. */
const AROUND_MS = 60 * MINUTE_MS;

/**
 * An evening's tournament on everyone's phone. While it's on, the scores
 * are read again each minute, unless nobody is looking at the page.
 */
@Component({
  selector: 'lt-event-cup',
  imports: [TournamentBoard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tournament(); as t) {
      <section aria-labelledby="cup-title">
        <h2 id="cup-title">{{ i18n.t().evening.cup }}</h2>
        @if (live()) {
          <p class="hint">{{ i18n.t().evening.cupLive }}</p>
        }
        <lt-tournament-board [tournament]="t" />
      </section>
    }
  `,
  styleUrl: '../screen.scss',
  styles: `
    section {
      display: grid;
      gap: var(--space-3);
    }
  `,
  host: { '(document:visibilitychange)': 'look()' },
})
export class EventCup {
  protected readonly i18n = inject(BarqI18n);
  private readonly session = inject(BarqSession);
  readonly event =
    input.required<Pick<EventView, 'id' | 'start' | 'end' | 'status'>>();

  protected readonly tournament = signal<Tournament | null>(null);
  protected readonly live = signal(false);
  private readAt = 0;

  constructor() {
    // The page reads its events again after each answer: the same event.
    let shown = '';
    effect(() => {
      const { id } = this.event();
      if (id === shown) return;
      shown = id;
      untracked(() => void this.read());
    });
    const timer = setInterval(() => this.look(), MINUTE_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Reads the scores again when they may have changed since. */
  protected look(): void {
    if (document.hidden || !this.isOn()) return;
    if (Date.now() - this.readAt >= MINUTE_MS - 1_000) void this.read();
  }

  private isOn(): boolean {
    const { start, end, status } = this.event();
    const now = Date.now();
    return (
      status === 'announced' &&
      now >= Date.parse(start) - AROUND_MS &&
      now <= Date.parse(end) + AROUND_MS
    );
  }

  private async read(): Promise<void> {
    this.readAt = Date.now();
    this.live.set(this.isOn());
    const { id } = this.event();
    try {
      const view = await (await this.session.api()).tournament(id);
      if (id === this.event().id) this.tournament.set(view.tournament);
    } catch {
      // No connection: the last scores stay, and the next minute asks again.
    }
  }
}
