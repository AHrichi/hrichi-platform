import { addDays, daysBetween, isDate } from './dates';
import type { Lang } from './models';
import {
  hoursOn,
  type OpeningException,
  type OpeningPeriod,
} from './park-info';
import {
  type DaySlot,
  MAX_NAME,
  MAX_NOTE,
  MAX_PEOPLE,
  normalizePhone,
  type RequestStatus,
  type VisitKind,
} from './site/reservations';

/**
 * Everything the park has planned, on one calendar (ADR-0051): movie
 * nights, camps, courses, visitors' bookings, the open day, and the team's
 * own events. Each keeps its own page; this is where they meet.
 */
export type CalendarType =
  'film' | 'camp' | 'course' | 'visit' | 'event' | 'openday';
export const CALENDAR_TYPES: readonly CalendarType[] = [
  'film',
  'camp',
  'course',
  'visit',
  'event',
  'openday',
];

interface Planned {
  readonly id: string;
  readonly title: string;
  readonly from: string;
  /** Its last day, itself included. */
  readonly to: string;
  /** `HH:MM` at the park; null: all day, or no hour agreed. */
  readonly at: string | null;
  readonly until: string | null;
  readonly people: number;
  readonly cancelled: boolean;
}

export interface PlannedFilm extends Planned {
  readonly type: 'film';
  readonly capacity: number;
  readonly licensed: boolean;
  readonly published: boolean;
}

export interface PlannedCamp extends Planned {
  readonly type: 'camp';
  readonly capacity: number;
  readonly nights: number;
  /** One group's own; false: open to everyone. */
  readonly group: boolean;
  readonly published: boolean;
  /** Bookings nobody has answered. */
  readonly toAnswer: number;
}

/** A date of a course (ADR-0056). */
export interface PlannedCourse extends Planned {
  readonly type: 'course';
  readonly capacity: number;
  /** One group's own; false: open to everyone. */
  readonly group: boolean;
  readonly published: boolean;
  readonly place: string;
  readonly instructor: string;
  /** Requests nobody has answered. */
  readonly toAnswer: number;
}

/** A visit asked for on the website, or written down by the team. */
export interface PlannedVisit extends Planned {
  readonly type: 'visit';
  readonly ref: string;
  readonly kind: VisitKind;
  readonly status: RequestStatus;
  readonly slot: DaySlot;
  readonly activities: readonly string[];
  /** Null when the team wrote it down without one. */
  readonly phone: string | null;
  readonly note: string;
  readonly staffNote: string;
  readonly lang: Lang;
  readonly source: 'online' | 'team';
  readonly nights: number | null;
  readonly campId: string | null;
}

/** The team's own: a concert, a private party, works, a training day. */
export type ParkEventKind = 'public' | 'private' | 'works' | 'team' | 'other';
export const PARK_EVENT_KINDS: readonly ParkEventKind[] = [
  'public',
  'private',
  'works',
  'team',
  'other',
];

export interface PlannedEvent extends Planned {
  readonly type: 'event';
  readonly kind: ParkEventKind;
  readonly place: string;
  readonly note: string;
}

export interface PlannedOpenDay extends Planned {
  readonly type: 'openday';
  readonly capacity: number;
}

export type CalendarItem =
  | PlannedFilm
  | PlannedCamp
  | PlannedCourse
  | PlannedVisit
  | PlannedEvent
  | PlannedOpenDay;

/** One of a kind: a film and a camp may share an id, a calendar key never. */
export const keyOf = (i: Pick<CalendarItem, 'type' | 'id'>): string =>
  `${i.type}:${i.id}`;

/** What the server gives for a period, for what this person may see. */
export interface ParkCalendar {
  readonly from: string;
  readonly to: string;
  readonly items: readonly CalendarItem[];
  readonly week: readonly OpeningPeriod[];
  readonly exceptions: readonly OpeningException[];
}

// --------------------------------------------------------------- reading --

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * The server's answer, checked: an item with no real days, or of a kind
 * this version doesn't know, is left out rather than drawn wrong.
 */
export function readParkCalendar(raw: unknown): ParkCalendar | null {
  if (!isObj(raw) || !Array.isArray(raw['items'])) return null;
  const items = (raw['items'] as unknown[]).filter(
    (i): i is Record<string, unknown> =>
      isObj(i) &&
      typeof i['id'] === 'string' &&
      (CALENDAR_TYPES as readonly unknown[]).includes(i['type']) &&
      isDate(String(i['from'])) &&
      isDate(String(i['to'])) &&
      String(i['from']) <= String(i['to']),
  );
  return {
    from: String(raw['from']),
    to: String(raw['to']),
    items: items as unknown as CalendarItem[],
    week: Array.isArray(raw['week']) ? (raw['week'] as OpeningPeriod[]) : [],
    exceptions: Array.isArray(raw['exceptions'])
      ? (raw['exceptions'] as OpeningException[])
      : [],
  };
}

// ------------------------------------------------------------- the order --

/** Where a visit with no agreed hour comes in its day. */
const SLOT_CLOCK: Readonly<Record<DaySlot, string>> = {
  any: '',
  morning: '09:00',
  afternoon: '14:00',
  evening: '18:00',
};

/** The hour an item is sorted by; '' is first: all day long. */
export function clockOf(i: CalendarItem): string {
  if (i.at && i.from === i.to) return i.at;
  // On the days it spans, a long one comes before the day's own.
  if (i.from !== i.to) return '';
  return i.type === 'visit' ? SLOT_CLOCK[i.slot] : '';
}

export function byClock(a: CalendarItem, b: CalendarItem): number {
  return (
    clockOf(a).localeCompare(clockOf(b)) ||
    a.from.localeCompare(b.from) ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id)
  );
}

/** What is on, that day, in order. */
export function itemsOn(
  items: readonly CalendarItem[],
  day: string,
): CalendarItem[] {
  return items.filter((i) => i.from <= day && i.to >= day).sort(byClock);
}

/** Which of its days this is: the second of three. Null for a single day. */
export function dayOfItem(
  i: Pick<CalendarItem, 'from' | 'to'>,
  day: string,
): { readonly n: number; readonly of: number } | null {
  const of = daysBetween(i.from, i.to) + 1;
  return of > 1 ? { n: daysBetween(i.from, day) + 1, of } : null;
}

/** People expected that day: who comes for sure, not who only asked. */
export function peopleOn(items: readonly CalendarItem[], day: string): number {
  return itemsOn(items, day)
    .filter(
      (i) =>
        !i.cancelled &&
        (i.type !== 'visit' || i.status === 'confirmed' || i.status === 'done'),
    )
    .reduce((n, i) => n + i.people, 0);
}

// ----------------------------------------------------------- the opening --

/** Closed that day, by the park's hours. Never when no hours are set. */
export function isClosedOn(
  day: string,
  c: Pick<ParkCalendar, 'week' | 'exceptions'>,
): boolean {
  if (!c.week.length && !c.exceptions.some((x) => x.day === day)) return false;
  return hoursOn(day, c.week, c.exceptions).periods.length === 0;
}

// --------------------------------------------------------- what to do --

/**
 * What on an item still needs someone, the most pressing first:
 * - `answer`: a visitor waits for a yes or a no;
 * - `over`: more people than places;
 * - `no-licence`: a film nobody may be let in to yet;
 * - `closed`: visitors are due on a day the park is closed;
 * - `off-site`: a film visitors can't see on the website.
 */
export type CalendarFlag =
  'answer' | 'over' | 'no-licence' | 'closed' | 'off-site';

export function flagsOf(
  i: CalendarItem,
  c: Pick<ParkCalendar, 'week' | 'exceptions'>,
  today: string,
): readonly CalendarFlag[] {
  if (i.cancelled || i.to < today) return [];
  const out: CalendarFlag[] = [];
  if (i.type === 'visit' && i.status === 'new') out.push('answer');
  if ((i.type === 'camp' || i.type === 'course') && i.toAnswer > 0) {
    out.push('answer');
  }
  if (
    (i.type === 'film' || i.type === 'camp' || i.type === 'course') &&
    i.people > i.capacity
  ) {
    out.push('over');
  }
  if (i.type === 'film' && !i.licensed) out.push('no-licence');
  // The team's works and meetings are often on the closed day on purpose.
  const forVisitors =
    i.type !== 'event' || i.kind === 'public' || i.kind === 'private';
  if (forVisitors && isClosedOn(i.from, c)) out.push('closed');
  if (i.type === 'film' && !i.published) out.push('off-site');
  return out;
}

/** Everything from today on that needs someone, the soonest first. */
export function toLookAt(
  c: ParkCalendar,
  today: string,
): readonly {
  readonly item: CalendarItem;
  readonly flags: readonly CalendarFlag[];
}[] {
  return c.items
    .map((item) => ({
      item,
      // A film off the website is worth saying on it, not worth a to-do.
      flags: flagsOf(item, c, today).filter((f) => f !== 'off-site'),
    }))
    .filter((x) => x.flags.length)
    .sort(
      (a, b) =>
        a.item.from.localeCompare(b.item.from) || byClock(a.item, b.item),
    );
}

/** May still be moved: it hasn't begun, and it isn't over or called off. */
export function canMove(i: CalendarItem, today: string): boolean {
  if (i.type === 'openday' || i.cancelled) return false;
  if (i.type === 'visit' && (i.status === 'declined' || i.status === 'done')) {
    return false;
  }
  return i.from >= today;
}

// ------------------------------------------------------------- an event --

export interface ParkEventDraft {
  readonly title: string;
  readonly kind: ParkEventKind;
  readonly from: string;
  readonly to: string;
  readonly allDay: boolean;
  readonly at: string;
  readonly until: string;
  readonly place: string;
  readonly note: string;
  /** Weeks to repeat it for, after the first: each is an event of its own. */
  readonly repeat: number;
}

/** What is stored. */
export interface ParkEventInput {
  readonly title: string;
  readonly kind: ParkEventKind;
  readonly from: string;
  readonly to: string;
  readonly at: string | null;
  readonly until: string | null;
  readonly place: string;
  readonly note: string;
}

export const MAX_EVENT_DAYS = 60;
export const MAX_EVENT_REPEAT = 26;
export const MAX_EVENT_TITLE = 120;
export const MAX_EVENT_PLACE = 120;
export const MAX_EVENT_NOTE = 1000;
/** How far ahead anything may be planned: two years. */
export const MAX_PLAN_AHEAD = 730;

export type ParkEventProblem =
  | 'missing-title'
  | 'bad-day'
  | 'too-far'
  | 'ends-first'
  | 'too-long'
  | 'bad-time'
  | 'time-order';

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parkEventProblems(
  d: ParkEventDraft,
  today: string,
): ParkEventProblem[] {
  const out: ParkEventProblem[] = [];
  if (!d.title.trim()) out.push('missing-title');
  if (!isDate(d.from) || !isDate(d.to)) out.push('bad-day');
  else {
    if (daysBetween(today, d.to) > MAX_PLAN_AHEAD) out.push('too-far');
    if (d.to < d.from) out.push('ends-first');
    else if (daysBetween(d.from, d.to) >= MAX_EVENT_DAYS) out.push('too-long');
  }
  if (!d.allDay) {
    if (!CLOCK.test(d.at) || (d.until !== '' && !CLOCK.test(d.until))) {
      out.push('bad-time');
    } else if (d.until !== '' && d.from === d.to && d.until <= d.at) {
      out.push('time-order');
    }
  }
  return out;
}

/** The event, and its repeats a week apart. */
export function parkEvents(d: ParkEventDraft): readonly ParkEventInput[] {
  const times = Math.min(MAX_EVENT_REPEAT, Math.max(0, Math.trunc(d.repeat)));
  return Array.from({ length: times + 1 }, (_, week) => ({
    title: d.title.trim(),
    kind: d.kind,
    from: addDays(d.from, week * 7),
    to: addDays(d.to, week * 7),
    at: d.allDay ? null : d.at,
    until: d.allDay || !d.until ? null : d.until,
    place: d.place.trim(),
    note: d.note.trim(),
  }));
}

export function draftOfEvent(
  day: string,
  e: PlannedEvent | null = null,
): ParkEventDraft {
  return {
    title: e?.title ?? '',
    kind: e?.kind ?? 'public',
    from: e?.from ?? day,
    to: e?.to ?? day,
    allDay: e ? e.at === null : false,
    at: e?.at ?? '18:00',
    until: e?.until ?? '',
    place: e?.place ?? '',
    note: e?.note ?? '',
    repeat: 0,
  };
}

// ------------------------------------------- a booking the team writes --

/** Someone called or wrote on WhatsApp: the same booking, by the team. */
export interface TeamBookingDraft {
  readonly kind: VisitKind;
  readonly day: string;
  readonly slot: DaySlot;
  /** `HH:MM`, or '' when no hour is agreed. */
  readonly at: string;
  readonly people: number;
  readonly name: string;
  readonly phone: string;
  readonly activities: readonly string[];
  readonly note: string;
  readonly lang: Lang;
}

export type TeamBookingProblem =
  | 'missing-name'
  | 'bad-day'
  | 'past-day'
  | 'bad-people'
  | 'bad-phone'
  | 'bad-time';

export function teamBookingProblems(
  d: TeamBookingDraft,
  today: string,
): TeamBookingProblem[] {
  const out: TeamBookingProblem[] = [];
  if (!d.name.trim() || d.name.trim().length > MAX_NAME) {
    out.push('missing-name');
  }
  if (!isDate(d.day)) out.push('bad-day');
  else if (d.day < today) out.push('past-day');
  if (!Number.isInteger(d.people) || d.people < 1 || d.people > MAX_PEOPLE) {
    out.push('bad-people');
  }
  if (d.phone.trim() && !normalizePhone(d.phone)) out.push('bad-phone');
  if (d.at && !CLOCK.test(d.at)) out.push('bad-time');
  return out;
}

export interface TeamBookingInput {
  readonly kind: VisitKind;
  readonly day: string;
  readonly slot: DaySlot;
  readonly at: string | null;
  readonly people: number;
  readonly name: string;
  readonly phone: string | null;
  readonly activities: readonly string[];
  readonly note: string;
  readonly lang: Lang;
}

export function teamBookingInput(d: TeamBookingDraft): TeamBookingInput {
  return {
    kind: d.kind,
    day: d.day,
    slot: d.at ? slotOf(d.at) : d.slot,
    at: d.at || null,
    people: d.people,
    name: d.name.trim(),
    phone: normalizePhone(d.phone),
    activities: [...new Set(d.activities)],
    note: d.note.trim().slice(0, MAX_NOTE),
    lang: d.lang,
  };
}

/** The part of the day an hour is in. */
export function slotOf(clock: string): DaySlot {
  return clock < '12:00'
    ? 'morning'
    : clock < '17:00'
      ? 'afternoon'
      : 'evening';
}
