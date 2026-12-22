import type { BookingStatus } from './site/cinema';

/**
 * Movie tickets checked at the gate, offline first (ADR-0045, feature 28).
 * The gate phone keeps the night's tickets and its own scans; these rules
 * say yes or no from those alone, with no signal needed.
 */

/** A ticket's code: eight letters and digits that can't be misread. */
export const TICKET_CODE = /^[A-HJKMNP-Z2-9]{8}$/;

/** A ticket as the gate phone keeps it: no phone number. */
export interface GateTicket {
  readonly code: string;
  readonly seats: readonly string[];
  readonly people: number;
  readonly name: string;
  readonly status: BookingStatus;
  /** When it must be paid by; null: no limit. */
  readonly payBy: string | null;
  /** Paid already: online, at the park, or a printed ticket. */
  readonly paid: boolean;
  /** Its price; null when its zone has no price yet. */
  readonly totalMillimes: number | null;
  /** When the server saw it used; null: not yet. */
  readonly usedAt: string | null;
}

/** One night's tickets, as downloaded before the doors open. */
export interface GateNight {
  readonly screeningId: string;
  readonly title: string;
  readonly startsAt: string;
  /** When the list was downloaded: the gate says how old it is. */
  readonly fetchedAt: string;
  readonly tickets: readonly GateTicket[];
}

/** A ticket let in on this phone: made here, sent when it can be. */
export interface TicketScan {
  readonly id: string;
  readonly screeningId: string;
  readonly code: string;
  readonly at: string;
  /** This phone, so two phones at one gate can be told apart. */
  readonly device: string;
  /** What was collected before letting them in, in millimes. */
  readonly collectedMillimes: number;
}

/** What the server made of a scan (`record_ticket_scan`). */
export type ScanOutcome = 'admitted' | 'duplicate' | 'refused';

/** The gate's answer to a code. */
export type GateVerdict =
  /** Not one of the park's tickets at all (another QR code). */
  | { readonly kind: 'not-a-ticket' }
  /** A ticket's shape, but not on tonight's list. */
  | { readonly kind: 'unknown'; readonly code: string }
  | { readonly kind: 'cancelled'; readonly ticket: GateTicket }
  /** Not paid in time: its chairs went back on sale. */
  | { readonly kind: 'expired'; readonly ticket: GateTicket }
  /** Already let in: on this phone (`here`), or seen by the server. */
  | {
      readonly kind: 'used';
      readonly ticket: GateTicket;
      readonly at: string;
      readonly here: boolean;
    }
  /**
   * Let them in. `toPay`: collect the money first; `due` is how much, or
   * null when the price isn't set (read it from the price list).
   */
  | {
      readonly kind: 'admit';
      readonly ticket: GateTicket;
      readonly toPay: boolean;
      readonly due: number | null;
    };

/**
 * The ticket code in a scanned QR code or a typed one, or null. The QR
 * code holds the ticket page's address (`…/billet?code=K7M2QX9A`); a code
 * typed by hand may be in lower case, with spaces or a dash.
 */
export function ticketCodeFrom(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  let candidate = t;
  if (/^https?:\/\//i.test(t)) {
    try {
      candidate = new URL(t).searchParams.get('code') ?? '';
    } catch {
      return null;
    }
  }
  const code = candidate.toUpperCase().replace(/[\s-]+/g, '');
  return TICKET_CODE.test(code) ? code : null;
}

/** Lapsed: booked, unpaid, and its time to pay is over. */
function lapsed(t: GateTicket, now: number): boolean {
  return (
    t.status === 'booked' &&
    !t.paid &&
    t.payBy !== null &&
    Date.parse(t.payBy) <= now
  );
}

/**
 * Yes or no for a scanned or typed code, from the night's list and this
 * phone's own scans of that night.
 */
export function gateVerdict(
  text: string,
  night: GateNight,
  scans: readonly TicketScan[],
  now = Date.now(),
): GateVerdict {
  const code = ticketCodeFrom(text);
  if (!code) return { kind: 'not-a-ticket' };
  const ticket = night.tickets.find((t) => t.code === code);
  if (!ticket) return { kind: 'unknown', code };
  const mine = scans
    .filter((s) => s.code === code && s.screeningId === night.screeningId)
    .sort((a, b) => a.at.localeCompare(b.at))[0];
  if (ticket.status === 'used' || ticket.usedAt) {
    const at = ticket.usedAt ?? mine?.at ?? night.fetchedAt;
    return { kind: 'used', ticket, at, here: !!mine && mine.at <= at };
  }
  if (mine) return { kind: 'used', ticket, at: mine.at, here: true };
  if (ticket.status === 'cancelled') return { kind: 'cancelled', ticket };
  if (ticket.status === 'expired' || lapsed(ticket, now)) {
    return { kind: 'expired', ticket };
  }
  const toPay = !ticket.paid;
  return {
    kind: 'admit',
    ticket,
    toPay,
    due: toPay ? ticket.totalMillimes : 0,
  };
}

/** Tonight at the gate: tickets that can still come, and who is in. */
export interface GateCounts {
  /** Tickets that may still come in or already have: not cancelled or lapsed. */
  readonly tickets: number;
  /** People those tickets are for. */
  readonly people: number;
  /** Tickets let in, here or by any phone the server heard from. */
  readonly ticketsIn: number;
  readonly peopleIn: number;
}

export function gateCounts(
  night: GateNight,
  scans: readonly TicketScan[],
  now = Date.now(),
): GateCounts {
  const mine = new Set(
    scans.filter((s) => s.screeningId === night.screeningId).map((s) => s.code),
  );
  let tickets = 0;
  let people = 0;
  let ticketsIn = 0;
  let peopleIn = 0;
  for (const t of night.tickets) {
    const inside = t.status === 'used' || !!t.usedAt || mine.has(t.code);
    if (!inside && (t.status !== 'booked' || lapsed(t, now))) continue;
    tickets += 1;
    people += t.people;
    if (inside) {
      ticketsIn += 1;
      peopleIn += t.people;
    }
  }
  return { tickets, people, ticketsIn, peopleIn };
}

/** A scan the bookings team should look at (`scan_conflicts`). */
export interface ScanConflict {
  readonly id: string;
  /** `duplicate`: let in twice; `refused`: let in after it was cancelled. */
  readonly outcome: Exclude<ScanOutcome, 'admitted'>;
  readonly code: string;
  readonly screeningId: string;
  readonly title: string;
  readonly seats: readonly string[];
  readonly people: number;
  readonly name: string;
  readonly scannedAt: string;
  readonly scannedBy: string;
  readonly device: string;
  readonly collectedMillimes: number;
  /** The scan that used the ticket first; null for a refused one. */
  readonly firstAt: string | null;
  readonly firstBy: string | null;
  readonly firstDevice: string | null;
}
