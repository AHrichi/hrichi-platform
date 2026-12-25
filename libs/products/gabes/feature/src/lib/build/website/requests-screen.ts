import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import type { Lang, Screening } from '@ah/products/gabes/domain';
import {
  type OpenDay,
  type OpenDaySignup,
  type OpenDaySignupStatus,
  REQUEST_STATUSES,
  type RequestStatus,
  type ReservationRequest,
  dayAndTime,
  signedPeople,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import {
  TICKET_STATES,
  type TicketState,
  ticketState,
  type SiteBooking,
  type SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  AhButton,
  AhHint,
  AhSegmentedControl,
  type AhTabItem,
  AhTabs,
  type FilterChip,
  type FilterChipTone,
  FilterChips,
} from '@ah/ui';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { CAMP_REMOTE } from '../camps/camp-store';
import { CAMPS_COPY } from '../camps/camps-i18n';
import { NotificationInvite } from '../notifications/notification-invite';
import { TeamNotifications } from '../notifications/team-notifications';
import { NightBookings } from '../film/night-bookings';
import { BuildIcon } from '../shared/build-icon';
import { ChairTickets } from './chair-tickets';
import { SITE_ADMIN } from './site-admin.token';
import { isolate } from '../../i18n/isolate';
import { WEBSITE_COPY, WebsiteI18n } from './website-i18n';
import { PageLead } from '../help/page-lead';
import { RefCard } from '../search/ref-card';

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

/** A ticket state's colour, the same as its card's. */
const TICKET_TONES: Record<TicketState, FilterChipTone> = {
  'to-pay': 'warning',
  paid: 'success',
  booked: 'info',
  used: 'neutral',
  cancelled: 'danger',
  expired: 'special',
};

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
    NightBookings,
    RefCard,
    NgTemplateOutlet,
    FilterChips,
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
  private readonly park = inject(PARK_REMOTE);
  private readonly session = inject(ParkSession);
  /** Making a group's camp also needs `camps.manage`. */
  protected readonly mayCamp = this.session.can('camps.manage');
  /** A film has its own page for whoever plans the movie nights. */
  protected readonly mayFilm = this.session.can('screenings.manage');
  protected readonly camping = computed(
    () => CAMPS_COPY[this.copy.lang()].request,
  );

  protected readonly moves: readonly RequestStatus[] = [
    'confirmed',
    'declined',
    'done',
  ];
  /** `?view=`: the tab a notification or the search opens. */
  protected readonly view = signal<View>('requests');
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

  /** The cinema tickets' states shown: all at first. */
  protected readonly ticketStates =
    signal<readonly TicketState[]>(TICKET_STATES);
  /** A name, phone or ticket code to find. */
  protected readonly ticketQuery = signal('');
  protected readonly filtering = computed(
    () =>
      this.ticketStates().length < TICKET_STATES.length ||
      this.ticketQuery().trim().length > 0,
  );
  /** Each state's chip, with how many tickets are in it. */
  protected readonly ticketChips = computed<FilterChip<TicketState>[]>(() => {
    const words = this.copy.t().requests.tickets.states;
    const count = new Map<TicketState, number>();
    for (const b of this.bookings()) {
      const s = ticketState(b);
      count.set(s, (count.get(s) ?? 0) + 1);
    }
    return TICKET_STATES.map((value) => ({
      value,
      tone: TICKET_TONES[value],
      label: `${words[value]} (${this.copy.build.n(count.get(value) ?? 0, 0)})`,
    }));
  });
  /** The tickets the filters let through. */
  private readonly shownBookings = computed(() => {
    const on = new Set(this.ticketStates());
    const q = this.ticketQuery().trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return this.bookings().filter(
      (b) =>
        on.has(ticketState(b)) &&
        (!q ||
          b.name.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          (digits.length >= 3 &&
            (b.phone ?? '').replace(/\D/g, '').includes(digits))),
    );
  });
  protected readonly ticketCount = computed(() => ({
    shown: this.shownBookings().length,
    all: this.bookings().length,
  }));

  protected resetTickets(): void {
    this.ticketStates.set(TICKET_STATES);
    this.ticketQuery.set('');
  }

  /** Every film's title and time, those the website has dropped too. */
  private readonly films = signal<readonly Screening[]>([]);

  /**
   * Tickets by film, the next one first. A coming one with no ticket yet is
   * listed too, so its chair tickets can be printed.
   */
  protected readonly byNight = computed(() => {
    const soon = Date.now() - 3 * 3_600_000;
    const nights = new Map(this.nights().map((n) => [n.id, n]));
    const films = new Map(this.films().map((f) => [f.id, f]));
    const lists = new Map<string, SiteBooking[]>();
    // A coming night with no ticket shows, to print its chairs; not while
    // the list is filtered, when only the tickets that match count.
    if (!this.filtering()) {
      for (const n of this.nights()) {
        if (!n.cancelled && Date.parse(n.startsAt) > soon) lists.set(n.id, []);
      }
    }
    for (const b of this.shownBookings()) {
      const list = lists.get(b.screeningId) ?? [];
      list.push(b);
      lists.set(b.screeningId, list);
    }
    const r = this.copy.t().requests;
    const all = [...lists.entries()].map(([id, list]) => {
      const night = nights.get(id) ?? null;
      const about = night ?? films.get(id);
      return {
        id,
        list,
        night,
        startsAt: about?.startsAt ?? '',
        title: about
          ? `${isolate(about.title)} · ${this.copy.when(about.startsAt)}`
          : r.unknownFilm,
      };
    });
    const by = (a: { startsAt: string }, b: { startsAt: string }) =>
      a.startsAt.localeCompare(b.startsAt);
    const over = (g: { startsAt: string }) => !(Date.parse(g.startsAt) > soon);
    return {
      coming: all.filter((g) => !over(g)).sort(by),
      past: all.filter(over).sort((a, b) => by(b, a)),
    };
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
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((q) => {
        const view = VIEWS.find((v) => v === q.get('view'));
        if (view) this.show(view);
        // The one looked for may be answered already, or filtered out.
        if (q.get('find')) {
          this.filter.set('all');
          this.resetTickets();
        }
      });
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

  /** Another tab: the chair tickets being printed are put away. */
  protected show(view: View): void {
    this.printing.set(null);
    this.view.set(view);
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

  protected bookingChanged(b: SiteBooking): void {
    this.bookings.update((all) => all.map((x) => (x.id === b.id ? b : x)));
  }

  protected async refresh(): Promise<void> {
    await this.run(() => this.fetch());
  }

  private async fetch(keepNotes = false): Promise<void> {
    const [requests, bookings, nights, signups, edition, films] =
      await Promise.all([
        this.remote.requests(),
        this.remote.bookings(),
        this.remote.screenings().catch(() => [] as readonly SiteScreening[]),
        // Not migrated yet, or no right to it: the tab stays away.
        this.remote
          .openDaySignups()
          .catch(() => [] as readonly OpenDaySignup[]),
        this.remote.edition().catch(() => null),
        // Only for the names of the films that are over.
        this.park
          .screenings()
          .then((log) => log.screenings)
          .catch(() => [] as readonly Screening[]),
      ]);
    this.requests.set(requests);
    this.bookings.set(bookings);
    this.nights.set(nights);
    this.films.set(films);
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
