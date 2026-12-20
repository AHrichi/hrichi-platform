import type { Localized } from '../models';

/**
 * Open-air movie nights, booked online (feature 27, ADR-0041). The venue
 * is drawn from above: a screen and zones in front of it. The visitor picks
 * a zone, the view drops into it, they pick seats and get a ticket.
 *
 * A seat is one bookable place: a deckchair, a bean bag, or a daybed for
 * two (`seatsPer` 2). Seat ids are `zone:row+number`, `vip:A3`.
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
  readonly perRow: number;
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
export const MAX_PER_ROW = 24;
/** Seats one booking may take: a family or a group of friends. */
export const MAX_SEATS_PER_BOOKING = 8;

const ROW_LETTERS = 'ABCDEFGHJKLM';

export function rowLetter(row: number): string {
  return ROW_LETTERS[row] ?? String(row + 1);
}

export function seatId(zoneId: string, row: number, n: number): string {
  return `${zoneId}:${rowLetter(row)}${n + 1}`;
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
    for (let n = 0; n < zone.perRow; n++) {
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
  if (n < 0 || n >= zone.perRow) return null;
  // One spelling per seat ("A1", never "A01"), so a taken seat is found.
  if (seatId(zone.id, row, n) !== id) return null;
  return { id, zone, row, n };
}

/** People the plan seats, all zones. */
export function planCapacity(plan: SeatingPlan): number {
  return plan.zones.reduce((s, z) => s + z.rows * z.perRow * z.seatsPer, 0);
}

export function zoneFree(
  zone: CinemaZone,
  taken: ReadonlySet<string>,
): number {
  return seatsOf(zone).filter((s) => !taken.has(s.id)).length;
}

export type SelectionProblem =
  | 'empty'
  | 'too-many'
  | 'unknown-seat'
  | 'taken'
  | 'over-capacity';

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
    if (
      !whole(z.rows, MAX_ROWS) ||
      !whole(z.perRow, MAX_PER_ROW) ||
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
  /** Null: the site's default plan. */
  readonly seating: SeatingPlan | null;
  /** People who may still come (the venue's capacity minus bookings). */
  readonly capacityLeft: number;
  /** Booking online is open (published, licensed, not cancelled, ahead). */
  readonly bookable: boolean;
}

export type BookingStatus = 'booked' | 'cancelled' | 'used';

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
}
