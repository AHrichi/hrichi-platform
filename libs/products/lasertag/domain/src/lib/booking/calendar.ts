/**
 * A venue's calendar: opening hours per weekday, cut into slots of one
 * length. Times are kept in UTC; the venue's fixed offset turns them into
 * the local clock (Tunisia is UTC+1 all year, no summer time). A slot is
 * open play (people join until the gear runs out) or private (one group
 * takes the arena), decided by its first booking.
 */
export type SlotKind = 'open' | 'private';
export const SLOT_KINDS: readonly SlotKind[] = ['open', 'private'];

/** Packages a private booking can add (ADR-0033). */
export type PackageId =
  'birthday' | 'team-building' | 'school' | 'league' | 'clan-war';
export const PACKAGES: readonly PackageId[] = [
  'birthday',
  'team-building',
  'school',
  'league',
  'clan-war',
];

export interface BookingConfig {
  /** Minutes east of UTC: Tunisia is +60 all year. */
  readonly utcOffsetMin: number;
  readonly slotMin: number;
  /** Players per slot: the gear sets. */
  readonly capacity: number;
  /** Local opening and closing hour per weekday, Sunday first. */
  readonly hours: readonly (readonly [number, number])[];
  /** How far ahead people may book. */
  readonly daysAhead: number;
  /** Bookings close this long before the start. */
  readonly leadMin: number;
  /** A private slot needs a group this big, and bills at least this many. */
  readonly privateMin: number;
  /** Prices in the currency's smallest unit (millimes for TND). */
  readonly prices: {
    readonly open: number;
    readonly private: number;
    /** Per player, on top: a package's extras (cake, certificates…). */
    readonly packages: Readonly<Record<PackageId, number>>;
  };
  /** Cancelling is free until this long before the start. */
  readonly cancelMin: number;
}

/**
 * The first venue's calendar. The owner sets the real hours and prices
 * once the warehouse is rented; these are placeholders in the range of
 * Tunisian leisure venues (15 TND a game).
 */
export const FIRST_VENUE_BOOKING: BookingConfig = {
  utcOffsetMin: 60,
  slotMin: 60,
  capacity: 12,
  hours: [
    [10, 23],
    [14, 22],
    [14, 22],
    [14, 22],
    [14, 22],
    [14, 23],
    [10, 23],
  ],
  daysAhead: 30,
  leadMin: 30,
  privateMin: 6,
  prices: {
    open: 15_000,
    private: 13_000,
    packages: {
      birthday: 5_000,
      'team-building': 4_000,
      school: 0,
      league: 0,
      'clan-war': 2_000,
    },
  },
  cancelMin: 120,
};

const MIN_MS = 60_000;
const DAY_MS = 86_400_000;

/** The local date `YYYY-MM-DD` of a moment at the venue. */
export function localDay(at: Date, config: BookingConfig): string {
  return new Date(at.getTime() + config.utcOffsetMin * MIN_MS)
    .toISOString()
    .slice(0, 10);
}

/** The local hour and minute of a moment, and its weekday (Sunday 0). */
export function localClock(
  at: Date,
  config: BookingConfig,
): {
  readonly hour: number;
  readonly minute: number;
  readonly weekday: number;
} {
  const local = new Date(at.getTime() + config.utcOffsetMin * MIN_MS);
  return {
    hour: local.getUTCHours(),
    minute: local.getUTCMinutes(),
    weekday: local.getUTCDay(),
  };
}

/** A moment's local time, as a time field wants it: "20:30". */
export function localTime(at: Date, config: BookingConfig): string {
  return new Date(at.getTime() + config.utcOffsetMin * MIN_MS)
    .toISOString()
    .slice(11, 16);
}

/** The moment a local day and time name, in UTC ISO; null if unreadable. */
export function momentOf(
  day: string,
  time: string,
  config: BookingConfig,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }
  const at = Date.parse(`${day}T${time}:00Z`) - config.utcOffsetMin * MIN_MS;
  return Number.isNaN(at) ? null : new Date(at).toISOString();
}

/** Every slot start of a local day, in UTC ISO. */
export function slotStarts(day: string, config: BookingConfig): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
  const midnight =
    Date.parse(`${day}T00:00:00Z`) - config.utcOffsetMin * MIN_MS;
  if (Number.isNaN(midnight)) return [];
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  const [open, close] = config.hours[weekday];
  const starts: string[] = [];
  for (
    let m = open * 60;
    m + config.slotMin <= close * 60;
    m += config.slotMin
  ) {
    starts.push(new Date(midnight + m * MIN_MS).toISOString());
  }
  return starts;
}

/** True when `start` is one of its day's slot starts. */
export function isSlotStart(start: string, config: BookingConfig): boolean {
  const at = new Date(start);
  if (Number.isNaN(at.getTime())) return false;
  return slotStarts(localDay(at, config), config).includes(at.toISOString());
}

/** What is already booked in a slot. */
export interface SlotUse {
  readonly kind: SlotKind | null;
  readonly players: number;
}

export interface SlotView {
  readonly start: string;
  readonly end: string;
  readonly kind: SlotKind | null;
  readonly seatsLeft: number;
  /** Open for a new booking at all (not past, not private, seats left). */
  readonly bookable: boolean;
}

export function slotView(
  start: string,
  use: SlotUse,
  config: BookingConfig,
  now: Date,
): SlotView {
  const at = Date.parse(start);
  const seatsLeft = use.kind === 'private' ? 0 : config.capacity - use.players;
  return {
    start,
    end: new Date(at + config.slotMin * MIN_MS).toISOString(),
    kind: use.kind,
    seatsLeft,
    bookable: seatsLeft > 0 && at - now.getTime() >= config.leadMin * MIN_MS,
  };
}

export type BookingProblem =
  | 'not-a-slot'
  | 'too-soon'
  | 'too-far'
  | 'party'
  | 'full'
  | 'private-taken'
  | 'private-small'
  | 'package-open';

export interface BookingRequest {
  readonly start: string;
  readonly kind: SlotKind;
  readonly party: number;
  readonly packageId: PackageId | null;
}

/** Null when the booking fits the slot, or why it doesn't. */
export function bookingProblem(
  request: BookingRequest,
  use: SlotUse,
  config: BookingConfig,
  now: Date,
): BookingProblem | null {
  if (!isSlotStart(request.start, config)) return 'not-a-slot';
  const ahead = Date.parse(request.start) - now.getTime();
  if (ahead < config.leadMin * MIN_MS) return 'too-soon';
  if (ahead > config.daysAhead * DAY_MS) return 'too-far';
  if (
    !Number.isInteger(request.party) ||
    request.party < 1 ||
    request.party > config.capacity
  ) {
    return 'party';
  }
  if (request.kind === 'open' && request.packageId) return 'package-open';
  if (use.kind === 'private') return 'private-taken';
  if (request.kind === 'private') {
    if (use.players > 0) return 'private-taken';
    if (request.party < config.privateMin) return 'private-small';
    return null;
  }
  return config.capacity - use.players >= request.party ? null : 'full';
}

/** A price, line by line, before and after coupons. */
export interface QuoteLine {
  readonly kind: 'players' | 'package';
  readonly count: number;
  readonly unit: number;
  readonly amount: number;
}

export interface Quote {
  readonly lines: readonly QuoteLine[];
  readonly subtotal: number;
}

export function quote(request: BookingRequest, config: BookingConfig): Quote {
  const billed =
    request.kind === 'private'
      ? Math.max(request.party, config.privateMin)
      : request.party;
  const unit =
    request.kind === 'private' ? config.prices.private : config.prices.open;
  const lines: QuoteLine[] = [
    { kind: 'players', count: billed, unit, amount: billed * unit },
  ];
  if (request.packageId) {
    const extra = config.prices.packages[request.packageId];
    if (extra) {
      lines.push({
        kind: 'package',
        count: billed,
        unit: extra,
        amount: billed * extra,
      });
    }
  }
  return { lines, subtotal: lines.reduce((t, l) => t + l.amount, 0) };
}
