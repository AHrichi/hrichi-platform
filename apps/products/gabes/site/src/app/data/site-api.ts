import { InjectionToken } from '@angular/core';
import {
  type CampBooked,
  type CampBookingInput,
  type CinemaTicket,
  type CourseAsked,
  type CourseRequestInput,
  type OpenDaySignupInput,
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
 * - `closed`: booking for this screening, camp or course has closed;
 * - `taken`: someone else just took one of the seats;
 * - `full`: the venue's capacity is reached;
 * - `limit`: this phone has booked or asked enough for today;
 * - `tries`: this connection has sent enough for now (ADR-0048);
 * - `already`: this phone is already signed up for the open day;
 * - `bad`: the server refused what was sent (the page checked it first).
 */
export type SiteErrorKind =
  | 'offline'
  | 'unavailable'
  | 'closed'
  | 'taken'
  | 'full'
  | 'limit'
  | 'tries'
  | 'already'
  | 'bad';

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
  /** When it must be paid by; null: no limit (pay at the gate). */
  readonly payBy: string | null;
}

export interface BookSeats {
  readonly screeningId: string;
  readonly seats: readonly string[];
  readonly name: string;
  readonly phone: string;
  readonly lang: 'ar' | 'fr' | 'en';
}

/** An open-day sign-up, done (ADR-0043). */
export interface SignedUp {
  readonly ref: string;
  readonly day: string;
  readonly people: number;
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
  /** Signs up for the open day; refused when closed, full or already in. */
  signUpOpenDay(input: OpenDaySignupInput): Promise<SignedUp>;
  /** A place at an open camp (ADR-0050); refused when closed or full. */
  bookCamp(input: CampBookingInput): Promise<CampBooked>;
  /** A course (ADR-0056), on one of its dates or on one to agree. */
  requestCourse(input: CourseRequestInput): Promise<CourseAsked>;
  /**
   * A form is on screen: start the puzzle its sending needs (ADR-0048),
   * so it is solved by the time the visitor sends it.
   */
  prepareForm(): void;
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
  if (/booking-closed|open-day-closed/.test(message)) return 'closed';
  if (/already-signed-up/.test(message)) return 'already';
  if (/\bfull\b/.test(message)) return 'full';
  if (/too-many-tries/.test(message)) return 'tries';
  if (/too-many/.test(message)) return 'limit';
  return 'bad';
}
