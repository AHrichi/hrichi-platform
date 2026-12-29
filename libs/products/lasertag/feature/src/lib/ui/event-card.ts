import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EventView } from '@ah/products/lasertag/domain';
import { BarqI18n, dateFormat, VENUE_ZONE } from '../i18n/barq-i18n';

const DAY_MS = 86_400_000;

/** One evening at a glance; the whole card leads to it (ADR-0070). */
@Component({
  selector: 'lt-event-card',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let e = event();
    @let d = date();
    @let words = i18n.t().evening;
    <article class="event" [class.quiet]="quiet()">
      <time class="date" [attr.datetime]="e.start">
        <span>{{ d.weekday }}</span>
        <strong>{{ d.day }}</strong>
        <span>{{ d.month }}</span>
      </time>
      <div class="what">
        <p class="kind">
          {{ words.kinds[e.kind] }}
        </p>
        <p>
          <a class="title" dir="auto" [routerLink]="['/events', e.id]">{{
            e.title
          }}</a>
        </p>
        <p>
          @if (inDays(); as days) {
            <span class="hour">{{ days }}</span>
            ·
          }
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
              {{ words.on }}
            </p>
          }
          @case ('results') {
            <p class="state">
              {{ words.results }}
            </p>
          }
          @case ('coming') {
            <p class="state good">
              {{ words.coming }}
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

  readonly event = input.required<EventView>();
  /** Whether the reader said they are coming. */
  readonly going = input(false);

  /** The day at the venue, wherever the phone is. */
  protected readonly date = computed(() => {
    const start = new Date(this.event().start);
    const part = (options: Intl.DateTimeFormatOptions) =>
      dateFormat(this.i18n.locale(), {
        ...options,
        timeZone: VENUE_ZONE,
      }).format(start);
    return {
      weekday: part({ weekday: 'short' }),
      day: part({ day: 'numeric' }),
      month: part({ month: 'short' }),
    };
  });
  /** "tomorrow", "in 7 days": closer than a date for the coming weeks. */
  protected readonly inDays = computed(() => {
    const day = (at: Date) => Date.parse(`${this.i18n.venueDay(at)}T12:00:00Z`);
    const days = Math.round(
      (day(new Date(this.event().start)) - day(new Date())) / DAY_MS,
    );
    return days >= 0 && days <= 14 ? this.i18n.inDays(days) : null;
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
