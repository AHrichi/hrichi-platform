import { addDays, isDate } from '../dates';
import type { Lang, Localized } from '../models';

/**
 * A visitor asks to come (features 26 and 33, ADR-0041): what for, when,
 * how many. It is a request, not a booking: the team calls or messages
 * back on WhatsApp to confirm, as they do today. No payment online yet
 * (feature 31 decided later).
 */
export type VisitKind =
  'family' | 'friends' | 'team-building' | 'birthday' | 'school' | 'other';

export const VISIT_KINDS: readonly VisitKind[] = [
  'family',
  'friends',
  'team-building',
  'birthday',
  'school',
  'other',
];

export type DaySlot = 'morning' | 'afternoon' | 'evening' | 'any';

export const DAY_SLOTS: readonly DaySlot[] = [
  'morning',
  'afternoon',
  'evening',
  'any',
];

export const MAX_PEOPLE = 500;
export const MAX_NAME = 80;
export const MAX_NOTE = 600;
/** How far ahead a request may be for: half a year. */
export const MAX_DAYS_AHEAD = 183;
export const MAX_REQUEST_ACTIVITIES = 12;

export interface ReservationDraft {
  readonly kind: VisitKind | null;
  /** The site's activity slugs. */
  readonly activities: readonly string[];
  readonly day: string;
  readonly slot: DaySlot;
  readonly people: string;
  readonly name: string;
  readonly phone: string;
  readonly note: string;
  /** Nights in the tents, when camping is asked for; null: no camping. */
  readonly nights: number | null;
  /** Agreed to be contacted and to the data being kept (INPDP, feature 34). */
  readonly consent: boolean;
}

export type ReservationProblem =
  | 'missing-kind'
  | 'bad-day'
  | 'past-day'
  | 'too-far'
  | 'bad-people'
  | 'missing-name'
  | 'bad-phone'
  | 'too-long'
  | 'no-consent';

/**
 * A phone number as one string of digits with its country, or null.
 * Tunisian numbers are 8 digits; written alone they get +216. Spaces, dots
 * and dashes are fine; anything else isn't a phone number.
 */
export function normalizePhone(typed: string): string | null {
  const t = typed.trim();
  if (!/^\+?[\d\s.\-()]{8,20}$/.test(t)) return null;
  let digits = t.replace(/\D/g, '');
  if (t.startsWith('00')) digits = digits.slice(2);
  else if (!t.startsWith('+')) {
    if (digits.length === 8) digits = `216${digits}`;
    else return null;
  }
  if (digits.startsWith('216') && digits.length !== 11) return null;
  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

export function reservationProblems(
  d: ReservationDraft,
  today: string,
): ReservationProblem[] {
  const out: ReservationProblem[] = [];
  if (!d.kind) out.push('missing-kind');
  if (!isDate(d.day)) out.push('bad-day');
  else if (d.day < today) out.push('past-day');
  else if (d.day > addDays(today, MAX_DAYS_AHEAD)) out.push('too-far');
  const p = d.people.trim();
  if (!/^\d+$/.test(p) || Number(p) < 1 || Number(p) > MAX_PEOPLE) {
    out.push('bad-people');
  }
  if (!d.name.trim()) out.push('missing-name');
  if (!normalizePhone(d.phone)) out.push('bad-phone');
  if (
    d.name.trim().length > MAX_NAME ||
    d.note.trim().length > MAX_NOTE ||
    d.activities.length > MAX_REQUEST_ACTIVITIES
  ) {
    out.push('too-long');
  }
  if (!d.consent) out.push('no-consent');
  return out;
}

/** What is sent to the server's `request_reservation`. */
export interface ReservationInput {
  readonly kind: VisitKind;
  readonly activities: readonly string[];
  readonly day: string;
  readonly slot: DaySlot;
  readonly people: number;
  readonly name: string;
  readonly phone: string;
  readonly note: string;
  /** Left out unless camping is asked for (ADR-0050). */
  readonly nights?: number;
  readonly lang: Lang;
}

export function reservationInput(
  d: ReservationDraft,
  lang: Lang,
): ReservationInput {
  return {
    kind: d.kind ?? 'other',
    activities: [...new Set(d.activities)],
    day: d.day,
    slot: d.slot,
    people: Number(d.people.trim()),
    name: d.name.trim(),
    phone: normalizePhone(d.phone) ?? d.phone.trim(),
    note: d.note.trim(),
    ...(d.nights ? { nights: d.nights } : {}),
    lang,
  };
}

export type RequestStatus = 'new' | 'confirmed' | 'declined' | 'done';

export const REQUEST_STATUSES: readonly RequestStatus[] = [
  'new',
  'confirmed',
  'declined',
  'done',
];

/**
 * What a visitor sees of their own request on the check page: never the
 * name, the phone or the note, so a reference read over a shoulder gives
 * nothing away but the plan.
 */
export interface RequestState {
  readonly ref: string;
  /**
   * `open-day`: an open-day sign-up (ADR-0043); `camp`: a place at a camp
   * (ADR-0050); `course`: a course asked for (ADR-0056). All are checked
   * the same way.
   */
  readonly kind: VisitKind | 'open-day' | 'camp' | 'course';
  /** Null only for a course whose date isn't agreed, with no day wished for. */
  readonly day: string | null;
  readonly slot: DaySlot;
  /** The hour agreed with the team; null: not yet. */
  readonly time?: string | null;
  readonly people: number;
  readonly status: RequestStatus;
  /** Which course it is; null for the others. */
  readonly title?: Localized | null;
  /** False: `day` is only the day a visitor wished for a course on. */
  readonly dated?: boolean;
}

/** The server's answer, checked; null when it isn't a request's state. */
export function readRequestState(raw: unknown): RequestState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const kind = r['kind'];
  const slot = r['slot'];
  const status = r['status'];
  const people = r['people'];
  if (
    typeof r['ref'] !== 'string' ||
    !(
      kind === 'open-day' ||
      kind === 'camp' ||
      kind === 'course' ||
      (VISIT_KINDS as readonly unknown[]).includes(kind)
    ) ||
    !(typeof r['day'] === 'string'
      ? isDate(r['day'])
      : kind === 'course' && r['day'] === null) ||
    !(DAY_SLOTS as readonly unknown[]).includes(slot) ||
    typeof people !== 'number' ||
    !Number.isInteger(people) ||
    !(REQUEST_STATUSES as readonly unknown[]).includes(status)
  )
    return null;
  return {
    ref: r['ref'],
    kind: kind as RequestState['kind'],
    day: r['day'] as string | null,
    slot: slot as DaySlot,
    time:
      typeof r['time'] === 'string' && /^\d{2}:\d{2}$/.test(r['time'])
        ? r['time']
        : null,
    people,
    status: status as RequestStatus,
    ...(kind === 'course'
      ? { title: titleOf(r['title']), dated: r['dated'] === true }
      : {}),
  };
}

function titleOf(raw: unknown): Localized | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const said = (l: Lang) => (typeof t[l] === 'string' ? t[l] : '');
  return { fr: said('fr'), ar: said('ar'), en: said('en') };
}

/**
 * A reference as typed: spaces, dashes and case don't matter. (The codes
 * leave out 0, 1, I, L and O, so none can be mistaken for another.)
 */
export function cleanReference(typed: string): string {
  return typed.toUpperCase().replace(/[\s-]/g, '');
}

/** A request as the team sees it. */
export interface ReservationRequest extends Omit<ReservationInput, 'phone'> {
  readonly id: string;
  readonly ref: string;
  /** Null when the team wrote it down without one (ADR-0051). */
  readonly phone: string | null;
  /** `HH:MM` agreed with the visitor; null: only the part of the day. */
  readonly agreedTime: string | null;
  /** Asked on the website, or written down by the team. */
  readonly source: 'online' | 'team';
  readonly status: RequestStatus;
  readonly createdAt: string;
  readonly staffNote: string;
  /** The camp the team made of it (ADR-0050); null: none. */
  readonly campId: string | null;
}

/**
 * A WhatsApp link that opens a chat with the visitor and a message ready
 * to send (the free way, features.md §7 answer 4). `wa.me` wants the
 * number's digits only.
 */
export function whatsAppLink(
  phone: string | null,
  message: string,
): string | null {
  const n = normalizePhone(phone ?? '');
  if (!n) return null;
  return `https://wa.me/${n.slice(1)}?text=${encodeURIComponent(message)}`;
}

const WHEN: Readonly<Record<Lang, (day: string, at: string) => string>> = {
  fr: (day, at) => `${day} à ${at}`,
  en: (day, at) => `${day} at ${at}`,
  ar: (day, at) => `${day} على الساعة ${at}`,
};

/** "samedi 26 décembre à 15:00": a day as said, with its hour if agreed. */
export function dayAndTime(lang: Lang, day: string, at: string | null): string {
  return at ? WHEN[lang](day, at) : day;
}
