import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { BookingView } from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { QrCode } from '../../ui/qr-code';

/**
 * My bookings, and one booking in full: the QR the counter scans, who is
 * invited and coming, and cancelling while it's free.
 */
@Component({
  selector: 'lt-bookings-screen',
  imports: [AhAlert, AhButton, QrCode, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bookings-screen.html',
  styleUrls: ['../screen.scss', '../social.scss', './bookings-screen.scss'],
})
export class BookingsScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);

  /** `/bookings/:id` shows one; `/bookings` lists them. */
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly list = signal<readonly BookingView[] | null>(null);
  protected readonly one = signal<BookingView | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly cancellable = computed(() => {
    const b = this.one();
    return (
      !!b &&
      b.mine &&
      b.status === 'confirmed' &&
      Date.parse(b.cancellableUntil) > Date.now()
    );
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    if (!this.session.player()) return;
    await this.attempt(async () => {
      const api = await this.session.api();
      if (this.id) this.one.set(await api.booking(this.id));
      else this.list.set(await api.myBookings());
    });
  }

  protected answer(accept: boolean): void {
    const b = this.one();
    if (!b) return;
    void this.attempt(async () =>
      this.one.set(
        await (await this.session.api()).answerBooking(b.id, accept),
      ),
    );
  }

  protected cancel(): void {
    const b = this.one();
    if (
      !b ||
      globalThis.confirm?.(this.i18n.t().bookings.cancelConfirm) === false
    )
      return;
    void this.attempt(async () =>
      this.one.set(await (await this.session.api()).cancelBooking(b.id)),
    );
  }

  protected when(b: BookingView): string {
    return this.i18n.venueDateTime(b.start);
  }

  private async attempt(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      await work();
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    } finally {
      this.busy.set(false);
    }
  }
}
