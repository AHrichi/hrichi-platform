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
  kitsOf,
  localDay,
  openingList,
} from '@ah/products/lasertag/domain';
import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { AhAlert, AhButton, AhProgressBar } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueDesk } from '../../state/venue-desk';
import { TeamI18n } from '../team-i18n';

/** What needs someone now: the session, the bookings, the gear, the list. */
@Component({
  selector: 'lt-today-page',
  imports: [AhAlert, AhButton, AhProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss'],
})
export class TodayPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);
  private readonly session = inject(BarqSession);

  protected readonly bookings = signal<readonly BookingView[] | null>(null);
  protected readonly problem = signal<string | null>(null);

  protected readonly kits = computed(() =>
    kitsOf(this.desk.venue()?.gear ?? []),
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
  protected readonly opening = computed(() => {
    const venue = this.desk.venue();
    return venue
      ? openingList({
          maps: venue.maps,
          gear: venue.gear,
          calendarSet: venue.calendarSet,
          teamSize: venue.team.length,
          checks: venue.checks,
        })
      : [];
  });
  protected readonly done = computed(
    () => this.opening().filter((l) => l.done).length,
  );
  protected readonly next = computed(() => {
    const line = this.opening().find((l) => !l.done);
    return line ? this.team.t().venue.checks[line.id][0] : null;
  });
  protected readonly guides = GUIDES.filter((g) => g.kind === 'run');

  constructor() {
    void this.loadBookings();
  }

  private async loadBookings(): Promise<void> {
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
