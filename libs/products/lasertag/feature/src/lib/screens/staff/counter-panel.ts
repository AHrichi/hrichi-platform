import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  type BookingView,
  COUPON_KINDS,
  type CouponBody,
  type CouponKind,
  type CouponView,
  FIRST_VENUE_BOOKING,
  FIRST_VENUE_SLUG,
  type FightResult,
  localDay,
  themeOn,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhFoldSection } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { LobbyLink } from '../../state/lobby-link';
import { VenueToday } from '../../state/venue-today';

type Api = Awaited<ReturnType<BarqSession['api']>>;

/**
 * The counter's bookings and coupons: the day's bookings, a booking found
 * by the code on a player's screen, a clan fight's result, and, for
 * managers, the coupons. The theme's gear lights are shown for the hub.
 */
@Component({
  selector: 'lt-counter-panel',
  imports: [AhAlert, AhButton, AhFoldSection],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './counter-panel.html',
  styleUrls: ['../screen.scss', '../social.scss', './counter-panel.scss'],
})
export class CounterPanel {
  protected readonly i18n = inject(BarqI18n);
  private readonly session = inject(BarqSession);
  private readonly lobby = inject(LobbyLink);
  private readonly venue = inject(VenueToday);

  readonly manager = input(false);

  protected readonly day = signal(localDay(new Date(), FIRST_VENUE_BOOKING));
  protected readonly bookings = signal<readonly BookingView[]>([]);
  protected readonly code = signal('');
  protected readonly found = signal<BookingView | null>(null);
  protected readonly coupons = signal<readonly CouponView[]>([]);
  protected readonly made = signal<string | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly kinds = COUPON_KINDS;

  protected readonly label = signal('');
  protected readonly kind = signal<CouponKind>('percent');
  protected readonly value = signal(10);
  protected readonly campaign = signal('');
  protected readonly forHandle = signal('');
  protected readonly firstVisit = signal(false);
  protected readonly offPeak = signal(false);
  protected readonly maxUses = signal('');
  protected readonly stacks = signal(false);

  protected readonly gear = computed(() => {
    // The arena's theme is today's; other days go by the calendar.
    const today = localDay(new Date(), FIRST_VENUE_BOOKING);
    const theme =
      this.day() === today ? this.venue.theme() : themeOn(this.day());
    if (!theme) return null;
    const names = this.i18n.t().themes.leds;
    return theme.leds.map((l) => names[l]).join(', ');
  });

  constructor() {
    void this.attempt(async (api) => {
      // Between games the TV says when the next one is.
      const slots = await api.slots(FIRST_VENUE_SLUG, this.day());
      const next = slots.slots.find((s) => s.bookable && s.seatsLeft > 0);
      this.lobby.send({
        type: 'idle',
        next: next ? { start: next.start, seats: next.seatsLeft } : null,
      });
      this.bookings.set(await api.venueBookings(FIRST_VENUE_SLUG, this.day()));
      if (this.manager()) this.coupons.set(await api.coupons(FIRST_VENUE_SLUG));
    });
  }

  protected openLobby(): void {
    this.lobby.open();
  }

  protected pickDay(day: string): void {
    this.day.set(day);
    void this.attempt(async (api) =>
      this.bookings.set(await api.venueBookings(FIRST_VENUE_SLUG, day)),
    );
  }

  protected find(event: Event): void {
    event.preventDefault();
    const code = this.code().trim();
    if (!code) return;
    void this.attempt(async (api) =>
      this.found.set(await api.bookingByCode(FIRST_VENUE_SLUG, code)),
    );
  }

  protected result(booking: BookingView, result: FightResult): void {
    if (!booking.fightId) return;
    const fightId = booking.fightId;
    void this.attempt(async (api) => {
      await api.fightResult(fightId, result);
      this.found.set(null);
    });
  }

  protected makeCoupon(event: Event): void {
    event.preventDefault();
    const body: CouponBody = {
      label: this.label(),
      kind: this.kind(),
      value: this.value(),
      ...(this.campaign().trim() ? { code: this.campaign().trim() } : {}),
      ...(this.forHandle().trim()
        ? { forHandle: this.forHandle().trim() }
        : {}),
      firstVisitOnly: this.firstVisit(),
      hours: this.offPeak() ? [14, 18] : null,
      maxUses: Number(this.maxUses()) > 0 ? Number(this.maxUses()) : null,
      stacks: this.stacks(),
    };
    void this.attempt(async (api) => {
      const made = await api.createCoupon(FIRST_VENUE_SLUG, body);
      this.made.set(made.code ?? null);
      this.label.set('');
      this.campaign.set('');
      this.forHandle.set('');
      this.coupons.set(await api.coupons(FIRST_VENUE_SLUG));
    });
  }

  protected toggle(coupon: CouponView, active: boolean): void {
    void this.attempt(async (api) => {
      const updated = await api.setCouponActive(coupon.id, active);
      this.coupons.update((l) =>
        l.map((c) => (c.id === updated.id ? updated : c)),
      );
    });
  }

  protected couponValue(c: CouponView): string {
    if (c.kind === 'percent') return `${this.i18n.num(c.value)} %`;
    if (c.kind === 'amount') return this.i18n.money(c.value, 'TND');
    return '';
  }

  private async attempt(work: (api: Api) => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      await work(await this.session.api());
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    } finally {
      this.busy.set(false);
    }
  }
}
