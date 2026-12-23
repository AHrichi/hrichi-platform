import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import {
  holdsSeats,
  type SiteBooking,
  type SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  absolute,
  chairLabel,
  DEFAULT_SITE_CONTENT,
  designFor,
  findSeat,
  formatDinars,
  freeChairs,
  pathOf,
  rowLetter,
  type SeatingPlan,
  type SeatRef,
  seatsOf,
  siteLogo,
  splitRow,
  text,
  type TicketFace,
  type TicketSettings,
  ticketWhen,
} from '@ah/products/gabes/domain/site';
import {
  GsTicket,
  largestSize,
  printTicketPages,
} from '@ah/products/gabes/site-ui';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { SITE_ADMIN } from './site-admin.token';
import { WebsiteI18n } from './website-i18n';

/** One ticket on the printed sheet, drawn from the owner's design. */
interface SheetTicket {
  readonly code: string;
  readonly face: TicketFace;
}

/** Ticket-size paper, one to a page, or A4 sheets cut by hand. */
type PrintOn = 'tickets' | 'sheet';
const PRINT_ON_KEY = 'gabes-chair-print-on';

function savedPrintOn(): PrintOn {
  try {
    return localStorage.getItem(PRINT_ON_KEY) === 'sheet' ? 'sheet' : 'tickets';
  } catch {
    return 'tickets';
  }
}

interface ChairRow {
  readonly letter: string;
  readonly blocks: readonly (readonly SeatRef[])[];
  readonly free: readonly string[];
}

/**
 * Tickets printed at the park, one per chair (ADR-0041, 2026-12-22): the
 * team picks the chairs of a night, the server holds each one as a booking
 * with its own code, and the page prints a sheet of tickets, each with a
 * QR code that opens the ticket on the website. The website then shows the
 * chair as taken, and the gate checks it like any other ticket.
 */
@Component({
  selector: 'ga-chair-tickets',
  imports: [AhButton, AhSegmentedControl, GsTicket],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chair-tickets.html',
  styleUrls: ['./chair-tickets.scss'],
})
export class ChairTickets {
  readonly night = input.required<SiteScreening>();
  /** The night's bookings, every status. */
  readonly bookings = input.required<readonly SiteBooking[]>();
  readonly closed = output<void>();
  /** Chairs were held: the bookings list should be read again. */
  readonly changed = output<void>();

  protected readonly copy = inject(WebsiteI18n);
  private readonly remote = inject(SITE_ADMIN);
  private readonly injector = inject(Injector);

  protected readonly plan = signal<SeatingPlan | null>(null);
  /** The owner's tickets, as the Website page has them now. */
  private readonly tickets = signal<TicketSettings>(
    DEFAULT_SITE_CONTENT.tickets,
  );
  /** This night's film's own design, or the default one (ADR-0046). */
  protected readonly design = computed(() =>
    designFor(this.tickets(), this.night().title),
  );
  protected readonly printOn = signal<PrintOn>(savedPrintOn());
  protected readonly printOnOptions = computed(() => {
    const m = this.copy.t().chairs.printOnModes;
    return [
      { value: 'tickets' as const, label: m.tickets },
      { value: 'sheet' as const, label: m.sheet },
    ];
  });
  private readonly drawn = viewChildren(GsTicket);
  /** One page size for the whole sheet: its largest ticket's. */
  protected readonly pageSize = computed(() =>
    largestSize(this.drawn().map((t) => t.printedSize())),
  );
  private brand = DEFAULT_SITE_CONTENT.brandName;
  private logoUrl = siteLogo(DEFAULT_SITE_CONTENT);
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly sheet = signal<readonly SheetTicket[]>([]);
  protected readonly skipped = signal<readonly string[]>([]);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  /** Chairs held by this page, before the parent reads the list again. */
  private readonly held = signal<ReadonlySet<string>>(new Set());

  protected readonly taken = computed(() => {
    const out = new Set(this.held());
    // As the website counts: an expired booking, or one past its time to
    // pay, frees its chairs (the server frees them before printing).
    for (const b of this.bookings()) {
      if (holdsSeats(b)) for (const s of b.seats) out.add(s);
    }
    return out;
  });

  /**
   * People the night may still let in: its own limit, which can be lower
   * than the plan's chairs. Printing more is refused.
   */
  protected readonly limitLeft = computed(() => {
    const holding = this.bookings().filter(holdsSeats);
    const booked = holding.reduce((n, b) => n + b.people, 0);
    // Printed here and not in the list yet: one person a chair.
    const listed = new Set(holding.flatMap((b) => b.seats));
    const printed = [...this.held()].filter((s) => !listed.has(s)).length;
    return Math.max(0, this.night().capacity - booked - printed);
  });

  protected readonly zones = computed(() => {
    const plan = this.plan();
    if (!plan) return [];
    const lang = this.copy.lang();
    return plan.zones.map((zone) => {
      const seats = seatsOf(zone);
      const rows: ChairRow[] = [];
      for (let r = 0; r < zone.rows; r++) {
        const inRow = seats.filter((s) => s.row === r);
        rows.push({
          letter: rowLetter(r),
          blocks: splitRow(zone, inRow),
          free: inRow.filter((s) => !this.taken().has(s.id)).map((s) => s.id),
        });
      }
      return { id: zone.id, name: text(zone.name, lang), rows };
    });
  });

  protected readonly freeCount = computed(() => {
    const plan = this.plan();
    return plan ? freeChairs(plan, this.taken()).length : 0;
  });
  protected readonly totalCount = computed(() =>
    this.zones().reduce(
      (n, z) => n + z.rows.reduce((m, r) => m + r.blocks.flat().length, 0),
      0,
    ),
  );

  /** The tickets this night already has from the park, to print again. */
  protected readonly printedBefore = computed(() =>
    this.bookings().filter(
      (b) => b.source === 'printed' && b.status === 'booked',
    ),
  );

  constructor() {
    afterNextRender(() => void this.loadPlan());
  }

  protected isChosen(id: string): boolean {
    return this.chosen().has(id);
  }

  protected toggle(id: string): void {
    if (this.taken().has(id)) return;
    this.chosen.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** A row's label picks its free chairs, or drops them if all are picked. */
  protected toggleRow(row: ChairRow): void {
    const all = row.free.every((id) => this.chosen().has(id));
    this.chosen.update((set) => {
      const next = new Set(set);
      for (const id of row.free) {
        if (all) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  protected chooseAll(): void {
    const plan = this.plan();
    if (!plan) return;
    this.chosen.set(new Set(freeChairs(plan, this.taken()).map((s) => s.id)));
  }

  protected clear(): void {
    this.chosen.set(new Set());
  }

  protected chairName(s: SeatRef): string {
    return `${this.copy.t().chairs.chair} ${rowLetter(s.row)}${s.n + 1}`;
  }

  protected async printChosen(): Promise<void> {
    const plan = this.plan();
    const seats = this.orderedChoice();
    if (!plan || seats.length === 0 || this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      const done = await this.remote.printChairTickets(this.night().id, seats);
      this.held.update(
        (set) => new Set([...set, ...done.printed.map((p) => p.seat)]),
      );
      this.chosen.set(new Set());
      this.skipped.set(done.skipped);
      this.show(
        done.printed.map((p) => ({
          code: p.code,
          seat: p.seat,
          totalMillimes: p.totalMillimes,
        })),
      );
      this.changed.emit();
    } catch (error) {
      this.problem.set(this.copy.failure(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected reprint(): void {
    this.skipped.set([]);
    this.show(
      this.printedBefore().map((b) => ({
        code: b.code,
        seat: b.seats[0] ?? '',
        totalMillimes: b.totalMillimes,
      })),
    );
  }

  protected printSheet(): void {
    const size = this.pageSize();
    if (this.printOn() === 'tickets' && size) printTicketPages(size);
    else window.print();
  }

  protected setPrintOn(on: PrintOn): void {
    this.printOn.set(on);
    try {
      localStorage.setItem(PRINT_ON_KEY, on);
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  }

  protected backToPicking(): void {
    this.sheet.set([]);
  }

  /** The chairs picked, in the plan's order: the sheet reads row by row. */
  private orderedChoice(): string[] {
    const plan = this.plan();
    if (!plan) return [];
    return plan.zones
      .flatMap((z) => seatsOf(z))
      .map((s) => s.id)
      .filter((id) => this.chosen().has(id));
  }

  private show(
    tickets: readonly {
      code: string;
      seat: string;
      totalMillimes: number | null;
    }[],
  ): void {
    const plan = this.plan() ?? DEFAULT_SITE_CONTENT.cinema;
    const lang = this.copy.lang();
    const c = this.copy.t().chairs;
    const night = this.night();
    this.sheet.set(
      tickets.map((t) => {
        const seat = findSeat(plan, t.seat);
        return {
          code: t.code,
          face: {
            lang,
            brand: this.brand,
            logoUrl: this.logoUrl,
            film: night.title,
            when: night.startsAt ? ticketWhen(night.startsAt, lang) : '',
            seatLabel: c.chair,
            seat: chairLabel(plan, t.seat),
            zone: seat ? text(seat.zone.name, lang) : '',
            people: c.admits(String(seat?.zone.seatsPer ?? 1)),
            price:
              t.totalMillimes === null
                ? ''
                : formatDinars(t.totalMillimes, lang),
            name: '',
            pay: '',
            codeLabel: this.copy.t().requests.code,
            code: t.code,
            qrText: absolute(pathOf(lang, 'ticket', t.code)),
            scan: c.scan,
            stamp: '',
          },
        };
      }),
    );
    if (tickets.length) {
      afterNextRender(() => this.printSheet(), { injector: this.injector });
    }
  }

  private async loadPlan(): Promise<void> {
    // The design being edited on the Website page: what the team sees there
    // is what prints, published or not yet.
    void this.remote
      .edition()
      .then((e) => {
        this.tickets.set(e.draft.tickets);
        this.brand = e.draft.brandName;
        this.logoUrl = siteLogo(e.draft);
      })
      .catch(() => undefined);
    try {
      this.plan.set(await this.remote.nightPlan(this.night()));
    } catch (error) {
      this.problem.set(this.copy.failure(error));
      this.plan.set({ zones: [] });
    }
  }
}
