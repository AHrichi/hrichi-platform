import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  holdsSeats,
  type SiteBooking,
  type SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  type BookingStatus,
  payByLabel,
  seatsLabel,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { AhButton } from '@ah/ui';
import { SITE_ADMIN } from '../website/site-admin.token';
import { WEBSITE_COPY, WebsiteI18n } from '../website/website-i18n';
import { RefCard } from '../search/ref-card';

/**
 * Who booked one movie night: their seats, whether they paid, and what the
 * team may do about it. On the film's own page and on Requests.
 */
@Component({
  selector: 'ga-night-bookings',
  imports: [AhButton, RefCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './night-bookings.html',
  styleUrls: ['../build.scss', '../website/requests-screen.scss'],
})
export class NightBookings {
  protected readonly copy = inject(WebsiteI18n);
  private readonly remote = inject(SITE_ADMIN);

  readonly night = input.required<SiteScreening | null>();
  readonly bookings = input.required<readonly SiteBooking[]>();
  /** A booking as it now is: whoever holds the list replaces it. */
  readonly changed = output<SiteBooking>();

  protected readonly busy = signal(false);
  protected readonly problem = signal('');

  /** "A4, A5, A6", never the stored "chairs:A4". */
  protected seatsOf(seats: readonly string[], n: SiteScreening | null): string {
    return seatsLabel(seats, n?.seating ?? null, this.copy.lang());
  }

  protected async setBooking(
    b: SiteBooking,
    status: BookingStatus,
  ): Promise<void> {
    await this.run(async () => {
      await this.remote.setBookingStatus(b.id, status, b.staffNote);
      this.changed.emit({ ...b, status });
    });
  }

  /** What the booking is now: one past its time to pay reads "expired". */
  protected statusOf(b: SiteBooking): BookingStatus {
    return b.status === 'booked' && !holdsSeats(b) ? 'expired' : b.status;
  }

  /** Waiting to be paid: booked, with a time to pay, not paid yet. */
  protected toPay(b: SiteBooking): boolean {
    return this.statusOf(b) === 'booked' && !!b.payBy && !b.paidAt;
  }

  protected payByText(b: SiteBooking): string {
    return b.payBy ? payByLabel(b.payBy, this.copy.lang()) : '';
  }

  /** A reminder to pay, on WhatsApp, in the visitor's language. */
  protected remind(b: SiteBooking): string | null {
    if (!b.phone || !b.payBy) return null;
    const words = WEBSITE_COPY[b.lang].requests;
    return whatsAppLink(
      b.phone,
      words.replyPay(b.name, b.code, payByLabel(b.payBy, b.lang)),
    );
  }

  protected async setPaid(b: SiteBooking, paid: boolean): Promise<void> {
    await this.run(async () => {
      const paidAt = await this.remote.setBookingPaid(b.id, paid);
      this.changed.emit({ ...b, paidAt });
    });
  }

  private async run(work: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      await work();
    } catch (error) {
      this.problem.set(this.copy.failure(error));
    } finally {
      this.busy.set(false);
    }
  }
}
