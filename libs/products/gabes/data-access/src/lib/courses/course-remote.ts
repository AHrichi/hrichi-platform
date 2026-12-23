import type {
  Course,
  CourseFields,
  CourseGuest,
  CoursePerson,
  CourseRequest,
  CourseRequestStatus,
  CourseSession,
  CourseSessionFields,
} from '@ah/products/gabes/domain';
import {
  type CourseAsker,
  type DaySlot,
  type Lang,
  MAX_COURSE_TITLE,
  readCourseBody,
  readLocalized,
  readPublicSite,
  type SiteContent,
} from '@ah/products/gabes/domain/site';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RemoteError } from '../remote-error';
import { callPostgrest } from '../supabase/postgrest';

/** What the team changes on a request; what is left out stays. */
export type CourseRequestChange = Partial<
  CourseGuest & {
    readonly status: CourseRequestStatus;
    readonly totalMillimes: number | null;
    readonly paidAt: string | null;
    readonly staffNote: string;
  }
>;

export type CoursePersonChange = Partial<
  Pick<CoursePerson, 'fullName' | 'came'>
>;

/**
 * Courses, from the team's side (ADR-0056): what is taught, the dates, who
 * asks and who came. All of it needs `courses.manage`; the database checks.
 */
export interface CourseRemote {
  /** Every course, in the order visitors see them. */
  courses(): Promise<readonly Course[]>;
  addCourse(slug: string, fields: CourseFields): Promise<string>;
  saveCourse(id: string, fields: CourseFields): Promise<void>;
  /** The whole list, first to last. */
  order(ids: readonly string[]): Promise<void>;
  /** Every date, the first one first. */
  sessions(): Promise<readonly CourseSession[]>;
  addSession(courseId: string, fields: CourseSessionFields): Promise<string>;
  saveSession(id: string, fields: CourseSessionFields): Promise<void>;
  /** The latest first. */
  requests(): Promise<readonly CourseRequest[]>;
  /** How many wait for a date: `waitingForDate`, without reading them all. */
  waiting(): Promise<number>;
  /** Someone who called: confirmed at once when they take a date. */
  addRequest(courseId: string, guest: CourseGuest): Promise<string>;
  changeRequest(id: string, change: CourseRequestChange): Promise<void>;
  /** A date made for a request, which is confirmed on it. */
  planRequest(id: string, session: CourseSessionFields): Promise<string>;
  /** Who is on these dates, by name. */
  persons(sessionIds: readonly string[]): Promise<readonly CoursePerson[]>;
  addPersons(requestId: string, names: readonly string[]): Promise<void>;
  /** The same change for all of them: "everyone came". */
  changePersons(
    ids: readonly string[],
    change: CoursePersonChange,
  ): Promise<void>;
  removePerson(id: string): Promise<void>;
  /** A certificate for everyone who came and has none; how many. */
  giveCertificates(sessionId: string): Promise<number>;
  /** The park's name and logo as published, for the certificates. */
  brand(): Promise<ParkBrand>;
}

export type ParkBrand = Pick<SiteContent, 'brandName' | 'logoUrl'>;

const clock = (t: string) => t.slice(0, 5);

interface CourseRow {
  id: string;
  slug: string;
  title: unknown;
  body: unknown;
  person_millimes: number | null;
  group_millimes: number | null;
  max_people: number;
  certificate: boolean;
  team_note: string;
  published: boolean;
  archived: boolean;
  position: number;
}

const COURSE_COLUMNS =
  'id, slug, title, body, person_millimes, group_millimes, max_people, certificate, team_note, published, archived, position';

const courseFrom = (r: CourseRow): Course => ({
  id: r.id,
  slug: r.slug,
  title: readLocalized(r.title, MAX_COURSE_TITLE),
  body: readCourseBody(r.body),
  personMillimes: r.person_millimes,
  groupMillimes: r.group_millimes,
  maxPeople: r.max_people,
  certificate: r.certificate,
  teamNote: r.team_note,
  published: r.published,
  archived: r.archived,
  position: r.position,
});

const courseRow = (c: CourseFields) => ({
  title: {
    fr: c.title.fr.trim(),
    ar: c.title.ar.trim(),
    en: c.title.en.trim(),
  },
  body: c.body,
  person_millimes: c.personMillimes,
  group_millimes: c.groupMillimes,
  max_people: c.maxPeople,
  certificate: c.certificate,
  team_note: c.teamNote.trim(),
  // Put away is off the website too.
  published: c.published && !c.archived,
  archived: c.archived,
});

interface SessionRow {
  id: string;
  course_id: string;
  kind: CourseSession['kind'];
  starts_on: string;
  days: number;
  starts_at: string;
  ends_at: string;
  capacity: number;
  place: string;
  instructor: string;
  note: string;
  published: boolean;
  cancelled: boolean;
}

const SESSION_COLUMNS =
  'id, course_id, kind, starts_on, days, starts_at, ends_at, capacity, place, instructor, note, published, cancelled';

const sessionFrom = (r: SessionRow): CourseSession => ({
  id: r.id,
  courseId: r.course_id,
  kind: r.kind,
  startsOn: r.starts_on,
  days: r.days,
  startsAt: clock(r.starts_at),
  endsAt: clock(r.ends_at),
  capacity: r.capacity,
  place: r.place,
  instructor: r.instructor,
  note: r.note,
  published: r.published,
  cancelled: r.cancelled,
});

const sessionRow = (s: CourseSessionFields) => ({
  kind: s.kind,
  starts_on: s.startsOn,
  days: s.days,
  starts_at: s.startsAt,
  ends_at: s.endsAt,
  capacity: s.capacity,
  place: s.place.trim(),
  instructor: s.instructor.trim(),
  note: s.note.trim(),
  published: s.kind === 'open' && s.published,
  cancelled: s.cancelled,
});

interface RequestRow {
  id: string;
  ref: string;
  course_id: string;
  session_id: string | null;
  who: CourseAsker;
  organisation: string;
  name: string;
  phone: string | null;
  people: number;
  wish_day: string | null;
  slot: DaySlot;
  note: string;
  lang: Lang;
  source: CourseRequest['source'];
  status: CourseRequestStatus;
  total_millimes: number | null;
  paid_at: string | null;
  staff_note: string;
  created_at: string;
}

const REQUEST_COLUMNS =
  'id, ref, course_id, session_id, who, organisation, name, phone, people, wish_day, slot, note, lang, source, status, total_millimes, paid_at, staff_note, created_at';

const requestFrom = (r: RequestRow): CourseRequest => ({
  id: r.id,
  ref: r.ref,
  courseId: r.course_id,
  sessionId: r.session_id,
  who: r.who,
  organisation: r.organisation,
  name: r.name,
  phone: r.phone,
  people: r.people,
  wishDay: r.wish_day,
  slot: r.slot,
  note: r.note,
  lang: r.lang,
  source: r.source,
  status: r.status,
  totalMillimes: r.total_millimes,
  paidAt: r.paid_at,
  staffNote: r.staff_note,
  createdAt: r.created_at,
});

const CHANGE_COLUMN: Readonly<Record<keyof CourseRequestChange, string>> = {
  sessionId: 'session_id',
  who: 'who',
  organisation: 'organisation',
  name: 'name',
  phone: 'phone',
  people: 'people',
  wishDay: 'wish_day',
  slot: 'slot',
  note: 'note',
  lang: 'lang',
  status: 'status',
  totalMillimes: 'total_millimes',
  paidAt: 'paid_at',
  staffNote: 'staff_note',
};

/** The API gives a thousand rows at a time, and no more. */
const PAGE = 1000;

export class SupabaseCourses implements CourseRemote {
  constructor(private readonly client: () => Promise<SupabaseClient>) {}

  async courses(): Promise<readonly Course[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('course')
        .select(COURSE_COLUMNS)
        .order('position')
        .order('created_at')
        .limit(300),
    )) as CourseRow[];
    return rows.map(courseFrom);
  }

  async addCourse(slug: string, fields: CourseFields): Promise<string> {
    const db = await this.client();
    return this.made(
      db
        .from('course')
        .insert({ slug, ...courseRow(fields) })
        .select('id'),
    );
  }

  async saveCourse(id: string, fields: CourseFields): Promise<void> {
    const db = await this.client();
    await this.changed(
      db.from('course').update(courseRow(fields)).eq('id', id).select('id'),
    );
  }

  async order(ids: readonly string[]): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('order_courses', { courses: ids }));
  }

  async sessions(): Promise<readonly CourseSession[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('course_session')
        .select(SESSION_COLUMNS)
        .order('starts_on', { ascending: false })
        .limit(PAGE),
    )) as SessionRow[];
    return rows.map(sessionFrom).reverse();
  }

  async addSession(
    courseId: string,
    fields: CourseSessionFields,
  ): Promise<string> {
    const db = await this.client();
    return this.made(
      db
        .from('course_session')
        .insert({ course_id: courseId, ...sessionRow(fields) })
        .select('id'),
    );
  }

  async saveSession(id: string, fields: CourseSessionFields): Promise<void> {
    const db = await this.client();
    await this.changed(
      db
        .from('course_session')
        .update(sessionRow(fields))
        .eq('id', id)
        .select('id'),
    );
  }

  async requests(): Promise<readonly CourseRequest[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('course_request')
        .select(REQUEST_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(PAGE),
    )) as RequestRow[];
    return rows.map(requestFrom);
  }

  async waiting(): Promise<number> {
    const db = await this.client();
    const [undated, calledOff] = await Promise.all([
      callPostgrest(
        db
          .from('course_request')
          .select('id')
          .eq('status', 'new')
          .is('session_id', null)
          .limit(100),
      ),
      callPostgrest(
        db
          .from('course_request')
          .select('id, course_session!inner(cancelled)')
          .neq('status', 'declined')
          .eq('course_session.cancelled', true)
          .limit(100),
      ),
    ]);
    return (undated ?? []).length + (calledOff ?? []).length;
  }

  async addRequest(courseId: string, guest: CourseGuest): Promise<string> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('add_course_request', {
        course: courseId,
        guest: {
          session: guest.sessionId,
          who: guest.who,
          organisation: guest.organisation,
          name: guest.name,
          phone: guest.phone,
          people: guest.people,
          day: guest.wishDay,
          slot: guest.slot,
          note: guest.note,
          lang: guest.lang,
        },
      }),
    )) as string;
  }

  async changeRequest(id: string, change: CourseRequestChange): Promise<void> {
    const db = await this.client();
    const row = Object.fromEntries(
      Object.entries(change).map(([k, v]) => [
        CHANGE_COLUMN[k as keyof CourseRequestChange],
        v,
      ]),
    );
    await this.changed(
      db.from('course_request').update(row).eq('id', id).select('id'),
    );
  }

  async planRequest(id: string, session: CourseSessionFields): Promise<string> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('plan_course_request', { request: id, session }),
    )) as string;
  }

  async persons(
    sessionIds: readonly string[],
  ): Promise<readonly CoursePerson[]> {
    if (!sessionIds.length) return [];
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('course_person')
        .select(
          'id, request_id, full_name, came, certificate_no, certificate_at, course_request!inner(session_id)',
        )
        .in('course_request.session_id', sessionIds)
        .order('created_at')
        .order('full_name')
        .limit(PAGE),
    )) as unknown as {
      id: string;
      request_id: string;
      full_name: string;
      came: boolean | null;
      certificate_no: string | null;
      certificate_at: string | null;
    }[];
    return rows.map((r) => ({
      id: r.id,
      requestId: r.request_id,
      fullName: r.full_name,
      came: r.came,
      certificateNo: r.certificate_no,
      certificateAt: r.certificate_at,
    }));
  }

  async addPersons(requestId: string, names: readonly string[]): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db
        .from('course_person')
        .insert(names.map((n) => ({ request_id: requestId, full_name: n }))),
    );
  }

  async changePersons(
    ids: readonly string[],
    change: CoursePersonChange,
  ): Promise<void> {
    if (!ids.length) return;
    const db = await this.client();
    await this.changed(
      db
        .from('course_person')
        .update({
          ...(change.fullName === undefined
            ? {}
            : { full_name: change.fullName }),
          ...(change.came === undefined ? {} : { came: change.came }),
        })
        .in('id', [...ids])
        .select('id'),
    );
  }

  async removePerson(id: string): Promise<void> {
    const db = await this.client();
    await this.changed(
      db.from('course_person').delete().eq('id', id).select('id'),
    );
  }

  async giveCertificates(sessionId: string): Promise<number> {
    const db = await this.client();
    return (await callPostgrest(
      db.rpc('give_course_certificates', { session: sessionId }),
    )) as number;
  }

  /** What every visitor can read: no need to manage the website. */
  async brand(): Promise<ParkBrand> {
    const db = await this.client();
    const site = await callPostgrest(db.rpc('public_site'));
    return readPublicSite(site).content;
  }

  private async made(
    query: Parameters<typeof callPostgrest>[0],
  ): Promise<string> {
    const [row] = (await callPostgrest(query)) as { id: string }[];
    return (row as { id: string }).id;
  }

  /** RLS answers a refused change with no row, not an error. */
  private async changed(
    query: Parameters<typeof callPostgrest>[0],
  ): Promise<void> {
    const rows = (await callPostgrest(query)) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }
}
