import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EventView } from '@ah/products/lasertag/domain';
import { BarqI18n, VENUE_ZONE } from '../i18n/barq-i18n';
import { EVENING_EN } from '../i18n/evening-words';
import { InEnglish } from './in-english';

/** One evening at a glance; the whole card leads to it (ADR-0070). */
@Component({
  selector: 'lt-event-card',
  imports: [InEnglish, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let e = event();
    @let d = date();
    <article class="event" [class.quiet]="quiet()">
      <time class="date" [attr.datetime]="e.start">
        <span>{{ d.weekday }}</span>
        <strong>{{ d.day }}</strong>
        <span>{{ d.month }}</span>
      </time>
      <div class="what">
        <p class="kind">
          <span ltEnglish>{{ words.kinds[e.kind] }}</span>
        </p>
        <p>
          <a class="title" dir="auto" [routerLink]="['/events', e.id]">{{
            e.title
          }}</a>
        </p>
        <p>
          <span class="hour">{{ i18n.venueTime(e.start) }}</span>
          ·
          <span dir="auto">{{ e.place }}</span>
        </p>
        <!-- One line at most: what matters now. -->
        @switch (state()) {
          @case ('cancelled') {
            <p class="state off">{{ i18n.t().bookings.cancelled }}</p>
          }
          @case ('on') {
            <p class="state good">
              <span ltEnglish>{{ words.on }}</span>
            </p>
          }
          @case ('results') {
            <p class="state">
              <span ltEnglish>{{ words.results }}</span>
            </p>
          }
          @case ('coming') {
            <p class="state good">
              <span ltEnglish>{{ words.coming }}</span>
            </p>
          }
          @case ('open') {
            <p class="state">{{ i18n.t().book.seats(i18n.num(left())) }}</p>
          }
        }
      </div>
    </article>
  `,
  styleUrl: './event-card.scss',
})
export class EventCard {
  protected readonly i18n = inject(BarqI18n);
  protected readonly words = EVENING_EN;

  readonly event = input.required<EventView>();
  /** Whether the reader said they are coming. */
  readonly going = input(false);

  /** The day at the venue, wherever the phone is. */
  protected readonly date = computed(() => {
    const start = new Date(this.event().start);
    const part = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(this.i18n.locale(), {
        ...options,
        timeZone: VENUE_ZONE,
      }).format(start);
    return {
      weekday: part({ weekday: 'short' }),
      day: part({ day: 'numeric' }),
      month: part({ month: 'short' }),
    };
  });
  protected readonly left = computed(() =>
    Math.max(0, this.event().places - this.event().going),
  );
  protected readonly state = computed(() => {
    const e = this.event();
    const now = Date.now();
    if (e.status === 'cancelled') return 'cancelled';
    if (Date.parse(e.end) <= now) return e.drawn ? 'results' : 'over';
    if (Date.parse(e.start) <= now) return 'on';
    return this.going() ? 'coming' : 'open';
  });
  /** Nothing to do there any more. */
  protected readonly quiet = computed(() =>
    ['cancelled', 'results', 'over'].includes(this.state()),
  );
}
