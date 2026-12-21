import { InjectionToken } from '@angular/core';
import {
  type CinemaTicket,
  type PublicSite,
  type RequestState,
  type ReservationInput,
} from '@ah/products/gabes/domain/site';
import { DemoSiteApi } from './demo-site-api';
import { LiveSiteApi } from './live-site-api';

/**
 * Why a visitor's call didn't go through, in the words the page needs:
 * - `offline`: no network; try again;
 * - `unavailable`: the server has no such function yet (not migrated) or
 *   is down: the page offers WhatsApp or the phone instead;
 * - `closed`: booking for this screening has closed;
 * - `taken`: someone else just took one of the seats;
 * - `full`: the venue's capacity is reached;
 * - `limit`: this phone has booked or asked enough for today;
 * - `bad`: the server refused what was sent (the page checked it first).
 */
export type SiteErrorKind =
  'offline' | 'unavailable' | 'closed' | 'taken' | 'full' | 'limit' | 'bad';

export class SiteError extends Error {
  constructor(
    readonly kind: SiteErrorKind,
    message: string = kind,
  ) {
    super(message);
  }
}

export interface Booked {
  readonly code: string;
  readonly people: number;
  readonly totalMillimes: number | null;
}

export interface BookSeats {
  readonly screeningId: string;
  readonly seats: readonly string[];
  readonly name: string;
  readonly phone: string;
  readonly lang: 'ar' | 'fr' | 'en';
}

/** What a visitor can ask the server (ADR-0041). */
export interface SiteApi {
  /** Null when there is no server or nothing to read. */
  publicSite(): Promise<PublicSite | null>;
  takenSeats(screeningId: string): Promise<string[]>;
  bookSeats(booking: BookSeats): Promise<Booked>;
  requestReservation(input: ReservationInput): Promise<string>;
  ticket(code: string): Promise<CinemaTicket | null>;
  /** A booking request's state by its reference; null when none has it. */
  requestStatus(ref: string): Promise<RequestState | null>;
}

export const SITE_API = new InjectionToken<SiteApi>('SITE_API');

export function siteApiFor(
  supabase: { readonly url: string; readonly anonKey: string } | null,
): SiteApi {
  return supabase
    ? new LiveSiteApi(supabase.url, supabase.anonKey)
    : new DemoSiteApi();
}

/** The server's refusal, from the message its functions raise. */
export function errorKindOf(message: string): SiteErrorKind {
  if (/seat-taken/.test(message)) return 'taken';
  if (/booking-closed/.test(message)) return 'closed';
  if (/\bfull\b/.test(message)) return 'full';
  if (/too-many/.test(message)) return 'limit';
  return 'bad';
}
