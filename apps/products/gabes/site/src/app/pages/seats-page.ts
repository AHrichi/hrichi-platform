import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  absolute,
  type CinemaZone,
  contrastRatio,
  findSeat,
  formatDinars,
  type Lang,
  type Localized,
  MAX_SEATS_PER_BOOKING,
  normalizePhone,
  pathOf,
  peopleOf,
  rowLetter,
  type SeatingPlan,
  perRowOf,
  seatsOf,
  splitRow,
  selectionProblem,
  selectionTotal,
  text,
  nightPlacesLeft,
  zoneFree,
} from '@ah/products/gabes/domain/site';
import {
  type Booked,
  SITE_API,
  SiteError,
  type SiteErrorKind,
} from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { Icon } from '../ui/icon';
import { TicketCard } from '../ui/ticket-card';
import { linkOf, rememberTicket, screeningWhen } from './page-kit';

type Step = 'map' | 'zone' | 'details' | 'done';

interface SeatView {
  readonly id: string;
  readonly n: number;
  readonly taken: boolean;
}

interface ZoneView {
  readonly zone: CinemaZone;
  readonly free: number;
  readonly price: string | null;
  /** Where the zone's middle is on the ground, 0–100, for the zoom. */
  readonly centerY: number;
  /** A row's width in seats, aisles included, to size the seats. */
  readonly cols: number;
  readonly rows: readonly {
    readonly letter: string;
    readonly seats: readonly SeatView[];
    /** The same seats, cut at the aisles. */
    readonly blocks: readonly (readonly SeatView[])[];
  }[];
}

/**
 * Seat picking (ADR-0041), after the train-ticket reel: the cinema seen
 * from above at dusk; tap a zone and the view drops into it; pick seats;
 * give a name and a phone; get a ticket with a QR code. The plan and
 * prices come from the screening, or the site's default plan.
 */
@Component({
  selector: 'gs-seats-page',
  imports: [RouterLink, Icon, TicketCard],
  templateUrl: './seats-page.html',
  styleUrl: './seats-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatsPage {
  readonly lang = input.required<Lang>();
  /** The screening, from `?s=`. */
  readonly s = input<string | undefined>();

  protected readonly store = inject(SiteStore);
  private readonly api = inject(SITE_API);
  private readonly meta = inject(PageMetaService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  /** False on the server and at the first paint: the query is the browser's. */
  protected readonly ready = signal(false);
  protected readonly step = signal<Step>('map');
  protected readonly zoneId = signal<string | null>(null);
  protected readonly selection = signal<readonly string[]>([]);
  protected readonly taken = signal<ReadonlySet<string>>(new Set());
  protected readonly loadingSeats = signal(false);
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly consent = signal(false);
  protected readonly tried = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal<SiteErrorKind | null>(null);
  protected readonly booked = signal<Booked | null>(null);
  protected readonly focusSeat = signal<string | null>(null);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly cinemaPath = computed(() => pathOf(this.lang(), 'cinema'));
  /**
   * The seat numbers' colour on a zone's colour (the owner picks it): dark
   * or white, whichever reads better (WCAG 1.4.3).
   */
  protected seatInk(zone: string): string {
    const dark = '#120a22';
    return contrastRatio(zone, dark) >= contrastRatio(zone, '#ffffff')
      ? dark
      : '#ffffff';
  }
  protected readonly max = MAX_SEATS_PER_BOOKING;

  protected readonly screening = computed(
    () => this.store.site().screenings.find((x) => x.id === this.s()) ?? null,
  );
  protected readonly when = computed(() => {
    const sc = this.screening();
    return sc ? screeningWhen(sc.startsAt, this.lang()) : null;
  });
  protected readonly plan = computed<SeatingPlan>(
    () => this.screening()?.seating ?? this.c().cinema,
  );

  /**
   * The places this night still has: its free seats, never more than its
   * own limit. The programme says the same number.
   */
  protected readonly left = computed(() =>
    nightPlacesLeft(
      this.plan(),
      this.taken(),
      this.screening()?.capacityLeft ?? 0,
    ),
  );

  protected readonly zones = computed<ZoneView[]>(() => {
    const zs = this.plan().zones;
    const taken = this.taken();
    const left = this.left();
    const gap = 1.2;
    const total =
      zs.reduce((s, z) => s + z.rows, 0) + gap * Math.max(0, zs.length - 1);
    let at = 0;
    return zs.map((zone) => {
      const centerY = ((at + zone.rows / 2) / total) * 100;
      at += zone.rows + gap;
      const seats = seatsOf(zone);
      return {
        zone,
        // A zone offers no more seats than the night has places left.
        free: Math.min(zoneFree(zone, taken), Math.floor(left / zone.seatsPer)),
        price:
          zone.priceMillimes === null
            ? null
            : formatDinars(zone.priceMillimes, this.lang()),
        centerY,
        cols: perRowOf(zone) + zone.aisle * (zone.blocks.length - 1),
        rows: Array.from({ length: zone.rows }, (_, r) => {
          const row = seats
            .filter((x) => x.row === r)
            .map((x) => ({ id: x.id, n: x.n, taken: taken.has(x.id) }));
          return {
            letter: rowLetter(r),
            seats: row,
            blocks: splitRow(zone, row),
          };
        }),
      };
    });
  });
  protected readonly focused = computed(
    () => this.zones().find((z) => z.zone.id === this.zoneId()) ?? null,
  );

  protected readonly people = computed(() =>
    peopleOf(this.plan(), this.selection()),
  );
  protected readonly total = computed(() =>
    selectionTotal(this.plan(), this.selection()),
  );
  protected readonly totalText = computed(() => {
    const t = this.total();
    return t === null
      ? this.ui().common.payOnSite
      : formatDinars(t, this.lang());
  });
  protected readonly problem = computed(() =>
    selectionProblem(
      this.plan(),
      this.taken(),
      this.selection(),
      this.screening()?.capacityLeft ?? 0,
    ),
  );
  protected readonly chosen = computed(() =>
    this.selection().map((id) => {
      const s = findSeat(this.plan(), id);
      return {
        id,
        label: s
          ? `${this.t(s.zone.name)} · ${rowLetter(s.row)}${s.n + 1}`
          : id,
      };
    }),
  );
  protected readonly seatLabels = computed(() =>
    this.chosen().map((x) => x.label),
  );
  protected readonly detailsProblems = computed(() => {
    const out: ('name' | 'phone' | 'consent')[] = [];
    if (!this.name().trim() || this.name().trim().length > 80) out.push('name');
    if (!normalizePhone(this.phone())) out.push('phone');
    if (!this.consent()) out.push('consent');
    return out;
  });

  protected readonly ticketUrl = computed(() => {
    const b = this.booked();
    return b ? absolute(pathOf(this.lang(), 'ticket', b.code)) : '';
  });
  protected readonly ticketLink = computed(() => {
    const b = this.booked();
    return b ? linkOf(pathOf(this.lang(), 'ticket', b.code)) : null;
  });
  protected readonly shareLink = computed(() => {
    const sc = this.screening();
    const b = this.booked();
    if (!sc || !b) return '';
    return `https://wa.me/?text=${encodeURIComponent(`${sc.title} · ${this.when()?.day ?? ''} ${this.when()?.time ?? ''}\n${this.ticketUrl()}`)}`;
  });

  constructor() {
    // The form's puzzle (ADR-0048) is solved while the visitor fills it in.
    afterNextRender(() => this.api.prepareForm());
    effect(() => {
      const lang = this.lang();
      const sc = this.screening();
      this.meta.set({
        lang,
        page: 'seats',
        brand: this.c().brandName,
        title: sc
          ? `${UI[lang].cinema.pickSeats} · ${sc.title}`
          : UI[lang].cinema.pickSeats,
        description: text(this.c().texts.cinemaIntro, lang),
        noindex: true,
      });
    });
    // One zone: nothing to choose, so the view drops into it by itself,
    // once, after the visitor has seen the cinema from above.
    effect((onCleanup) => {
      const id = this.soleZone();
      const sc = this.screening();
      if (!id || !this.ready() || this.step() !== 'map') return;
      if (!sc?.bookable || sc.capacityLeft <= 0) return;
      const timer = setTimeout(
        () =>
          untracked(() => {
            const zone = this.zones().find((z) => z.zone.id === id);
            if (this.opened || !zone || zone.free === 0) return;
            this.openZone(id, false);
          }),
        900,
      );
      onCleanup(() => clearTimeout(timer));
    });
    // The seats already sold, once the screening is known.
    effect(() => {
      const sc = this.screening();
      if (!this.browser || !this.ready() || !sc) return;
      untracked(() => void this.loadTaken(sc.id));
    });
    afterNextRender(() => {
      this.ready.set(true);
      void this.store.refresh();
    });
  }

  private async loadTaken(id: string): Promise<void> {
    this.loadingSeats.set(true);
    try {
      const taken = new Set(await this.api.takenSeats(id));
      this.taken.set(taken);
      // A seat picked before someone else took it falls out of the pick.
      this.selection.update((sel) => sel.filter((x) => !taken.has(x)));
    } catch {
      // The plan still shows; booking will refuse a taken seat.
    } finally {
      this.loadingSeats.set(false);
    }
  }

  /** A zone was opened, by the visitor or by itself: no second auto-open. */
  private opened = false;
  /** The plan's one zone, when it has only one. */
  private readonly soleZone = computed(() => {
    const zs = this.plan().zones;
    return zs.length === 1 ? (zs[0]?.id ?? null) : null;
  });

  protected openZone(id: string, scroll = true): void {
    this.opened = true;
    this.zoneId.set(id);
    this.step.set('zone');
    this.error.set(null);
    const first = this.focused()
      ?.rows.flatMap((r) => r.seats)
      .find((x) => !x.taken);
    this.focusSeat.set(first?.id ?? null);
    if (scroll) this.scrollStageIntoView();
  }

  protected backToMap(): void {
    this.step.set('map');
    this.scrollStageIntoView();
  }

  protected toggle(id: string): void {
    if (this.taken().has(id)) return;
    this.focusSeat.set(id);
    this.error.set(null);
    this.selection.update((sel) =>
      sel.includes(id)
        ? sel.filter((x) => x !== id)
        : sel.length >= MAX_SEATS_PER_BOOKING
          ? sel
          : [...sel, id],
    );
  }

  protected isChosen(id: string): boolean {
    return this.selection().includes(id);
  }

  protected seatLabel(id: string, taken: boolean): string {
    const s = findSeat(this.plan(), id);
    if (!s) return id;
    const base = this.ui().cinema.seat(rowLetter(s.row), s.n + 1);
    if (taken) return `${base}, ${this.ui().cinema.seatTaken}`;
    return this.isChosen(id) ? `${base}, ${this.ui().cinema.seatChosen}` : base;
  }

  /** Arrows move between seats; the grid is one tab stop. */
  protected onGridKey(e: KeyboardEvent): void {
    const z = this.focused();
    const cur = this.focusSeat();
    if (!z || !cur) return;
    const s = findSeat(this.plan(), cur);
    if (!s) return;
    // The plan is drawn as the seats stand, left to right in every
    // language, so the arrows follow the drawing.
    const moves: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    const row = Math.min(z.zone.rows - 1, Math.max(0, s.row + m[0]));
    const n = Math.min(perRowOf(z.zone) - 1, Math.max(0, s.n + m[1]));
    const next = z.rows[row]?.seats[n];
    if (!next) return;
    this.focusSeat.set(next.id);
    this.host.nativeElement
      .querySelector<HTMLButtonElement>(`[data-seat="${CSS.escape(next.id)}"]`)
      ?.focus();
  }

  protected toDetails(): void {
    if (this.problem()) return;
    this.step.set('details');
    this.scrollStageIntoView();
  }

  protected async book(): Promise<void> {
    this.tried.set(true);
    const sc = this.screening();
    if (
      !sc ||
      this.detailsProblems().length ||
      this.problem() ||
      this.sending()
    )
      return;
    this.sending.set(true);
    this.error.set(null);
    try {
      const b = await this.api.bookSeats({
        screeningId: sc.id,
        seats: this.selection(),
        name: this.name().trim(),
        phone: normalizePhone(this.phone()) ?? this.phone(),
        lang: this.lang(),
      });
      rememberTicket(b.code);
      this.booked.set(b);
      this.step.set('done');
      this.scrollStageIntoView();
    } catch (e) {
      const kind = e instanceof SiteError ? e.kind : 'offline';
      this.error.set(kind);
      if (kind === 'taken') {
        await this.loadTaken(sc.id);
        this.step.set('zone');
      }
    } finally {
      this.sending.set(false);
    }
  }

  protected print(): void {
    if (this.browser) window.print();
  }

  private scrollStageIntoView(): void {
    if (!this.browser) return;
    requestAnimationFrame(() =>
      this.host.nativeElement
        .querySelector('.flow')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }
}
