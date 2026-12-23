import { addDays, isDate } from '../dates';
import type { Lang, Localized } from '../models';
import { isClock } from './camping';
import {
  DAY_SLOTS,
  type DaySlot,
  MAX_DAYS_AHEAD,
  MAX_NAME,
  MAX_NOTE,
  normalizePhone,
} from './reservations';

/**
 * Courses at the park (ADR-0056): what visitors read about each, the dates
 * they can join, and what they send to ask for one. What is taught is the
 * owner's data, never a list in the code. The team's side is in `../courses`.
 */

// ---------------------------------------------------- what visitors read --

/**
 * Everything the website says about a course besides its name and price.
 * All of it is written by the owner: nothing here has words of its own, so
 * an empty course says nothing rather than something invented.
 */
export interface CourseBody {
  /** One or two sentences, on its card. */
  readonly summary: Localized;
  readonly about: Localized;
  /** One per line, each. */
  readonly learn: Localized;
  readonly audience: Localized;
  readonly bring: Localized;
  /** Who gives it, as visitors read it; '' says nothing. */
  readonly instructor: string;
  /** In all, over its days; null: not said. */
  readonly durationMinutes: number | null;
  readonly minAge: number | null;
  readonly pictureUrl: string | null;
}

export const COURSE_TEXTS = [
  'summary',
  'about',
  'learn',
  'audience',
  'bring',
] as const;
export type CourseText = (typeof COURSE_TEXTS)[number];

/** Characters each text may hold, in each language. */
export const MAX_COURSE_TEXT: Readonly<Record<CourseText, number>> = {
  summary: 300,
  about: 4000,
  learn: 1500,
  audience: 1500,
  bring: 1500,
};
export const MAX_COURSE_TITLE = 120;
export const MAX_COURSE_PLACES = 200;
export const MAX_COURSE_DAYS = 30;
/** 10 000 DT a person, 100 000 DT a group: past a slip of the finger. */
export const MAX_PERSON_PRICE = 10_000_000;
export const MAX_GROUP_PRICE = 100_000_000;
/** 200 hours. */
export const MAX_COURSE_MINUTES = 12_000;
/** People someone may ask for themselves; more is a group. */
export const MAX_COURSE_PARTY = 10;
export const MAX_ORGANISATION = 120;

const EMPTY: Localized = { fr: '', ar: '', en: '' };

export const EMPTY_COURSE_BODY: CourseBody = {
  summary: EMPTY,
  about: EMPTY,
  learn: EMPTY,
  audience: EMPTY,
  bring: EMPTY,
  instructor: '',
  durationMinutes: null,
  minAge: null,
  pictureUrl: null,
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.slice(0, max) : '';
const whole = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
    ? v
    : null;

/** A text in the three languages, whatever was stored. */
export function readLocalized(v: unknown, max: number): Localized {
  return isObj(v)
    ? { fr: str(v['fr'], max), ar: str(v['ar'], max), en: str(v['en'], max) }
    : EMPTY;
}

export function readCourseBody(raw: unknown): CourseBody {
  if (!isObj(raw)) return EMPTY_COURSE_BODY;
  const t = (k: CourseText) => readLocalized(raw[k], MAX_COURSE_TEXT[k]);
  const picture = raw['pictureUrl'];
  return {
    summary: t('summary'),
    about: t('about'),
    learn: t('learn'),
    audience: t('audience'),
    bring: t('bring'),
    instructor: str(raw['instructor'], 120),
    durationMinutes: whole(raw['durationMinutes'], 1, MAX_COURSE_MINUTES),
    minAge: whole(raw['minAge'], 1, 99),
    pictureUrl:
      typeof picture === 'string' && picture.startsWith('https://')
        ? picture.slice(0, 500)
        : null,
  };
}

/** A date anyone can join. */
export interface PublicCourseSession {
  readonly id: string;
  readonly startsOn: string;
  /** Days in a row, each from `startsAt` to `endsAt`. */
  readonly days: number;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly place: string;
  readonly placesLeft: number;
}

export interface PublicCourse {
  readonly id: string;
  /** What its address says: `?c=<slug>`. */
  readonly slug: string;
  readonly title: Localized;
  readonly body: CourseBody;
  /** For each person; null: said on asking. */
  readonly personMillimes: number | null;
  /** For a group of its own, up to `maxPeople`; null: each person's price. */
  readonly groupMillimes: number | null;
  readonly maxPeople: number;
  /** Whoever came gets a certificate of attendance from the park. */
  readonly certificate: boolean;
  readonly sessions: readonly PublicCourseSession[];
}

/** `public_site()`'s `courses`, checked; anything that doesn't read is out. */
export function readPublicCourses(raw: unknown): readonly PublicCourse[] {
  const rows = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : []);
  return rows(raw)
    .filter(
      (c) =>
        typeof c['id'] === 'string' &&
        typeof c['slug'] === 'string' &&
        Object.values(readLocalized(c['title'], 1)).some((x) => x.trim()),
    )
    .map((c) => ({
      id: c['id'] as string,
      slug: c['slug'] as string,
      title: readLocalized(c['title'], MAX_COURSE_TITLE),
      body: readCourseBody(c['body']),
      personMillimes: whole(c['personMillimes'], 0, MAX_PERSON_PRICE),
      groupMillimes: whole(c['groupMillimes'], 0, MAX_GROUP_PRICE),
      maxPeople: whole(c['maxPeople'], 1, MAX_COURSE_PLACES) ?? 1,
      certificate: c['certificate'] === true,
      sessions: rows(c['sessions'])
        .filter(
          (s) =>
            typeof s['id'] === 'string' &&
            typeof s['startsOn'] === 'string' &&
            isDate(s['startsOn']) &&
            isClock(s['startsAt']) &&
            isClock(s['endsAt']),
        )
        .map((s) => ({
          id: s['id'] as string,
          startsOn: s['startsOn'] as string,
          days: whole(s['days'], 1, MAX_COURSE_DAYS) ?? 1,
          startsAt: s['startsAt'] as string,
          endsAt: s['endsAt'] as string,
          place: str(s['place'], 120),
          placesLeft: whole(s['placesLeft'], 0, 1000) ?? 0,
        })),
    }));
}

/** The last day of it: two days from the 5th end on the 6th. */
export function courseEnds(startsOn: string, days: number): string {
  return addDays(startsOn, days - 1);
}

/** A text's lines, without the empty ones or a dash typed in front. */
export function linesOf(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
}

// ---------------------------------------------------- asking for a course --

/** For themselves and a few others, or a company, a school, a club. */
export type CourseAsker = 'person' | 'group';
export const COURSE_ASKERS: readonly CourseAsker[] = ['person', 'group'];

export interface CourseRequestDraft {
  readonly courseId: string;
  /** Null: no date suits, or there is none; agree one with the team. */
  readonly sessionId: string | null;
  readonly who: CourseAsker;
  readonly organisation: string;
  readonly people: number;
  /** The day they would like; '': any. Only without a session. */
  readonly day: string;
  readonly slot: DaySlot;
  readonly name: string;
  readonly phone: string;
  readonly note: string;
  /** Agreed to be contacted and to the data being kept (INPDP). */
  readonly consent: boolean;
}

export type CourseRequestProblem =
  | 'no-course'
  | 'no-session'
  | 'missing-organisation'
  | 'bad-people'
  | 'too-many'
  | 'bad-day'
  | 'missing-name'
  | 'bad-phone'
  | 'too-long'
  | 'no-consent';

/** The most one request may be for. */
export function maxAsked(
  who: CourseAsker,
  session: Pick<PublicCourseSession, 'placesLeft'> | null,
): number {
  const most = who === 'group' ? MAX_COURSE_PLACES : MAX_COURSE_PARTY;
  return session ? Math.min(most, session.placesLeft) : most;
}

export function courseRequestProblems(
  d: CourseRequestDraft,
  course: PublicCourse | null,
  today: string,
): CourseRequestProblem[] {
  const out: CourseRequestProblem[] = [];
  if (!course) out.push('no-course');
  const session = course?.sessions.find((s) => s.id === d.sessionId) ?? null;
  if (d.sessionId && (!session || session.placesLeft < 1)) {
    out.push('no-session');
  }
  if (d.who === 'group' && !d.organisation.trim()) {
    out.push('missing-organisation');
  }
  if (!Number.isInteger(d.people) || d.people < 1) out.push('bad-people');
  else if (d.people > maxAsked(d.who, session)) out.push('too-many');
  if (
    !d.sessionId &&
    d.day &&
    (!isDate(d.day) || d.day < today || d.day > addDays(today, MAX_DAYS_AHEAD))
  ) {
    out.push('bad-day');
  }
  if (!d.name.trim()) out.push('missing-name');
  if (!normalizePhone(d.phone)) out.push('bad-phone');
  if (
    d.name.trim().length > MAX_NAME ||
    d.note.trim().length > MAX_NOTE ||
    d.organisation.trim().length > MAX_ORGANISATION
  ) {
    out.push('too-long');
  }
  if (!d.consent) out.push('no-consent');
  return out;
}

/** What `request_course` is sent. */
export interface CourseRequestInput {
  readonly course: string;
  readonly session: string | null;
  readonly who: CourseAsker;
  readonly organisation: string;
  readonly people: number;
  readonly day: string | null;
  readonly slot: DaySlot;
  readonly name: string;
  readonly phone: string;
  readonly note: string;
  readonly lang: Lang;
}

export function courseRequestInput(
  d: CourseRequestDraft,
  lang: Lang,
): CourseRequestInput {
  const free = d.sessionId === null;
  return {
    course: d.courseId,
    session: d.sessionId,
    who: d.who,
    organisation: d.who === 'group' ? d.organisation.trim() : '',
    people: d.people,
    day: free && d.day ? d.day : null,
    slot: free && DAY_SLOTS.includes(d.slot) ? d.slot : 'any',
    name: d.name.trim(),
    phone: normalizePhone(d.phone) ?? d.phone.trim(),
    note: d.note.trim(),
    lang,
  };
}

/**
 * What it costs, or null when the price is said on asking. A group pays
 * the group's price when there is one and it fits in one date, else each
 * person's (as `private.course_total` in the database).
 */
export function courseTotal(
  price: Pick<PublicCourse, 'personMillimes' | 'groupMillimes' | 'maxPeople'>,
  who: CourseAsker,
  people: number,
): number | null {
  if (
    who === 'group' &&
    price.groupMillimes !== null &&
    people <= price.maxPeople
  ) {
    return price.groupMillimes;
  }
  return price.personMillimes === null ? null : people * price.personMillimes;
}

/** Asked for: its reference is followed on the check page. */
export interface CourseAsked {
  readonly ref: string;
  readonly people: number;
  readonly totalMillimes: number | null;
}
