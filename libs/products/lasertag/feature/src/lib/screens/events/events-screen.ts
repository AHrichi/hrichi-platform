import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { EVENING_EN } from '../../i18n/evening-words';
import { Evenings } from '../../state/evenings';
import { EventCard } from '../../ui/event-card';
import { InEnglish } from '../../ui/in-english';
import { FollowCard } from './follow-card';

/**
 * Every evening the venue announced: the next ones first, a way to hear
 * about the ones after, then those that were (ADR-0070).
 */
@Component({
  selector: 'lt-events-screen',
  imports: [AhAlert, AhButton, EventCard, FollowCard, InEnglish],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <h1>
        <span ltEnglish>{{ words.title }}</span>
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
            <span ltEnglish>{{ words.none }}</span>
          </p>
        }
        <lt-follow-card />
        @if (evenings.past().length > 0) {
          <section class="past" aria-labelledby="past-title">
            <h2 id="past-title">
              <span ltEnglish>{{ words.past }}</span>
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
            <span ltEnglish>{{ words.retry }}</span>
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
  protected readonly words = EVENING_EN;

  constructor() {
    this.evenings.show();
  }

  protected load(): void {
    void this.evenings.load();
  }
}
