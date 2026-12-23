import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  type CoursePerson,
  type CourseSession,
  sessionCounts,
  sessionPhase,
  type SessionTodo,
} from '@ah/products/gabes/domain';
import {
  AhBadge,
  AhButton,
  AhFoldSection,
  AhProgressBar,
  AhSwitch,
} from '@ah/ui';
import { map } from 'rxjs';
import { CalendarBack } from '../calendar/calendar-back';
import { TeamNotifications } from '../notifications/team-notifications';
import { CourseCertificates, printLandscape } from './course-certificates';
import { CourseNames } from './course-names';
import { CourseRequests } from './course-requests';
import { CourseStore } from './course-store';
import { CoursesI18n } from './courses-i18n';
import { GuestForm } from './guest-form';
import { SessionForm } from './session-form';
import { SessionSheet } from './session-sheet';

/**
 * One date of a course (ADR-0056): what is left to do, who asked, who came
 * and their certificates, with a list to print and sign.
 */
@Component({
  selector: 'ga-session-screen',
  imports: [
    AhBadge,
    AhButton,
    AhFoldSection,
    AhProgressBar,
    AhSwitch,
    CalendarBack,
    CourseCertificates,
    CourseNames,
    CourseRequests,
    GuestForm,
    RouterLink,
    SessionForm,
    SessionSheet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './session-screen.html',
  styleUrls: ['../build.scss', '../camps/camps.scss', './courses.scss'],
})
export class SessionScreen {
  protected readonly i18n = inject(CoursesI18n);
  protected readonly store = inject(CourseStore);
  private readonly injector = inject(Injector);
  private readonly arrived = inject(TeamNotifications).arrived;

  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly session = computed(
    () => this.store.sessions().find((s) => s.id === this.id()) ?? null,
  );
  protected readonly course = computed(() =>
    this.store.byId().get(this.session()?.courseId ?? ''),
  );
  protected readonly requests = computed(() =>
    this.store.requestsOn(this.id()),
  );
  protected readonly declined = computed(() =>
    this.store
      .requests()
      .filter((r) => r.sessionId === this.id() && r.status === 'declined'),
  );
  protected readonly counts = computed(() =>
    sessionCounts(
      this.session() ?? { id: '', capacity: 0 },
      this.store.requests(),
      this.store.persons(),
    ),
  );
  protected readonly phase = computed(() => {
    const s = this.session();
    return s ? sessionPhase(s, this.store.today()) : 'coming';
  });
  protected readonly todos = computed(() => {
    const s = this.session();
    return s ? this.store.todosOf(s) : [];
  });

  protected readonly editing = signal(false);
  protected readonly adding = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly message = signal('');
  /** What the printer gets: the list, or these people's certificates. */
  protected readonly paper = signal<'list' | 'certificates'>('list');
  protected readonly certificates = signal<readonly CoursePerson[]>([]);

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) untracked(() => void this.store.watch(id));
    });
    effect(() => {
      if (this.arrived()) untracked(() => void this.store.load());
    });
  }

  protected async set(change: Partial<CourseSession>): Promise<void> {
    const s = this.session();
    if (!s) return;
    this.cancelling.set(false);
    this.message.set('');
    await this.store.run(() =>
      this.store.remote.saveSession(s.id, { ...s, ...change }),
    );
  }

  /** Where it is and who gives it, as far as known. */
  protected named(s: CourseSession): string[] {
    return [s.place, s.instructor].filter(Boolean);
  }

  /** Goes where a thing left to do is done. */
  protected goTo(kind: SessionTodo['kind']): void {
    if (kind === 'instructor') {
      this.editing.set(true);
      afterNextRender(
        () =>
          document.querySelector<HTMLElement>('[name="instructor"]')?.focus(),
        { injector: this.injector },
      );
      return;
    }
    const part = kind === 'answer' || kind === 'over' ? 'requests' : 'names';
    const title = document.getElementById(`course-${part}`);
    title
      ?.closest('ah-fold-section')
      ?.dispatchEvent(new CustomEvent('ah-reveal'));
    title?.scrollIntoView?.({ block: 'start' });
    title?.querySelector('button')?.focus({ preventScroll: true });
  }

  protected printList(): void {
    this.paper.set('list');
    this.whenDrawn(() => globalThis.print?.());
  }

  protected printCertificates(people: readonly CoursePerson[]): void {
    this.certificates.set(people);
    this.paper.set('certificates');
    this.whenDrawn(() => {
      printLandscape();
      // The browser's own Print gives the list again.
      this.paper.set('list');
    });
  }

  private whenDrawn(then: () => void): void {
    // After the render, and once the logo in it has loaded.
    afterNextRender(
      () => {
        const pictures = [
          ...document.querySelectorAll<HTMLImageElement>(
            'ga-course-certificates.on-paper img',
          ),
        ].map((img) => img.decode?.().catch(() => null));
        void Promise.all(pictures).then(then);
      },
      { injector: this.injector },
    );
  }
}
