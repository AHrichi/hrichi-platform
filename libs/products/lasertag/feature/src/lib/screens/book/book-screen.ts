import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  type BookingBody,
  FIRST_VENUE_BOOKING,
  FIRST_VENUE_SLUG,
  type FriendLine,
  localDay,
  PACKAGES,
  type PackageId,
  type QuoteView,
  type SlotKind,
  type SlotsView,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhSegmentedControl, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';

const DAYS_SHOWN = 14;
const QUOTE_DELAY_MS = 350;
/** How far to look for a day with room before leaving it to the reader. */
const LOOK_AHEAD = 7;

/**
 * Booking a game: a day, a slot, open play or a private group, how many,
 * a package, coupon codes and friends to invite. The price updates as
 * the choices change; the server prices it again when booking.
 */
@Component({
  selector: 'lt-book-screen',
  imports: [AhAlert, AhButton, AhSegmentedControl, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-screen.html',
  styleUrls: ['../screen.scss', '../social.scss', './book-screen.scss'],
})
export class BookScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  private readonly router = inject(Router);

  protected readonly days = Array.from({ length: DAYS_SHOWN }, (_, i) =>
    localDay(new Date(Date.now() + i * 86_400_000), FIRST_VENUE_BOOKING),
  );
  protected readonly day = signal(this.days[0]);
  protected readonly slots = signal<SlotsView | null>(null);
  /** Still looking for the first day with room. */
  private looking = true;
  protected readonly start = signal<string | null>(null);
  protected readonly kind = signal<SlotKind>('open');
  protected readonly party = signal(2);
  protected readonly packageId = signal<PackageId | null>(null);
  protected readonly codes = signal('');
  protected readonly friends = signal<readonly FriendLine[]>([]);
  protected readonly invited = signal<ReadonlySet<string>>(new Set());
  protected readonly inviteClan = signal(false);
  protected readonly inClan = signal(false);
  protected readonly quote = signal<QuoteView | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly packages = PACKAGES;
  /** Until the day's slots say how many this venue takes. */
  protected readonly usualCapacity = FIRST_VENUE_BOOKING.capacity;

  protected readonly kinds = computed(() => {
    const k = this.i18n.t().book.kinds;
    return [
      { value: 'open' as const, label: k.open },
      { value: 'private' as const, label: k.private },
    ];
  });

  private readonly body = computed<BookingBody | null>(() => {
    const start = this.start();
    if (!start) return null;
    const codes = this.codes()
      .split(/[\s,]+/)
      .filter(Boolean)
      .slice(0, 2);
    return {
      start,
      kind: this.kind(),
      party: this.party(),
      packageId: this.kind() === 'private' ? this.packageId() : null,
      codes,
      invite: [...this.invited()],
      inviteClan: this.inviteClan(),
    };
  });

  constructor() {
    effect(() => {
      const day = this.day();
      untracked(() => void this.loadDay(day));
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const body = this.body();
      clearTimeout(timer);
      if (!body) {
        this.quote.set(null);
        return;
      }
      timer = setTimeout(() => void this.price(body), QUOTE_DELAY_MS);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
    void this.loadPeople();
  }

  /** The hours still to come; a day that is over shows all of them, closed. */
  protected ahead(view: SlotsView): SlotsView['slots'] {
    const left = view.slots.filter((s) => Date.parse(s.start) > Date.now());
    return left.length > 0 ? left : view.slots;
  }

  protected pickDay(day: string): void {
    this.looking = false;
    this.day.set(day);
    this.start.set(null);
  }

  protected toggleInvite(handle: string, on: boolean): void {
    const next = new Set(this.invited());
    if (on) next.add(handle);
    else next.delete(handle);
    this.invited.set(next);
  }

  protected setPackage(value: string): void {
    this.packageId.set(value ? (value as PackageId) : null);
  }

  protected async confirm(): Promise<void> {
    const body = this.body();
    if (!body) {
      this.problem.set(this.i18n.t().book.pick);
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    try {
      const api = await this.session.api();
      const booked = await api.book(FIRST_VENUE_SLUG, body);
      await this.router.navigate(['/bookings', booked.id]);
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    } finally {
      this.busy.set(false);
    }
  }

  protected couponWhy(problem: string): string {
    return this.i18n.problem({ code: 'COUPON_INVALID', detail: problem });
  }

  private async loadDay(day: string): Promise<void> {
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      const view = await api.slots(FIRST_VENUE_SLUG, day);
      if (this.day() !== day) return;
      // Late in the evening today is over: go on to the first day with room,
      // unless the reader has already chosen a day.
      const next = this.days.indexOf(day) + 1;
      if (
        this.looking &&
        next < LOOK_AHEAD &&
        !view.slots.some((slot) => slot.bookable)
      ) {
        this.day.set(this.days[next]);
        return;
      }
      this.looking = false;
      this.slots.set(view);
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    }
  }

  private async loadPeople(): Promise<void> {
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      const [friends, clan] = await Promise.all([api.friends(), api.myClan()]);
      this.friends.set(friends.friends);
      this.inClan.set(clan.clan !== null);
    } catch {
      // Invitations are optional: booking still works without them.
    }
  }

  private async price(body: BookingBody): Promise<void> {
    try {
      const api = await this.session.api();
      const quote = await api.quote(FIRST_VENUE_SLUG, body);
      if (this.body() === body) {
        this.quote.set(quote);
        this.problem.set(null);
      }
    } catch (error) {
      if (this.body() === body) {
        this.quote.set(null);
        this.problem.set(this.i18n.problem(problemOf(error)));
      }
    }
  }
}
