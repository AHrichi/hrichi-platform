import { computed, inject, Injectable, signal } from '@angular/core';
import {
  remoteErrorKind,
  type RemoteErrorKind,
} from '@ah/products/gabes/data-access';
import {
  addDays,
  type Course,
  type CoursePerson,
  type CourseRequest,
  type CourseSession,
  onSession,
  parkDay,
  sessionEndsOn,
  sessionTodos,
  waitingForDate,
} from '@ah/products/gabes/domain';
import { COURSE_REMOTE } from './course-remote.token';
import { CoursesWaiting } from './courses-waiting';

export interface CourseFailure {
  readonly kind: RemoteErrorKind;
  /** The database's own word for it: `more-names-than-people`. */
  readonly why: string;
}

/** Names are read for the dates that may still need something done. */
const DAYS_BACK = 60;
const DAYS_AHEAD = 8;
const MOST_DATES = 60;

/** What is taught, the dates, who asked and who came (ADR-0056). */
@Injectable({ providedIn: 'root' })
export class CourseStore {
  readonly remote = inject(COURSE_REMOTE);
  private readonly waitingCount = inject(CoursesWaiting);

  readonly courses = signal<readonly Course[]>([]);
  readonly sessions = signal<readonly CourseSession[]>([]);
  readonly requests = signal<readonly CourseRequest[]>([]);
  readonly persons = signal<readonly CoursePerson[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly failure = signal<CourseFailure | null>(null);
  /** The park's day, set again with each load. */
  readonly today = signal(parkDay(new Date()));

  /** The date on screen: its names are read however old it is. */
  private watched = '';

  readonly byId = computed(
    () => new Map(this.courses().map((c) => [c.id, c] as const)),
  );
  readonly given = computed(() => this.courses().filter((c) => !c.archived));
  readonly waiting = computed(() =>
    waitingForDate(this.requests(), this.sessions()),
  );

  requestsOn(sessionId: string): readonly CourseRequest[] {
    return onSession(this.requests(), sessionId);
  }

  todosOf(session: CourseSession) {
    return sessionTodos(
      session,
      this.byId().get(session.courseId) ?? { certificate: false },
      this.requests(),
      this.persons(),
      this.today(),
    );
  }

  /** The latest date of a course: a new one starts from it. */
  lastOf(courseId: string): CourseSession | null {
    return (
      this.sessions()
        .filter((s) => s.courseId === courseId && !s.cancelled)
        .at(-1) ?? null
    );
  }

  watch(sessionId: string): Promise<void> {
    this.watched = sessionId;
    return this.load();
  }

  async load(): Promise<void> {
    this.failure.set(null);
    this.today.set(parkDay(new Date()));
    try {
      const [courses, sessions, requests] = await Promise.all([
        this.remote.courses(),
        this.remote.sessions(),
        this.remote.requests(),
      ]);
      const persons = await this.remote.persons(this.worthNames(sessions));
      this.courses.set(courses);
      this.sessions.set(sessions);
      this.requests.set(requests);
      this.persons.set(persons);
      this.waitingCount.set(this.waiting().length);
      this.loaded.set(true);
    } catch (error) {
      this.fail(error);
    }
  }

  /** A call, then everything read again; false when it was refused. */
  async run(work: () => Promise<unknown>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.failure.set(null);
    try {
      await work();
      await this.load();
      return this.failure() === null;
    } catch (error) {
      this.fail(error);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private fail(error: unknown): void {
    this.failure.set({
      kind: remoteErrorKind(error),
      why: error instanceof Error ? error.message : '',
    });
  }

  private worthNames(sessions: readonly CourseSession[]): string[] {
    const from = addDays(this.today(), -DAYS_BACK);
    const to = addDays(this.today(), DAYS_AHEAD);
    const ids = sessions
      .filter(
        (s) => !s.cancelled && sessionEndsOn(s) >= from && s.startsOn <= to,
      )
      .slice(-MOST_DATES)
      .map((s) => s.id);
    return this.watched ? [...new Set([this.watched, ...ids])] : ids;
  }
}
