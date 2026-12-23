import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  type CourseRequest,
  type CourseSession,
  type CourseSessionFields,
  newSession,
  sessionClashes,
  type SessionProblem,
  sessionProblems,
} from '@ah/products/gabes/domain';
import {
  MAX_COURSE_DAYS,
  MAX_COURSE_PLACES,
} from '@ah/products/gabes/domain/site';
import { AhButton, AhSegmentedControl, AhStepper, AhSwitch } from '@ah/ui';
import { CourseStore } from './course-store';
import { CoursesI18n } from './courses-i18n';

let next = 0;

/**
 * Plan a date, or change one (ADR-0056). A new one starts from the course's
 * last date, or from what a request asked for, so most of it is right. The
 * same instructor or place twice at once is said, not refused: the team
 * knows better than the app who can do two things.
 */
@Component({
  selector: 'ga-session-form',
  imports: [AhButton, AhSegmentedControl, AhStepper, AhSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './session-form.html',
  styleUrls: ['../build.scss', '../camps/camps.scss', './courses.scss'],
})
export class SessionForm {
  /** Two of these can be open at once: their labels must not mix. */
  protected readonly id = `session-${++next}`;
  protected readonly i18n = inject(CoursesI18n);
  protected readonly store = inject(CourseStore);
  protected readonly maxDays = MAX_COURSE_DAYS;
  protected readonly maxPlaces = MAX_COURSE_PLACES;

  /** The date to change; null plans a new one. */
  readonly session = input<CourseSession | null>(null);
  /** Someone waiting: the new date is theirs, and confirms them. */
  readonly request = input<CourseRequest | null>(null);
  /** The first day, when it is already known. */
  readonly day = input('');
  readonly courseId = input('');
  readonly saved = output<string>();
  readonly closed = output<void>();

  protected readonly course = linkedSignal(
    () =>
      this.session()?.courseId ??
      this.request()?.courseId ??
      (this.courseId() || untracked(() => this.store.given()[0]?.id ?? '')),
  );
  /** By id: a request arriving meanwhile must not undo what is typed. */
  private readonly subject = computed(() =>
    [this.session()?.id, this.request()?.id, this.course(), this.day()].join(
      '|',
    ),
  );
  protected readonly draft = linkedSignal<string, CourseSessionFields>({
    source: this.subject,
    computation: () => untracked(() => this.start()),
  });
  private readonly tried = signal(false);

  protected readonly title = computed(() => {
    const t = this.i18n.t().form;
    const r = this.request();
    if (this.session()) return t.titleEdit;
    return r ? t.titleFor(r.organisation || r.name) : t.titleNew;
  });
  protected readonly choices = computed(() =>
    this.store.given().map((c) => ({ id: c.id, name: this.i18n.name(c) })),
  );
  protected readonly kinds = computed(() =>
    (['open', 'group'] as const).map((value) => ({
      value,
      label: this.i18n.t().kinds[value],
    })),
  );
  /** Its course has to be on the website for the date to show. */
  protected readonly courseHidden = computed(
    () => !this.store.byId().get(this.course())?.published,
  );
  protected readonly past = computed(
    () => !!this.draft().startsOn && this.draft().startsOn < this.store.today(),
  );
  protected readonly clashes = computed(() => {
    const t = this.i18n.t().form.clash;
    return sessionClashes(
      { ...this.draft(), id: this.session()?.id ?? '' },
      this.store.sessions(),
    ).flatMap(({ session, on }) => {
      const what = this.i18n.name(this.store.byId().get(session.courseId));
      return on.map((k) => t[k](what, this.i18n.when(session)));
    });
  });
  /** Written before: a tap instead of typing it again. */
  protected readonly places = computed(() => this.used('place'));
  protected readonly instructors = computed(() => this.used('instructor'));

  protected readonly found = computed<readonly SessionProblem[]>(() =>
    sessionProblems(this.draft(), this.store.today()),
  );
  protected readonly problems = computed(() =>
    this.tried() ? this.found() : [],
  );

  protected patch(change: Partial<CourseSessionFields>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected has(p: SessionProblem): boolean {
    return this.problems().includes(p);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    const course = this.course();
    if (this.found().length || !course) return;
    const fields = this.draft();
    const session = this.session();
    const request = this.request();
    const { remote } = this.store;
    let id = session?.id ?? '';
    const done = await this.store.run(async () => {
      if (session) await remote.saveSession(session.id, fields);
      else if (request) id = await remote.planRequest(request.id, fields);
      else id = await remote.addSession(course, fields);
    });
    if (done) this.saved.emit(id);
  }

  private start(): CourseSessionFields {
    const session = this.session();
    if (session) return session;
    const course = this.store.byId().get(this.course());
    const made = newSession(
      course ?? { maxPeople: 12 },
      this.store.lastOf(this.course()),
      this.store.today(),
      this.request(),
    );
    return this.day() ? { ...made, startsOn: this.day() } : made;
  }

  private used(key: 'place' | 'instructor'): string[] {
    const all = this.store.sessions().map((s) => s[key].trim());
    return [...new Set(all.reverse())].filter(Boolean).slice(0, 12);
  }
}
