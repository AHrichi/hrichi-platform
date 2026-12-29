import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type BookingView,
  FIRST_VENUE_BOOKING,
  isOver,
  kitsOf,
  localDay,
} from '@ah/products/lasertag/domain';
import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { AhAlert, AhButton, AhProgressBar } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueDesk } from '../../state/venue-desk';
import { LtIcon } from '../../ui/icon';
import { EventDesk } from '../events/event-desk';
import { Finder } from '../find/finder';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';
import { WayDesk } from '../way/way-desk';
import { WayWords } from '../way/way-words';

/** What needs someone now: the session, the bookings, the gear, the way. */
@Component({
  selector: 'lt-today-page',
  imports: [
    AhAlert,
    AhButton,
    AhProgressBar,
    LtIcon,
    NgTemplateOutlet,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss', './today-page.scss'],
})
export class TodayPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);
  protected readonly way = inject(WayDesk);
  protected readonly finder = inject(Finder);
  private readonly events = inject(EventDesk);
  private readonly words = inject(WayWords);
  private readonly session = inject(BarqSession);

  protected readonly bookings = signal<readonly BookingView[] | null>(null);
  protected readonly problem = signal<string | null>(null);

  /** The kits that exist. */
  protected readonly kits = computed(() =>
    kitsOf(this.desk.venue()?.gear ?? []).filter((k) => !k.planned),
  );
  protected readonly ready = computed(
    () => this.kits().filter((k) => k.ready).length,
  );
  protected readonly waiting = computed(() =>
    this.kits()
      .filter((k) => !k.ready)
      .map((k) => k.number)
      .join(', '),
  );
  protected readonly next = computed(() => {
    const next = this.way.next();
    return next && this.words.of(next.id);
  });
  /** No kit to hand out yet: the project itself comes first. */
  protected readonly building = computed(
    () => !this.desk.current() && this.desk.readyVests() === 0,
  );
  /** The next evening people were told about. */
  protected readonly event = computed(() => {
    const now = new Date();
    const next = (this.events.view()?.events ?? [])
      .filter((e) => e.status === 'announced' && !isOver(e, now))
      .sort((a, b) => a.start.localeCompare(b.start))[0];
    if (!next) return null;
    const t = this.team.t().events;
    const n = (value: number) => this.i18n.num(value);
    const day = localDay(new Date(next.start), FIRST_VENUE_BOOKING);
    return {
      title: next.title,
      when: `${this.i18n.day(day)}, ${this.i18n.venueTime(next.start)}`,
      place: next.place,
      going: t.going(n(next.going), n(next.places)),
      link: [pageOf('events').path, next.id],
      games: next.kind === 'tournament',
    };
  });
  protected readonly guides = GUIDES.filter((g) => g.kind === 'run');

  constructor() {
    void this.loadBookings();
    // The way's own look at the events is the one the card shows.
    void this.way.load();
  }

  private async loadBookings(): Promise<void> {
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      const day = localDay(new Date(), FIRST_VENUE_BOOKING);
      const all = await api.venueBookings(this.desk.slug, day);
      this.bookings.set(
        all
          .filter((b) => b.status !== 'cancelled')
          .sort((a, b) => a.start.localeCompare(b.start)),
      );
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    }
  }
}
