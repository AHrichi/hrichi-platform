import { addDays, daysBetween, isDate } from './dates';
import type { Lang, Localized } from './models';
import { isClock } from './site/camping';
import {
  type CourseAsker,
  type CourseBody,
  courseEnds,
  MAX_COURSE_DAYS,
  MAX_COURSE_PLACES,
  MAX_GROUP_PRICE,
  MAX_ORGANISATION,
  MAX_PERSON_PRICE,
} from './site/courses';
import { type DaySlot, MAX_NAME, normalizePhone } from './site/reservations';

/**
 * Giving courses (ADR-0056): what is taught, the dates, who asks, who came
 * and who has a certificate of attendance. What visitors read and send is
 * in `site/courses`.
 */

/** Something the park teaches. The owner adds them; none is in the code. */
export interface Course {
  readonly id: string;
  /** In its address on the website; made once, from its first name. */
  readonly slug: string;
  readonly title: Localized;
  readonly body: CourseBody;
  readonly personMillimes: number | null;
  readonly groupMillimes: number | null;
  readonly maxPeople: number;
  readonly certificate: boolean;
  /** For the team only. */
  readonly teamNote: string;
  readonly published: boolean;
  /** No longer given: off the lists, kept for its past dates. */
  readonly archived: boolean;
  readonly position: number;
}

/** What the team fills in; the slug is made and the order is dragged. */
export type CourseFields = Omit<Course, 'id' | 'slug' | 'position'>;

/** `open`: anyone joins, on the website. `group`: one group's own date. */
export type CourseSessionKind = 'open' | 'group';

export interface CourseSession {
  readonly id: string;
  readonly courseId: string;
  readonly kind: CourseSessionKind;
  readonly startsOn: string;
  readonly days: number;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly capacity: number;
  readonly place: string;
  readonly instructor: string;
  readonly note: string;
  readonly published: boolean;
  readonly cancelled: boolean;
}

export type CourseSessionFields = Omit<CourseSession, 'id' | 'courseId'>;

export type CourseRequestStatus = 'new' | 'confirmed' | 'declined';

/** What the team writes down for someone who calls or writes. */
export interface CourseGuest {
  readonly sessionId: string | null;
  readonly who: CourseAsker;
  readonly organisation: string;
  readonly name: string;
  /** Null when it was written down without one. */
  readonly phone: string | null;
  readonly people: number;
  readonly wishDay: string | null;
  readonly slot: DaySlot;
  readonly note: string;
  readonly lang: Lang;
}

export interface CourseRequest extends CourseGuest {
  readonly id: string;
  /** The visitor's reference. */
  readonly ref: string;
  readonly courseId: string;
  readonly source: 'online' | 'team';
  readonly status: CourseRequestStatus;
  readonly totalMillimes: number | null;
  readonly paidAt: string | null;
  readonly staffNote: string;
  readonly createdAt: string;
}

/** Someone on a date, by name. */
export interface CoursePerson {
  readonly id: string;
  readonly requestId: string;
  readonly fullName: string;
  /** Null: nobody has said yet. */
  readonly came: boolean | null;
  readonly certificateNo: string | null;
  readonly certificateAt: string | null;
}

// ------------------------------------------------------------- a course --

/** The first of its names that is written, in the reader's language first. */
export function courseName(title: Localized, lang: Lang): string {
  return (
    title[lang].trim() || title.fr.trim() || title.en.trim() || title.ar.trim()
  );
}

/** An address from a name, free among those taken: `premiers-secours-2`. */
export function courseSlug(title: Localized, taken: readonly string[]): string {
  const latin = (text: string) =>
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50)
      .replace(/-+$/, '');
  // An Arabic name alone gives no letters an address can hold.
  const base = latin(title.fr) || latin(title.en) || 'formation';
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export type CourseProblem =
  'missing-title' | 'bad-places' | 'bad-price' | 'nothing-to-read';

/**
 * What to fix before saving. A course goes on the website only with the
 * owner's own words on it: a name alone would leave visitors guessing.
 */
export function courseProblems(c: CourseFields): CourseProblem[] {
  const out: CourseProblem[] = [];
  const written = (t: Localized) => Object.values(t).some((x) => x.trim());
  if (!written(c.title)) out.push('missing-title');
  if (
    !Number.isInteger(c.maxPeople) ||
    c.maxPeople < 1 ||
    c.maxPeople > MAX_COURSE_PLACES
  ) {
    out.push('bad-places');
  }
  const priced = (v: number | null, max: number) =>
    v === null || (Number.isInteger(v) && v >= 0 && v <= max);
  if (
    !priced(c.personMillimes, MAX_PERSON_PRICE) ||
    !priced(c.groupMillimes, MAX_GROUP_PRICE)
  ) {
    out.push('bad-price');
  }
  if (c.published && !written(c.body.summary) && !written(c.body.about)) {
    out.push('nothing-to-read');
  }
  return out;
}

/** Languages in which visitors would read the name or the text in another. */
export function missingLangs(
  c: Pick<CourseFields, 'title' | 'body'>,
): readonly Lang[] {
  return (['fr', 'ar', 'en'] as const).filter(
    (l) =>
      !c.title[l].trim() ||
      (!c.body.summary[l].trim() && !c.body.about[l].trim()),
  );
}

// --------------------------------------------------------------- a date --

type Stretch = Pick<CourseSession, 'startsOn' | 'days'>;

export function sessionEndsOn(s: Stretch): string {
  return courseEnds(s.startsOn, s.days);
}

export type SessionPhase = 'coming' | 'now' | 'past';

export function sessionPhase(s: Stretch, today: string): SessionPhase {
  if (today < s.startsOn) return 'coming';
  return today <= sessionEndsOn(s) ? 'now' : 'past';
}

export type SessionProblem =
  'bad-day' | 'too-far' | 'bad-days' | 'bad-time' | 'time-order' | 'bad-places';

/** How far ahead a date may be planned: two years, as on the calendar. */
const MAX_AHEAD = 730;

export function sessionProblems(
  s: CourseSessionFields,
  today: string,
): SessionProblem[] {
  const out: SessionProblem[] = [];
  if (!isDate(s.startsOn)) out.push('bad-day');
  else if (daysBetween(today, s.startsOn) > MAX_AHEAD) out.push('too-far');
  if (!Number.isInteger(s.days) || s.days < 1 || s.days > MAX_COURSE_DAYS) {
    out.push('bad-days');
  }
  if (!isClock(s.startsAt) || !isClock(s.endsAt)) out.push('bad-time');
  else if (s.endsAt <= s.startsAt) out.push('time-order');
  if (
    !Number.isInteger(s.capacity) ||
    s.capacity < 1 ||
    s.capacity > MAX_COURSE_PLACES
  ) {
    out.push('bad-places');
  }
  return out;
}

export interface SessionClash {
  readonly session: CourseSession;
  /** The same person, the same place, or both. */
  readonly on: readonly ('instructor' | 'place')[];
}

const same = (a: string, b: string) =>
  a.trim() !== '' && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Other dates at the same time with the same instructor or place. */
export function sessionClashes(
  s: Omit<CourseSession, 'courseId'>,
  all: readonly CourseSession[],
): readonly SessionClash[] {
  if (s.cancelled || !isDate(s.startsOn)) return [];
  const end = sessionEndsOn(s);
  return all
    .filter(
      (o) =>
        o.id !== s.id &&
        !o.cancelled &&
        o.startsOn <= end &&
        sessionEndsOn(o) >= s.startsOn &&
        o.startsAt < s.endsAt &&
        o.endsAt > s.startsAt,
    )
    .map((session) => ({
      session,
      on: (['instructor', 'place'] as const).filter((k) =>
        same(session[k], s[k]),
      ),
    }))
    .filter((c) => c.on.length > 0);
}

// ----------------------------------------------------------- who comes --

/** Requests that hold places on a date: declined ones don't. */
export function onSession(
  requests: readonly CourseRequest[],
  sessionId: string,
): CourseRequest[] {
  return requests.filter(
    (r) => r.sessionId === sessionId && r.status !== 'declined',
  );
}

/** Asked with no date, or for one that was called off: someone must answer. */
export function waitingForDate(
  requests: readonly CourseRequest[],
  sessions: readonly CourseSession[],
): CourseRequest[] {
  const off = new Set(sessions.filter((s) => s.cancelled).map((s) => s.id));
  return requests.filter(
    (r) =>
      (r.status === 'new' && r.sessionId === null) ||
      (r.status !== 'declined' && r.sessionId !== null && off.has(r.sessionId)),
  );
}

export interface SessionCounts {
  readonly people: number;
  /** Below zero when the team let in more than there are places. */
  readonly placesLeft: number;
  /** Requests nobody has answered. */
  readonly toAnswer: number;
  readonly unpaid: number;
  readonly unpaidMillimes: number;
  readonly paidMillimes: number;
  /** Confirmed people whose name isn't written. */
  readonly unnamed: number;
  /** Named and confirmed, and nobody has said whether they came. */
  readonly unmarked: number;
  readonly came: number;
  readonly certificates: number;
  /** Came, and has no certificate yet. */
  readonly toCertify: number;
}

export function sessionCounts(
  session: Pick<CourseSession, 'id' | 'capacity'>,
  requests: readonly CourseRequest[],
  persons: readonly CoursePerson[],
): SessionCounts {
  const all = onSession(requests, session.id);
  const people = all.reduce((n, r) => n + r.people, 0);
  const yes = all.filter((r) => r.status === 'confirmed');
  const ids = new Set(yes.map((r) => r.id));
  const named = persons.filter((p) => ids.has(p.requestId));
  const owed = yes.filter((r) => !r.paidAt && (r.totalMillimes ?? 0) > 0);
  const came = named.filter((p) => p.came);
  return {
    people,
    placesLeft: session.capacity - people,
    toAnswer: all.length - yes.length,
    unpaid: owed.length,
    unpaidMillimes: owed.reduce((n, r) => n + (r.totalMillimes ?? 0), 0),
    paidMillimes: all.reduce(
      (n, r) => n + (r.paidAt ? (r.totalMillimes ?? 0) : 0),
      0,
    ),
    unnamed: Math.max(0, yes.reduce((n, r) => n + r.people, 0) - named.length),
    unmarked: named.filter((p) => p.came === null).length,
    came: came.length,
    certificates: named.filter((p) => p.certificateNo).length,
    toCertify: came.filter((p) => !p.certificateNo).length,
  };
}

export type SessionTodo =
  | {
      readonly kind:
        'answer' | 'over' | 'names' | 'attendance' | 'certificates';
      readonly count: number;
    }
  | { readonly kind: 'instructor' };

/** What a date still needs, the most pressing first. */
export function sessionTodos(
  session: CourseSession,
  course: Pick<Course, 'certificate'>,
  requests: readonly CourseRequest[],
  persons: readonly CoursePerson[],
  today: string,
): readonly SessionTodo[] {
  if (session.cancelled) return [];
  const c = sessionCounts(session, requests, persons);
  const phase = sessionPhase(session, today);
  const out: SessionTodo[] = [];
  if (c.toAnswer && phase !== 'past') {
    out.push({ kind: 'answer', count: c.toAnswer });
  }
  if (c.placesLeft < 0 && phase === 'coming') {
    out.push({ kind: 'over', count: -c.placesLeft });
  }
  if (phase !== 'past' && !session.instructor.trim()) {
    out.push({ kind: 'instructor' });
  }
  // The names a week before: earlier a group rarely knows them.
  if (
    course.certificate &&
    c.unnamed &&
    daysBetween(today, session.startsOn) <= 7
  ) {
    out.push({ kind: 'names', count: c.unnamed });
  }
  if (today >= sessionEndsOn(session)) {
    if (c.unmarked) out.push({ kind: 'attendance', count: c.unmarked });
    if (course.certificate && c.toCertify) {
      out.push({ kind: 'certificates', count: c.toCertify });
    }
  }
  return out;
}

/** Certificates are given from the last day on, for a date that was held. */
export function mayCertify(
  session: CourseSession,
  course: Pick<Course, 'certificate'>,
  today: string,
): boolean {
  return (
    course.certificate && !session.cancelled && today >= sessionEndsOn(session)
  );
}

/** The dates a request can be put on: its course's, to come, the first first. */
export function datesFor(
  request: Pick<CourseRequest, 'courseId' | 'sessionId'>,
  sessions: readonly CourseSession[],
  today: string,
): CourseSession[] {
  return sessions
    .filter(
      (s) =>
        s.courseId === request.courseId &&
        s.id !== request.sessionId &&
        !s.cancelled &&
        s.startsOn >= today,
    )
    .sort(bySessionTime);
}

export function bySessionTime(a: CourseSession, b: CourseSession): number {
  return (
    a.startsOn.localeCompare(b.startsOn) || a.startsAt.localeCompare(b.startsAt)
  );
}

/**
 * A new date for this course: the length and hours of its last one, or a
 * morning; for a request, the day and the hours it asked for.
 */
export function newSession(
  course: Pick<Course, 'maxPeople'>,
  last: CourseSession | null,
  today: string,
  request: CourseRequest | null = null,
): CourseSessionFields {
  const wished = request?.wishDay ?? null;
  const later = request?.slot === 'afternoon' || request?.slot === 'evening';
  return {
    kind: request?.who === 'group' ? 'group' : 'open',
    startsOn: wished && wished >= today ? wished : addDays(today, 14),
    days: last?.days ?? 1,
    startsAt: later
      ? request?.slot === 'evening'
        ? '18:00'
        : '14:00'
      : (last?.startsAt ?? '09:00'),
    endsAt: later
      ? request?.slot === 'evening'
        ? '21:00'
        : '17:00'
      : (last?.endsAt ?? '12:00'),
    capacity: Math.max(course.maxPeople, request?.people ?? 0),
    place: last?.place ?? '',
    instructor: last?.instructor ?? '',
    note: '',
    published: request?.who !== 'group',
    cancelled: false,
  };
}

/**
 * Names pasted from a message or a sheet: one a line, or with commas
 * between. A number or a dash in front goes; the same name twice counts
 * once.
 */
export function readNames(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of text.split(/[\n,;،؛\t]+/)) {
    const name = part
      .replace(/^[\s\d.)\-•*]+/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_NAME);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export type CourseGuestProblem =
  | 'missing-name'
  | 'missing-organisation'
  | 'bad-people'
  | 'bad-phone'
  | 'bad-day';

export function courseGuestProblems(
  g: Omit<CourseGuest, 'phone'> & { readonly phone: string },
): CourseGuestProblem[] {
  const out: CourseGuestProblem[] = [];
  const name = g.name.trim();
  if (!name || name.length > MAX_NAME) out.push('missing-name');
  const org = g.organisation.trim();
  if (g.who === 'group' && (!org || org.length > MAX_ORGANISATION)) {
    out.push('missing-organisation');
  }
  if (
    !Number.isInteger(g.people) ||
    g.people < 1 ||
    g.people > MAX_COURSE_PLACES
  ) {
    out.push('bad-people');
  }
  if (g.phone.trim() && !normalizePhone(g.phone)) out.push('bad-phone');
  if (g.wishDay && !isDate(g.wishDay)) out.push('bad-day');
  return out;
}
