import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { Lang } from '@ah/products/gabes/domain';
import {
  type BookingStatus,
  type OpenDay,
  type OpenDaySignup,
  type OpenDaySignupStatus,
  REQUEST_STATUSES,
  type RequestStatus,
  type ReservationRequest,
  dayAndTime,
  payByLabel,
  seatsLabel,
  signedPeople,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import {
  holdsSeats,
  type SiteBooking,
  type SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  AhButton,
  AhHint,
  AhSegmentedControl,
  type AhTabItem,
  AhTabs,
} from '@ah/ui';
import { ParkSession } from '../../park/park-session';
import { CAMP_REMOTE } from '../camps/camp-store';
import { CAMPS_COPY } from '../camps/camps-i18n';
import { NotificationInvite } from '../notifications/notification-invite';
import { TeamNotifications } from '../notifications/team-notifications';
import { BuildIcon } from '../shared/build-icon';
import { ChairTickets } from './chair-tickets';
import { SITE_ADMIN } from './site-admin.token';
import { WEBSITE_COPY, WebsiteI18n } from './website-i18n';
import { PageLead } from '../help/page-lead';

const VIEWS = ['requests', 'bookings', 'openday'] as const;
type View = (typeof VIEWS)[number];
type Filter = RequestStatus | 'all';

/** A day as the visitor reads it, in their language. */
function dayIn(lang: Lang, day: string): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN' : lang, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

/**
 * What visitors asked for on the website, and the cinema seats they booked
 * (ADR-0041). The team answers on WhatsApp, the free way, then marks the
 * request. Needs `bookings.manage`; the database checks it.
 */
@Component({
  selector: 'ga-requests-screen',
  imports: [
    PageLead,
    AhButton,
    AhSegmentedControl,
    AhTabs,
    ChairTickets,
    NotificationInvite,
    RouterLink,
    AhHint,
    BuildIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './requests-screen.html',
  styleUrls: ['../build.scss', './requests-screen.scss'],
})
export class RequestsScreen {
  protected readonly copy = inject(WebsiteI18n);
  private readonly remote = inject(SITE_ADMIN);
  private readonly arrived = inject(TeamNotifications).arrived;
  private readonly camps = inject(CAMP_REMOTE);
  private readonly router = inject(Router);
  /** Making a group's camp also needs `camps.manage`. */
  protected readonly mayCamp = inject(ParkSession).can('camps.manage');
  protected readonly camping = computed(
    () => CAMPS_COPY[this.copy.lang()].request,
  );

  protected readonly moves: readonly RequestStatus[] = [
    'confirmed',
    'declined',
    'done',
  ];
  /** `?view=`: the tab a notification opens. */
  protected readonly view = signal<View>(
    VIEWS.find(
      (v) => v === inject(ActivatedRoute).snapshot.queryParamMap.get('view'),
    ) ?? 'requests',
  );
  protected readonly filter = signal<Filter>('new');
  protected readonly requests = signal<readonly ReservationRequest[]>([]);
  protected readonly bookings = signal<readonly SiteBooking[]>([]);
  protected readonly nights = signal<readonly SiteScreening[]>([]);
  protected readonly signups = signal<readonly OpenDaySignup[]>([]);
  /** The open day as the site has it, for its limit (ADR-0043). */
  protected readonly openDay = signal<OpenDay | null>(null);
  protected readonly notes = signal<Readonly<Record<string, string>>>({});
  /** The request just answered: said at the top, with a way back. */
  protected readonly answered = signal<ReservationRequest | null>(null);
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  /** The night whose chair tickets are being printed, or null. */
  protected readonly printing = signal<string | null>(null);

  protected readonly tabs = computed<readonly AhTabItem<View>[]>(() => {
    const r = this.copy.t().requests;
    return [
      {
        id: 'requests',
        label: r.tabRequests,
        count:
          this.requests().filter((x) => x.status === 'new').length || undefined,
      },
      { id: 'bookings', label: r.tabBookings },
      ...(this.signups().length || this.openDay()?.enabled
        ? [{ id: 'openday' as View, label: r.tabOpenDay }]
        : []),
    ];
  });

  protected readonly filters = computed(() => {
    const r = this.copy.t().requests;
    return [
      ...REQUEST_STATUSES.map((value) => ({
        value: value as Filter,
        label: r.statuses[value],
      })),
      { value: 'all' as Filter, label: r.filterAll },
    ];
  });

  protected readonly shown = computed(() => {
    const f = this.filter();
    return this.requests().filter((r) => f === 'all' || r.status === f);
  });

  /**
   * Tickets by night, the next night first. A coming night with no ticket
   * yet is listed too, so its chair tickets can be printed.
   */
  protected readonly byNight = computed(() => {
    const nights = new Map(this.nights().map((n) => [n.id, n]));
    const groups = new Map<string, SiteBooking[]>();
    const soon = Date.now() - 3 * 3_600_000;
    for (const n of this.nights()) {
      if (!n.cancelled && Date.parse(n.startsAt) > soon) groups.set(n.id, []);
    }
    for (const b of this.bookings()) {
      const list = groups.get(b.screeningId) ?? [];
      list.push(b);
      groups.set(b.screeningId, list);
    }
    return [...groups.entries()]
      .map(([id, list]) => ({ id, night: nights.get(id) ?? null, list }))
      .sort((a, b) =>
        (a.night?.startsAt ?? '').localeCompare(b.night?.startsAt ?? ''),
      );
  });

  protected readonly printingNight = computed(() => {
    const id = this.printing();
    return id ? (this.nights().find((n) => n.id === id) ?? null) : null;
  });
  protected readonly printingBookings = computed(() =>
    this.bookings().filter((b) => b.screeningId === this.printing()),
  );

  /** Sign-ups by day, the coming day first; cancelled ones last in each. */
  protected readonly signupsByDay = computed(() => {
    const days = new Map<string, OpenDaySignup[]>();
    for (const s of this.signups()) {
      const list = days.get(s.day) ?? [];
      list.push(s);
      days.set(s.day, list);
    }
    const rank = (s: OpenDaySignup) => (s.status === 'cancelled' ? 1 : 0);
    return [...days.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([day, list]) => ({
        day,
        people: signedPeople(list),
        list: [...list].sort((a, b) => rank(a) - rank(b)),
      }));
  });

  constructor() {
    void this.load();
    // A notification while the page is open: the new booking shows by itself,
    // and notes being typed stay.
    effect(() => {
      if (this.arrived())
        untracked(() => void this.fetch(true).catch(() => null));
    });
  }

  /** The limit, when the open day set on the site is this one. */
  protected limitFor(day: string): number | null {
    const o = this.openDay();
    return o && o.day === day ? o.limit : null;
  }

  protected dayTitle(day: string): string {
    return dayIn(this.copy.lang(), day);
  }

  /** How a sign-up reads in the shared card colours. */
  protected cardStatus(s: OpenDaySignup): string {
    return s.status === 'signed'
      ? 'booked'
      : s.status === 'came'
        ? 'used'
        : 'cancelled';
  }

  /** WhatsApp, in the visitor's language, with their reference. */
  protected replySignup(s: OpenDaySignup): string | null {
    const words = WEBSITE_COPY[s.lang].requests;
    return whatsAppLink(
      s.phone,
      words.replyOpenDay(s.name, dayIn(s.lang, s.day), s.ref),
    );
  }

  protected async setSignup(
    s: OpenDaySignup,
    status: OpenDaySignupStatus,
  ): Promise<void> {
    await this.run(async () => {
      await this.remote.setOpenDaySignupStatus(s.id, status);
      this.signups.update((all) =>
        all.map((x) => (x.id === s.id ? { ...x, status } : x)),
      );
    });
  }

  /** A night can have chair tickets until it is over or cancelled. */
  protected printable(n: SiteScreening | null): boolean {
    return (
      !!n && !n.cancelled && Date.parse(n.startsAt) > Date.now() - 3 * 3_600_000
    );
  }

  /** After printing: the list again, quietly, so the new tickets show. */
  protected async reload(): Promise<void> {
    try {
      await this.fetch();
    } catch (error) {
      this.problem.set(this.copy.failure(error));
    }
  }

  protected value(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  protected noteOf(r: { id: string; staffNote: string }): string {
    return this.notes()[r.id] ?? r.staffNote;
  }

  protected setNote(id: string, text: string): void {
    this.notes.update((m) => ({ ...m, [id]: text }));
  }

  protected activityNames(r: ReservationRequest): string {
    return r.activities.map((a) => a.replace(/-/g, ' ')).join(', ');
  }

  /** A night was asked for: by its count, or by the activity alone. */
  protected wantsCamp(r: ReservationRequest): boolean {
    return !!r.nights || r.activities.includes('camping');
  }

  /** Confirms the request with a camp of its own, and opens it. */
  protected async makeCamp(r: ReservationRequest): Promise<void> {
    await this.run(async () => {
      const id = await this.camps.fromRequest(r.id, r.name, r.nights ?? 1);
      this.requests.update((all) =>
        all.map((x) =>
          x.id === r.id ? { ...x, status: 'confirmed', campId: id } : x,
        ),
      );
      await this.router.navigate(['/camps', id]);
    });
  }

  /** WhatsApp, with a message in the visitor's own language. */
  protected reply(r: ReservationRequest): string | null {
    const words = WEBSITE_COPY[r.lang].requests;
    const text =
      r.status === 'confirmed'
        ? words.replyConfirm(
            r.name,
            dayAndTime(r.lang, dayIn(r.lang, r.day), r.agreedTime),
          )
        : words.replyAsk(r.name);
    return whatsAppLink(r.phone, text);
  }

  /** "A4, A5, A6", never the stored "chairs:A4". */
  protected seatsOf(seats: readonly string[], n: SiteScreening | null): string {
    return seatsLabel(seats, n?.seating ?? null, this.copy.lang());
  }

  protected nightTitle(n: SiteScreening | null, id: string): string {
    return n ? `${n.title} · ${this.copy.when(n.startsAt)}` : id;
  }

  protected async setStatus(
    r: ReservationRequest,
    status: RequestStatus,
  ): Promise<void> {
    await this.run(async () => {
      const note = this.noteOf(r);
      await this.remote.setRequestStatus(r.id, status, note);
      this.requests.update((all) =>
        all.map((x) => (x.id === r.id ? { ...x, status, staffNote: note } : x)),
      );
    });
  }

  /** Yes or no, with what to do next: tell them, or take it back. */
  protected async answer(
    r: ReservationRequest,
    status: 'confirmed' | 'declined',
  ): Promise<void> {
    this.answered.set(null);
    await this.setStatus(r, status);
    const now = this.requests().find((x) => x.id === r.id);
    if (now?.status === status) this.answered.set(now);
  }

  protected async undoAnswer(r: ReservationRequest): Promise<void> {
    await this.setStatus(r, 'new');
    if (!this.problem()) this.answered.set(null);
  }

  protected async saveNote(r: ReservationRequest): Promise<void> {
    await this.setStatus(r, r.status);
  }

  protected async setBooking(
    b: SiteBooking,
    status: BookingStatus,
  ): Promise<void> {
    await this.run(async () => {
      const note = this.noteOf(b);
      await this.remote.setBookingStatus(b.id, status, note);
      this.bookings.update((all) =>
        all.map((x) => (x.id === b.id ? { ...x, status, staffNote: note } : x)),
      );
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
      this.bookings.update((all) =>
        all.map((x) => (x.id === b.id ? { ...x, paidAt } : x)),
      );
    });
  }

  protected async refresh(): Promise<void> {
    await this.run(() => this.fetch());
  }

  private async fetch(keepNotes = false): Promise<void> {
    const [requests, bookings, nights, signups, edition] = await Promise.all([
      this.remote.requests(),
      this.remote.bookings(),
      this.remote.screenings().catch(() => [] as readonly SiteScreening[]),
      // Not migrated yet, or no right to it: the tab stays away.
      this.remote.openDaySignups().catch(() => [] as readonly OpenDaySignup[]),
      this.remote.edition().catch(() => null),
    ]);
    this.requests.set(requests);
    this.bookings.set(bookings);
    this.nights.set(nights);
    this.signups.set(signups);
    this.openDay.set(edition?.draft.openDay ?? null);
    if (!keepNotes) this.notes.set({});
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

  private async load(): Promise<void> {
    try {
      await this.fetch();
    } catch (error) {
      this.problem.set(this.copy.failure(error));
    } finally {
      this.loaded.set(true);
    }
  }
}
