import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  type Course,
  isDate,
  missingLangs,
  sessionCounts,
  sessionPhase,
} from '@ah/products/gabes/domain';
import {
  AhBadge,
  AhButton,
  AhEmptyState,
  AhProgressBar,
  AhTabs,
  ReorderList,
} from '@ah/ui';
import { CalendarBack, CalendarReturn } from '../calendar/calendar-back';
import { PageLead } from '../help/page-lead';
import { NotificationInvite } from '../notifications/notification-invite';
import { TeamNotifications } from '../notifications/team-notifications';
import { CourseRequests } from './course-requests';
import { CourseStore } from './course-store';
import { CoursesI18n } from './courses-i18n';
import { SessionForm } from './session-form';

type Tab = 'dates' | 'courses';

/**
 * Courses (ADR-0056): who waits for a date, the dates to come with what
 * each still needs, and on a second tab what the park teaches, in the order
 * visitors see it. What is taught is added there, never in the code.
 */
@Component({
  selector: 'ga-courses-screen',
  imports: [
    AhBadge,
    AhButton,
    AhEmptyState,
    AhProgressBar,
    AhTabs,
    CalendarBack,
    CourseRequests,
    NotificationInvite,
    PageLead,
    ReorderList,
    RouterLink,
    SessionForm,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './courses-screen.html',
  styleUrls: ['../build.scss', '../camps/camps.scss', './courses.scss'],
})
export class CoursesScreen {
  protected readonly i18n = inject(CoursesI18n);
  protected readonly store = inject(CourseStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toCalendar = inject(CalendarReturn);
  private readonly arrived = inject(TeamNotifications).arrived;

  protected readonly tab = signal<Tab>('dates');
  protected readonly planning = signal(false);
  /** The day the calendar asked for, or the course a page came from. */
  protected readonly wantedDay = signal('');
  protected readonly wantedCourse = signal('');

  protected readonly tabs = computed(() => {
    const t = this.i18n.t().tabs;
    return [
      { id: 'dates' as Tab, label: t.dates },
      { id: 'courses' as Tab, label: t.courses },
    ];
  });

  private readonly rows = computed(() =>
    this.store.sessions().map((session) => ({
      session,
      name: this.i18n.name(this.store.byId().get(session.courseId)),
      phase: sessionPhase(session, this.store.today()),
      people: sessionCounts(session, this.store.requests(), []).people,
      todos: this.store.todosOf(session),
    })),
  );
  protected readonly coming = computed(() =>
    this.rows()
      .filter((r) => r.phase !== 'past' && !r.session.cancelled)
      .sort((a, b) => a.session.startsOn.localeCompare(b.session.startsOn)),
  );
  /** Over, the latest first; those with something left come before. */
  protected readonly past = computed(() =>
    this.rows()
      .filter((r) => r.phase === 'past' || r.session.cancelled)
      .reverse()
      .sort((a, b) => Number(!a.todos.length) - Number(!b.todos.length)),
  );
  protected readonly unfinished = computed(() =>
    this.past().some((r) => r.todos.length > 0),
  );
  protected readonly archived = computed(() =>
    this.store.courses().filter((c) => c.archived),
  );
  protected readonly hidden = computed(
    () => !this.store.courses().some((c) => c.published),
  );

  protected readonly nameOf = (c: Course): string => this.i18n.name(c);
  protected readonly movedText = (what: string, place: number): string =>
    this.i18n.t().list.moved(what, this.i18n.num(place));

  constructor() {
    void this.store.load();
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      this.tab.set(q.get('tab') === 'courses' ? 'courses' : 'dates');
      const day = q.get('new');
      const course = q.get('course');
      if ((day && isDate(day)) || course) {
        this.wantedDay.set(day && isDate(day) ? day : '');
        this.wantedCourse.set(course ?? '');
        this.planning.set(true);
      }
    });
    effect(() => {
      if (this.arrived()) untracked(() => void this.store.load());
    });
  }

  protected setTab(tab: Tab): void {
    void this.router.navigate([], {
      queryParams: { tab: tab === 'dates' ? null : tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Cancelled: back to the calendar if that is where it came from. */
  protected leave(): void {
    this.planning.set(false);
    this.toCalendar.go(this.route);
  }

  protected planned(id: string): void {
    this.planning.set(false);
    const made = this.store.sessions().find((s) => s.id === id);
    if (this.toCalendar.go(this.route, made?.startsOn)) return;
    void this.router.navigate(['/courses', id]);
  }

  protected reorder(courses: readonly Course[]): void {
    // Shown at once: the row stays where it was dropped.
    this.store.courses.set([...courses, ...this.archived()]);
    void this.store.run(() =>
      this.store.remote.order(courses.map((c) => c.id)),
    );
  }

  protected missing(c: Course): string {
    const names = this.i18n.t().langs;
    return this.i18n.list(missingLangs(c).map((l) => names[l]));
  }
}
