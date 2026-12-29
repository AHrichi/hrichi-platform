import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { Evenings } from '../../state/evenings';
import { EventCard } from '../../ui/event-card';
import { FollowCard } from './follow-card';

/**
 * Every evening the venue announced: the next ones first, a way to hear
 * about the ones after, then those that were (ADR-0070).
 */
@Component({
  selector: 'lt-events-screen',
  imports: [AhAlert, AhButton, EventCard, FollowCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let words = i18n.t().evening;
    <div class="screen">
      <h1>
        {{ words.title }}
      </h1>
      @if (evenings.view()) {
        @if (evenings.ahead().length > 0) {
          <ul class="cards">
            @for (e of evenings.ahead(); track e.id) {
              <li>
                <lt-event-card [event]="e" [going]="evenings.isGoing(e.id)" />
              </li>
            }
          </ul>
        } @else {
          <p class="lead">
            {{ words.none }}
          </p>
        }
        <lt-follow-card />
        @if (evenings.past().length > 0) {
          <section class="past" aria-labelledby="past-title">
            <h2 id="past-title">
              {{ words.past }}
            </h2>
            <ul class="cards">
              @for (e of evenings.past(); track e.id) {
                <li><lt-event-card [event]="e" /></li>
              }
            </ul>
          </section>
        }
      } @else if (evenings.problem(); as problem) {
        <ah-alert variant="danger">{{ i18n.problem(problem) }}</ah-alert>
        <div class="actions">
          <button ahButton="secondary" type="button" (click)="load()">
            {{ words.retry }}
          </button>
        </div>
      } @else {
        <p class="hint" role="status">…</p>
      }
    </div>
  `,
  styleUrl: '../screen.scss',
  styles: `
    .cards {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .past {
      display: grid;
      gap: var(--space-3);
    }
  `,
})
export class EventsScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly evenings = inject(Evenings);

  constructor() {
    this.evenings.show();
  }

  protected load(): void {
    void this.evenings.load();
  }
}
