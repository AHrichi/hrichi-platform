import {
  addDays,
  type CalendarItem,
  type Camp,
  campCounts,
  campEndsOn,
  type CampBooking,
  type Course,
  courseName,
  type CourseRequest,
  type CourseSession,
  parkClock,
  parkDay,
  parkTimeToIso,
  type ParkCalendar,
  type ParkEventInput,
  type PlannedEvent,
  readParkCalendar,
  type Screening,
  sessionEndsOn,
  slotOf,
  type TeamBookingInput,
} from '@ah/products/gabes/domain';
import {
  type DaySlot,
  type RequestStatus,
  type ReservationRequest,
  signedPeople,
} from '@ah/products/gabes/domain/site';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CampRemote } from '../camps/camp-remote';
import type { CourseRemote } from '../courses/course-remote';
import type { ParkRemote } from '../park-remote';
import { RemoteError } from '../remote-error';
import type { SiteAdminRemote } from '../site/site-admin-remote';
import { callPostgrest } from '../supabase/postgrest';

/** What the team changes on a visit from the calendar. */
export interface VisitChange {
  readonly day?: string;
  readonly slot?: DaySlot;
  /** `HH:MM`, or null for no agreed hour. */
  readonly at?: string | null;
  readonly status?: RequestStatus;
  readonly staffNote?: string;
}

/**
 * The calendar (ADR-0051): everything in a period in one call, the team's
 * own events, bookings written down by the team, and moves. The database
 * gives each person what their role opens, and decides every change.
 */
export interface CalendarRemote {
  /** From one day to another, both included; five months at most. */
  load(from: string, to: string): Promise<ParkCalendar>;
  addEvents(events: readonly ParkEventInput[]): Promise<void>;
  saveEvent(id: string, event: ParkEventInput): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  addBooking(booking: TeamBookingInput): Promise<void>;
  changeVisit(id: string, change: VisitChange): Promise<void>;
  /** A film, a camp, a course or an event: its length stays, its hour too if null. */
  move(item: CalendarItem, day: string, at: string | null): Promise<void>;
}

const eventRow = (e: ParkEventInput) => ({
  title: e.title,
  kind: e.kind,
  starts_on: e.from,
  ends_on: e.to,
  starts_at: e.at,
  ends_at: e.until,
  place: e.place,
  note: e.note,
});

export class SupabaseCalendar implements CalendarRemote {
  constructor(private readonly client: () => Promise<SupabaseClient>) {}

  async load(from: string, to: string): Promise<ParkCalendar> {
    const db = await this.client();
    const calendar = readParkCalendar(
      await callPostgrest(
        db.rpc('park_calendar', { from_day: from, to_day: to }),
      ),
    );
    if (!calendar) throw new RemoteError('server', 'bad-calendar');
    return calendar;
  }

  async addEvents(events: readonly ParkEventInput[]): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.from('park_event').insert(events.map(eventRow)));
  }

  async saveEvent(id: string, event: ParkEventInput): Promise<void> {
    const db = await this.client();
    await this.changed(
      db.from('park_event').update(eventRow(event)).eq('id', id).select('id'),
    );
  }

  async deleteEvent(id: string): Promise<void> {
    const db = await this.client();
    await this.changed(
      db.from('park_event').delete().eq('id', id).select('id'),
    );
  }

  async addBooking(booking: TeamBookingInput): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('add_team_booking', { booking }));
  }

  async changeVisit(id: string, change: VisitChange): Promise<void> {
    const db = await this.client();
    const row = {
      ...(change.day === undefined ? {} : { day: change.day }),
      ...(change.slot === undefined ? {} : { slot: change.slot }),
      ...(change.at === undefined ? {} : { agreed_time: change.at }),
      ...(change.status === undefined ? {} : { status: change.status }),
      ...(change.staffNote === undefined
        ? {}
        : { staff_note: change.staffNote }),
    };
    await this.changed(
      db.from('reservation_request').update(row).eq('id', id).select('id'),
    );
  }

  async move(
    item: CalendarItem,
    day: string,
    at: string | null,
  ): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.rpc('move_planned', {
        item_type: item.type,
        item: item.id,
        to_day: day,
        to_time: at,
      }),
    );
  }

  /** RLS answers a refused change with no row, not an error. */
  private async changed(
    query: Parameters<typeof callPostgrest>[0],
  ): Promise<void> {
    const rows = (await callPostgrest(query)) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }
}

/** The demo's other pages, which its calendar reads and changes. */
export interface DemoCalendarSources {
  readonly park: Pick<ParkRemote, 'screenings' | 'saveScreening'>;
  readonly site: Pick<
    SiteAdminRemote,
    | 'requests'
    | 'screenings'
    | 'setRequestStatus'
    | 'edition'
    | 'openDaySignups'
  >;
  readonly camps: Pick<CampRemote, 'camps' | 'bookings' | 'saveCamp'>;
  readonly courses: Pick<
    CourseRemote,
    'courses' | 'sessions' | 'requests' | 'saveSession'
  >;
}

/**
 * The demo park's calendar: its own films, camps, courses and requests, read from
 * their pages' stores, and made-up events. DEMO PLACEHOLDERS.
 */
export class DemoCalendar implements CalendarRemote {
  private events: PlannedEvent[];
  private booked: ReservationRequest[] = [];
  private changes = new Map<string, VisitChange>();
  private made = 0;

  constructor(
    private readonly from: DemoCalendarSources,
    now = new Date(),
  ) {
    const today = parkDay(now);
    const event = (
      id: string,
      days: number,
      over: Partial<PlannedEvent>,
    ): PlannedEvent => ({
      type: 'event',
      id,
      title: '',
      from: addDays(today, days),
      to: addDays(today, days),
      at: null,
      until: null,
      people: 0,
      cancelled: false,
      kind: 'other',
      place: '',
      note: '',
      ...over,
    });
    this.events = [
      event('demo-event-1', 2, {
        title: 'Démo · Formation premiers secours',
        kind: 'team',
        at: '09:00',
        until: '12:00',
      }),
      event('demo-event-2', 8, {
        title: 'Démo · Contrôle des câbles',
        kind: 'works',
        to: addDays(today, 10),
      }),
      event('demo-event-3', 15, {
        title: 'Démo · Concert sous les palmiers',
        kind: 'public',
        at: '19:00',
        until: '22:30',
        place: 'Grande scène',
      }),
    ];
  }

  async load(from: string, to: string): Promise<ParkCalendar> {
    const [
      log,
      nights,
      requests,
      camps,
      bookings,
      courses,
      sessions,
      askers,
      site,
      signups,
    ] = await Promise.all([
      this.from.park.screenings(),
      this.from.site.screenings(),
      this.from.site.requests(),
      this.from.camps.camps(),
      this.from.camps.bookings(),
      this.from.courses.courses(),
      this.from.courses.sessions(),
      this.from.courses.requests(),
      this.from.site.edition(),
      this.from.site.openDaySignups(),
    ]);
    const { openDay } = site.draft;
    const items: CalendarItem[] = [
      ...log.screenings.map((s) => this.film(s, nights)),
      ...camps.map((c) => this.camp(c, bookings)),
      ...sessions.map((s) => this.course(s, courses, askers)),
      ...[...requests, ...this.booked]
        .filter((r) => !r.campId)
        .map((r) => this.visit(r)),
      ...this.events,
      ...(openDay.enabled && openDay.day
        ? [
            {
              type: 'openday' as const,
              id: 'openday',
              title: openDay.title.fr || openDay.title.ar || openDay.title.en,
              from: openDay.day,
              to: openDay.day,
              at: openDay.from,
              until: openDay.to,
              people: signedPeople(
                signups.filter((s) => s.day === openDay.day),
              ),
              cancelled: false,
              capacity: openDay.limit,
            },
          ]
        : []),
    ];
    return {
      from,
      to,
      items: items.filter((i) => i.from <= to && i.to >= from),
      week: [],
      exceptions: [],
    };
  }

  async addEvents(events: readonly ParkEventInput[]): Promise<void> {
    this.events = [
      ...this.events,
      ...events.map((e) => ({
        ...e,
        type: 'event' as const,
        id: `demo-event-new-${++this.made}`,
        people: 0,
        cancelled: false,
      })),
    ];
  }

  async saveEvent(id: string, event: ParkEventInput): Promise<void> {
    this.events = this.events.map((e) =>
      e.id === id ? { ...e, ...event } : e,
    );
  }

  async deleteEvent(id: string): Promise<void> {
    this.events = this.events.filter((e) => e.id !== id);
  }

  async addBooking(b: TeamBookingInput): Promise<void> {
    this.booked.push({
      id: `demo-visit-${++this.made}`,
      ref: `DEMV${String(this.made).padStart(4, '2')}`,
      kind: b.kind,
      activities: b.activities,
      day: b.day,
      slot: b.slot,
      agreedTime: b.at,
      people: b.people,
      name: b.name,
      phone: b.phone,
      note: b.note,
      lang: b.lang,
      source: 'team',
      status: 'confirmed',
      staffNote: '',
      createdAt: new Date().toISOString(),
      campId: null,
    });
  }

  async changeVisit(id: string, change: VisitChange): Promise<void> {
    this.changes.set(id, { ...this.changes.get(id), ...change });
    const asked = (await this.from.site.requests()).find((r) => r.id === id);
    if (asked && change.status) {
      await this.from.site.setRequestStatus(
        id,
        change.status,
        change.staffNote ?? asked.staffNote,
      );
    }
  }

  async move(
    item: CalendarItem,
    day: string,
    at: string | null,
  ): Promise<void> {
    if (day < parkDay(new Date())) {
      throw new RemoteError('rejected', 'past-day');
    }
    if (item.type === 'event') {
      const length = Date.parse(item.to) - Date.parse(item.from);
      this.events = this.events.map((e) =>
        e.id === item.id
          ? {
              ...e,
              from: day,
              to: addDays(day, Math.round(length / 86_400_000)),
              at: e.at === null ? null : (at ?? e.at),
            }
          : e,
      );
    } else if (item.type === 'camp') {
      const camp = (await this.from.camps.camps()).find(
        (c) => c.id === item.id,
      );
      if (camp) {
        await this.from.camps.saveCamp(camp.id, {
          ...camp,
          startsOn: day,
          arrive: at ?? camp.arrive,
        });
      }
    } else if (item.type === 'course') {
      const session = (await this.from.courses.sessions()).find(
        (s) => s.id === item.id,
      );
      if (session) {
        await this.from.courses.saveSession(session.id, {
          ...session,
          startsOn: day,
          ...(at === null ? {} : this.hours(session, at)),
        });
      }
    } else if (item.type === 'film') {
      const { screenings } = await this.from.park.screenings();
      const film = screenings.find((s) => s.id === item.id);
      if (film) {
        await this.from.park.saveScreening({
          id: film.id,
          title: film.title,
          startsAt: parkTimeToIso(`${day}T${at ?? item.at ?? '20:30'}`),
          capacity: film.capacity,
          licenceRef: film.licenceRef,
          licenceNote: film.licenceNote,
        });
      }
    }
  }

  private film(
    s: Screening,
    nights: Awaited<ReturnType<SiteAdminRemote['screenings']>>,
  ): CalendarItem {
    const at = new Date(s.startsAt);
    const night = nights.find((n) => n.id === s.id);
    return {
      type: 'film',
      id: s.id,
      title: s.title,
      from: parkDay(at),
      to: parkDay(at),
      at: parkClock(at),
      until: null,
      people: night?.booked ?? 0,
      cancelled: s.cancelled,
      capacity: s.capacity,
      licensed: s.licenceRef !== null,
      published: night?.published ?? false,
    };
  }

  private camp(c: Camp, bookings: readonly CampBooking[]): CalendarItem {
    const counts = campCounts(bookings.filter((b) => b.campId === c.id));
    return {
      type: 'camp',
      id: c.id,
      title: c.title,
      from: c.startsOn,
      to: campEndsOn(c),
      at: c.arrive,
      until: c.leave,
      people: counts.people,
      cancelled: c.cancelled,
      capacity: c.capacity,
      nights: c.nights,
      group: c.kind === 'group',
      published: c.published,
      toAnswer: counts.toAnswer,
    };
  }

  private course(
    s: CourseSession,
    courses: readonly Course[],
    requests: readonly CourseRequest[],
  ): CalendarItem {
    const course = courses.find((c) => c.id === s.courseId);
    const on = requests.filter(
      (r) => r.sessionId === s.id && r.status !== 'declined',
    );
    return {
      type: 'course',
      id: s.id,
      title: course ? courseName(course.title, 'fr') : '',
      from: s.startsOn,
      to: sessionEndsOn(s),
      at: s.startsAt,
      until: s.endsAt,
      people: on.reduce((n, r) => n + r.people, 0),
      cancelled: s.cancelled,
      capacity: s.capacity,
      group: s.kind === 'group',
      published: s.published,
      place: s.place,
      instructor: s.instructor,
      toAnswer: on.filter((r) => r.status === 'new').length,
    };
  }

  /** Another hour to begin, and the end as long after it. */
  private hours(s: CourseSession, at: string) {
    const minutes = (t: string) =>
      Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const end = Math.min(
      minutes(at) + minutes(s.endsAt) - minutes(s.startsAt),
      23 * 60 + 59,
    );
    const two = (n: number) => String(n).padStart(2, '0');
    return {
      startsAt: at,
      endsAt: `${two(Math.floor(end / 60))}:${two(end % 60)}`,
    };
  }

  private visit(r: ReservationRequest): CalendarItem {
    const c = this.changes.get(r.id) ?? {};
    const status = c.status ?? r.status;
    const at = c.at === undefined ? r.agreedTime : c.at;
    return {
      type: 'visit',
      id: r.id,
      title: r.name,
      from: c.day ?? r.day,
      to: c.day ?? r.day,
      at,
      until: null,
      people: r.people,
      cancelled: status === 'declined',
      ref: r.ref,
      kind: r.kind,
      status,
      slot: at ? slotOf(at) : (c.slot ?? r.slot),
      activities: r.activities,
      phone: r.phone,
      note: r.note,
      staffNote: c.staffNote ?? r.staffNote,
      lang: r.lang,
      source: r.source,
      nights: r.nights ?? null,
      campId: r.campId,
    };
  }
}
