import type { ScreeningTrailer } from './trailers-tickets';
import type { Localized } from '../models';

/**
 * Open-air movie nights, booked online (feature 27, ADR-0041). The venue
 * is drawn from above: a screen and zones in front of it. The visitor picks
 * a zone, the view drops into it, they pick seats and get a ticket.
 *
 * A seat is one bookable place: a deckchair, a bean bag, or a daybed for
 * two (`seatsPer` 2). Seat ids are `zone:row+number`, `vip:A3`.
 *
 * A row can be cut into blocks with an aisle between them, as the seats
 * stand on the ground: `blocks: [5, 5]` is five seats, the aisle, five
 * more. Seats are numbered across the whole row, left to right facing the
 * screen (1–5, then 6–10), so a seat's id doesn't depend on the aisle.
 */
export type ZoneKind = 'beanbag' | 'deckchair' | 'daybed' | 'chair';

export const ZONE_KINDS: readonly ZoneKind[] = [
  'beanbag',
  'deckchair',
  'daybed',
  'chair',
];

export interface CinemaZone {
  /** Short, lower case: `front`, `deck`, `vip`. */
  readonly id: string;
  readonly name: Localized;
  /** What it is like, shown when the view drops into it. */
  readonly blurb: Localized;
  readonly kind: ZoneKind;
  /** Per seat; null: "price at the gate" (the owner hasn't set one). */
  readonly priceMillimes: number | null;
  readonly rows: number;
  /** Seats per row in each block, left to right facing the screen. */
  readonly blocks: readonly number[];
  /** The aisle between two blocks, in seat widths (0 to 4). */
  readonly aisle: number;
  /** People per seat: 2 on a daybed. */
  readonly seatsPer: number;
  /** The zone's colour on the plan. */
  readonly color: string;
}

export interface SeatingPlan {
  readonly zones: readonly CinemaZone[];
}

export const MAX_ZONES = 6;
export const MAX_ROWS = 12;
/** Seats in one whole row, all blocks together. */
export const MAX_PER_ROW = 24;
export const MAX_BLOCKS = 4;
export const MAX_AISLE = 4;
/** Seats one booking may take: a family or a group of friends. */
export const MAX_SEATS_PER_BOOKING = 8;

const ROW_LETTERS = 'ABCDEFGHJKLM';

export function rowLetter(row: number): string {
  return ROW_LETTERS[row] ?? String(row + 1);
}

export function seatId(zoneId: string, row: number, n: number): string {
  return `${zoneId}:${rowLetter(row)}${n + 1}`;
}

/** Seats in one row of the zone, all blocks together. */
export function perRowOf(zone: Pick<CinemaZone, 'blocks'>): number {
  return zone.blocks.reduce((s, n) => s + n, 0);
}

/**
 * A row's seats cut into the zone's blocks: `[[1..5], [6..10]]` for
 * `blocks: [5, 5]`.
 */
export function splitRow<T>(
  zone: Pick<CinemaZone, 'blocks'>,
  seats: readonly T[],
): T[][] {
  const out: T[][] = [];
  let at = 0;
  for (const n of zone.blocks) {
    out.push(seats.slice(at, at + n));
    at += n;
  }
  return out;
}

export interface SeatRef {
  readonly id: string;
  readonly zone: CinemaZone;
  readonly row: number;
  readonly n: number;
}

/** Every seat of a zone, front row first. */
export function seatsOf(zone: CinemaZone): SeatRef[] {
  const out: SeatRef[] = [];
  for (let row = 0; row < zone.rows; row++) {
    for (let n = 0; n < perRowOf(zone); n++) {
      out.push({ id: seatId(zone.id, row, n), zone, row, n });
    }
  }
  return out;
}

export function findSeat(plan: SeatingPlan, id: string): SeatRef | null {
  const [zoneId, rest] = id.split(':');
  const zone = plan.zones.find((z) => z.id === zoneId);
  if (!zone || !rest) return null;
  const row = ROW_LETTERS.indexOf(rest[0] ?? '');
  const n = Number(rest.slice(1)) - 1;
  if (row < 0 || row >= zone.rows || !Number.isInteger(n)) return null;
  if (n < 0 || n >= perRowOf(zone)) return null;
  // One spelling per seat ("A1", never "A01"), so a taken seat is found.
  if (seatId(zone.id, row, n) !== id) return null;
  return { id, zone, row, n };
}

/** People the plan seats, all zones. */
export function planCapacity(plan: SeatingPlan): number {
  return plan.zones.reduce((s, z) => s + z.rows * perRowOf(z) * z.seatsPer, 0);
}

/** Seats the plan has, all zones (a daybed is one seat). */
export function planSeats(plan: SeatingPlan): number {
  return plan.zones.reduce((s, z) => s + z.rows * perRowOf(z), 0);
}

export function zoneFree(zone: CinemaZone, taken: ReadonlySet<string>): number {
  return seatsOf(zone).filter((s) => !taken.has(s.id)).length;
}

/** People the free seats of a zone can still take (a daybed takes two). */
export function zonePeopleFree(
  zone: CinemaZone,
  taken: ReadonlySet<string>,
): number {
  return zoneFree(zone, taken) * zone.seatsPer;
}

/**
 * How many more people a night can take: what its free seats hold, but
 * never more than the night's own limit (`capacityLeft`), which may be
 * lower than the plan's seats. Every screen says this one number, so the
 * programme and the seat plan agree.
 */
export function nightPlacesLeft(
  plan: SeatingPlan,
  taken: ReadonlySet<string>,
  capacityLeft: number,
): number {
  const free = plan.zones.reduce((n, z) => n + zonePeopleFree(z, taken), 0);
  return Math.max(0, Math.min(free, capacityLeft));
}

export type SelectionProblem =
  'empty' | 'too-many' | 'unknown-seat' | 'taken' | 'over-capacity';

/**
 * Why these seats can't be booked, or null. `capacityLeft` is the venue's
 * own limit minus people already booked: the plan may hold more seats than
 * the venue lets in (fail-safe, never over).
 */
export function selectionProblem(
  plan: SeatingPlan,
  taken: ReadonlySet<string>,
  selection: readonly string[],
  capacityLeft: number,
): SelectionProblem | null {
  if (selection.length === 0) return 'empty';
  if (selection.length > MAX_SEATS_PER_BOOKING) return 'too-many';
  const seats = selection.map((id) => findSeat(plan, id));
  if (seats.some((s) => !s)) return 'unknown-seat';
  if (selection.some((id) => taken.has(id))) return 'taken';
  if (peopleOf(plan, selection) > capacityLeft) return 'over-capacity';
  return null;
}

export function peopleOf(plan: SeatingPlan, selection: readonly string[]) {
  return selection.reduce(
    (s, id) => s + (findSeat(plan, id)?.zone.seatsPer ?? 0),
    0,
  );
}

/** The price to pay, or null when a chosen zone has no price yet. */
export function selectionTotal(
  plan: SeatingPlan,
  selection: readonly string[],
): number | null {
  let total = 0;
  for (const id of selection) {
    const price = findSeat(plan, id)?.zone.priceMillimes;
    if (price === null || price === undefined) return null;
    total += price;
  }
  return total;
}

export type ZoneProblem =
  'missing-name' | 'bad-id' | 'bad-size' | 'bad-price' | 'duplicate-id';

export function planProblems(plan: SeatingPlan): ZoneProblem[] {
  const out = new Set<ZoneProblem>();
  const ids = new Set<string>();
  if (plan.zones.length > MAX_ZONES) out.add('bad-size');
  for (const z of plan.zones) {
    if (!/^[a-z][a-z0-9-]{0,15}$/.test(z.id)) out.add('bad-id');
    if (ids.has(z.id)) out.add('duplicate-id');
    ids.add(z.id);
    if (!z.name.fr.trim() || !z.name.ar.trim() || !z.name.en.trim()) {
      out.add('missing-name');
    }
    const whole = (v: number, max: number) =>
      Number.isInteger(v) && v >= 1 && v <= max;
    const blocksOk =
      Array.isArray(z.blocks) &&
      z.blocks.length >= 1 &&
      z.blocks.length <= MAX_BLOCKS &&
      z.blocks.every((n) => whole(n, MAX_PER_ROW)) &&
      perRowOf(z) <= MAX_PER_ROW;
    const aisleOk =
      typeof z.aisle === 'number' && z.aisle >= 0 && z.aisle <= MAX_AISLE;
    if (
      !whole(z.rows, MAX_ROWS) ||
      !blocksOk ||
      !aisleOk ||
      !whole(z.seatsPer, 4)
    ) {
      out.add('bad-size');
    }
    if (
      z.priceMillimes !== null &&
      (!Number.isInteger(z.priceMillimes) ||
        z.priceMillimes < 0 ||
        z.priceMillimes > 1_000_000)
    ) {
      out.add('bad-price');
    }
  }
  return [...out];
}

/**
 * A ticket's code: 8 characters a person can read out on the phone (no 0/O,
 * 1/I/L). The server makes it; this checks a typed one.
 */
export const TICKET_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function isTicketCode(code: string): boolean {
  return /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/.test(code);
}

/** A screening as the public sees it. */
export interface PublicScreening {
  readonly id: string;
  readonly title: string;
  readonly startsAt: string;
  readonly synopsis: Localized | null;
  readonly posterUrl: string | null;
  readonly trailer: ScreeningTrailer | null;
  /** Null: the site's default plan. */
  readonly seating: SeatingPlan | null;
  /** People who may still come (the venue's capacity minus bookings). */
  readonly capacityLeft: number;
  /** Booking online is open (published, licensed, not cancelled, ahead). */
  readonly bookable: boolean;
  /** Hours a website booking has to pay; null: pay at the gate, no limit. */
  readonly payWithinHours: number | null;
}

/** `expired`: not paid in the night's time to pay; its chairs went back. */
export type BookingStatus = 'booked' | 'cancelled' | 'used' | 'expired';

/** What the ticket page shows. */
export interface CinemaTicket {
  readonly code: string;
  readonly screeningTitle: string;
  readonly startsAt: string;
  readonly seats: readonly string[];
  readonly people: number;
  readonly totalMillimes: number | null;
  readonly name: string;
  readonly status: BookingStatus;
  /** When it must be paid by; null: no limit. */
  readonly payBy: string | null;
  readonly paid: boolean;
}
