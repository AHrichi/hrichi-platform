import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  addDays,
  COURSE_ASKERS,
  type CourseAsked,
  type CourseAsker,
  courseEnds,
  type CourseRequestDraft,
  courseRequestInput,
  type CourseRequestProblem,
  courseRequestProblems,
  courseTotal,
  DAY_SLOTS,
  type DaySlot,
  formatDinars,
  type Lang,
  MAX_DAYS_AHEAD,
  MAX_NAME,
  MAX_NOTE,
  MAX_ORGANISATION,
  maxAsked,
  pathOf,
  type PublicCourse,
  type PublicCourseSession,
  text,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import {
  GsChoiceGroup,
  GsNumberStepper,
  type GsOptionCard,
  GsOptionCards,
  GsStepCard,
} from '@ah/products/gabes/site-ui';
import { SITE_API, SiteError, type SiteErrorKind } from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { COURSES } from '../i18n/courses-copy';
import { UI } from '../i18n/ui-copy';
import { Icon } from '../ui/icon';
import { longDay, rememberRequest } from './page-kit';

/** Not one of the planned dates: one to agree with the team. */
const FREE = 'free';

/** Few enough left to say so. */
const FEW = 3;

/**
 * Asking for a course (ADR-0056): one of its dates or another, for oneself
 * or for a group. The server counts the places and the team answers;
 * nothing is paid here.
 */
@Component({
  selector: 'gs-course-form',
  imports: [
    GsChoiceGroup,
    GsNumberStepper,
    GsOptionCards,
    GsStepCard,
    Icon,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-form.html',
  styleUrl: './course-form.scss',
})
export class CourseForm {
  readonly lang = input.required<Lang>();
  readonly course = input.required<PublicCourse>();

  private readonly api = inject(SITE_API);
  private readonly store = inject(SiteStore);
  private readonly injector = inject(Injector);
  private readonly top = viewChild.required<ElementRef<HTMLElement>>('top');

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly t = computed(() => COURSES[this.lang()]);
  protected readonly title = computed(() =>
    text(this.course().title, this.lang()),
  );
  protected readonly maxName = MAX_NAME;
  protected readonly maxNote = MAX_NOTE;
  protected readonly maxOrganisation = MAX_ORGANISATION;

  // ----------------------------------------------------------- the dates --

  protected readonly dates = computed<readonly GsOptionCard[]>(() => {
    const t = this.t();
    return [
      ...this.course().sessions.map((s) => ({
        value: s.id,
        title: this.dayOf(s),
        detail: [t.hours(s.startsAt, s.endsAt, s.days > 1), s.place]
          .filter(Boolean)
          .join(' · '),
        badge: s.placesLeft > 0 ? t.left(s.placesLeft) : t.full,
        strong: s.placesLeft > 0 && s.placesLeft <= FEW,
        disabled: s.placesLeft < 1,
      })),
      { value: FREE, title: t.otherDate, detail: t.otherDateHint },
    ];
  });
  private readonly chosen = signal<string | null>(null);
  /** With no date planned, there is nothing to choose: agree one. */
  protected readonly when = computed(() =>
    this.course().sessions.length ? this.chosen() : FREE,
  );
  protected readonly free = computed(() => this.when() === FREE);
  protected readonly session = computed(
    () => this.course().sessions.find((s) => s.id === this.when()) ?? null,
  );

  // ----------------------------------------------------------- the rest --

  protected readonly day = signal('');
  protected readonly slot = signal<DaySlot>('any');
  protected readonly who = signal<CourseAsker>('person');
  protected readonly organisation = signal('');
  protected readonly people = signal(1);
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly note = signal('');
  protected readonly consent = signal(false);
  private readonly tried = signal(false);
  protected readonly sending = signal(false);
  private readonly error = signal<SiteErrorKind | null>(null);
  protected readonly done = signal<CourseAsked | null>(null);

  protected readonly today = computed(() => this.store.today());
  protected readonly lastDay = computed(() =>
    addDays(this.today(), MAX_DAYS_AHEAD),
  );
  protected readonly slots = computed(() =>
    DAY_SLOTS.map((s) => ({ value: s, label: this.ui().book.slots[s] })),
  );
  protected readonly askers = computed(() =>
    COURSE_ASKERS.map((a) => ({ value: a, label: this.t().askers[a] })),
  );
  protected readonly most = computed(() =>
    maxAsked(this.who(), this.session()),
  );
  protected readonly peopleHint = computed(() =>
    [
      this.t().upTo(this.most()),
      this.who() === 'group' && !this.free() ? this.t().bigger : '',
    ]
      .filter(Boolean)
      .join(' '),
  );

  private readonly draft = computed<CourseRequestDraft>(() => ({
    courseId: this.course().id,
    sessionId: this.session()?.id ?? null,
    who: this.who(),
    organisation: this.organisation(),
    people: this.people(),
    day: this.free() ? this.day() : '',
    slot: this.slot(),
    name: this.name(),
    phone: this.phone(),
    note: this.note(),
    consent: this.consent(),
  }));
  private readonly found = computed<(CourseRequestProblem | 'no-when')[]>(
    () => [
      ...(this.free() || this.session() ? [] : (['no-when'] as const)),
      ...courseRequestProblems(this.draft(), this.course(), this.today()),
    ],
  );
  /** The words for the first of these problems, once sending was tried. */
  protected readonly wrong = (
    ...of: (CourseRequestProblem | 'no-when')[]
  ): string => {
    const p = this.tried() ? of.find((x) => this.found().includes(x)) : null;
    return p ? this.t().problems[p] : '';
  };

  protected readonly total = computed(() => {
    const sum = courseTotal(this.course(), this.who(), this.people());
    return sum === null
      ? this.t().totalLater
      : this.t().total(formatDinars(sum, this.lang()));
  });
  protected readonly errorText = computed(() => {
    const e = this.error();
    const t = this.t();
    if (!e) return '';
    if (e === 'closed') return t.closed;
    if (e === 'full') return t.fullNow;
    if (e === 'limit') return t.limit;
    return this.ui().errors[e];
  });
  protected readonly whatsapp = computed(() => {
    const s = this.session();
    return whatsAppLink(
      this.store.content().contact.whatsapp,
      [this.title(), s ? this.dayOf(s) : ''].filter(Boolean).join(' · '),
    );
  });
  protected readonly checkPath = computed(() => pathOf(this.lang(), 'check'));

  constructor() {
    // The form's puzzle (ADR-0048) is solved while the visitor reads.
    afterNextRender(() => this.api.prepareForm());
  }

  protected choose(value: string | null): void {
    this.chosen.set(value);
    this.error.set(null);
  }

  protected async send(): Promise<void> {
    this.tried.set(true);
    if (this.sending()) return;
    if (this.found().length) {
      afterNextRender(
        () => {
          const first = this.top().nativeElement.querySelector<HTMLElement>(
            '[aria-invalid="true"], .error-text',
          );
          first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          first?.focus({ preventScroll: true });
        },
        { injector: this.injector },
      );
      return;
    }
    this.sending.set(true);
    this.error.set(null);
    try {
      const asked = await this.api.requestCourse(
        courseRequestInput(this.draft(), this.lang()),
      );
      rememberRequest(asked.ref);
      this.done.set(asked);
      this.show();
    } catch (e) {
      this.error.set(e instanceof SiteError ? e.kind : 'offline');
    } finally {
      this.sending.set(false);
    }
  }

  /** To the form, or what came of it, with the focus for a screen reader. */
  show(): void {
    afterNextRender(
      () => {
        const top = this.top().nativeElement;
        top.scrollIntoView({ behavior: 'smooth', block: 'start' });
        top.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  private dayOf(s: PublicCourseSession): string {
    const first = longDay(s.startsOn, this.lang());
    return s.days > 1
      ? this.t().span(
          first,
          longDay(courseEnds(s.startsOn, s.days), this.lang()),
        )
      : first;
  }
}
