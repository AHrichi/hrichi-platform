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
import type { CourseRequestChange } from '@ah/products/gabes/data-access';
import {
  type CourseGuest,
  type CourseGuestProblem,
  courseGuestProblems,
  type CourseRequest,
} from '@ah/products/gabes/domain';
import {
  COURSE_ASKERS,
  DAY_SLOTS,
  type DaySlot,
  dinars,
  type Lang,
  LANGS,
  MAX_COURSE_PLACES,
  normalizePhone,
  parseDinars,
} from '@ah/products/gabes/domain/site';
import { AhButton, AhSegmentedControl, AhStepper } from '@ah/ui';
import { WebsiteI18n } from '../website/website-i18n';
import { CourseStore } from './course-store';
import { CoursesI18n } from './courses-i18n';

type Draft = Omit<CourseGuest, 'phone'> & {
  readonly courseId: string;
  readonly phone: string;
  /** In dinars, as typed; only sent when it was changed. */
  readonly total: string;
};

const typed = (millimes: number | null | undefined) =>
  typeof millimes === 'number' ? dinars(millimes) : '';

let next = 0;

/** Someone who called or wrote, or a change to what someone asked. */
@Component({
  selector: 'ga-guest-form',
  imports: [AhButton, AhSegmentedControl, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guest-form.html',
  styleUrls: ['../build.scss', '../camps/camps.scss', './courses.scss'],
})
export class GuestForm {
  /** Two of these can be open at once: their labels must not mix. */
  protected readonly id = `guest-${++next}`;
  protected readonly i18n = inject(CoursesI18n);
  protected readonly store = inject(CourseStore);
  private readonly website = inject(WebsiteI18n);
  protected readonly langs = LANGS;
  protected readonly slots = DAY_SLOTS;
  protected readonly most = MAX_COURSE_PLACES;

  /** The request to change; null writes a new one down. */
  readonly request = input<CourseRequest | null>(null);
  /** The date they take, and its course; empty: they wait for one. */
  readonly sessionId = input<string | null>(null);
  readonly courseId = input('');
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly subject = computed(() =>
    [this.request()?.id, this.sessionId(), this.courseId()].join('|'),
  );
  protected readonly draft = linkedSignal<string, Draft>({
    source: this.subject,
    computation: () => untracked(() => this.start()),
  });
  private readonly tried = signal(false);

  protected readonly choices = computed(() =>
    this.store.given().map((c) => ({ id: c.id, name: this.i18n.name(c) })),
  );
  protected readonly askers = computed(() =>
    COURSE_ASKERS.map((value) => ({
      value,
      label: this.i18n.t().folk.who[value],
    })),
  );
  private readonly badTotal = computed(() =>
    Number.isNaN(parseDinars(this.draft().total)),
  );
  protected readonly problems = computed<readonly CourseGuestProblem[]>(() =>
    this.tried() ? courseGuestProblems(this.draft()) : [],
  );
  protected readonly wrongTotal = computed(
    () => this.tried() && this.badTotal(),
  );

  protected patch(change: Partial<Draft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected asLang(event: Event): Lang {
    return this.value(event) as Lang;
  }

  protected asSlot(event: Event): DaySlot {
    return this.value(event) as DaySlot;
  }

  protected langName(lang: Lang): string {
    return this.website.t().langs[lang];
  }

  protected has(p: CourseGuestProblem): boolean {
    return this.problems().includes(p);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    const d = this.draft();
    if (courseGuestProblems(d).length || this.badTotal()) return;
    const old = this.request();
    const facts = {
      who: d.who,
      organisation: d.who === 'group' ? d.organisation.trim() : '',
      name: d.name.trim(),
      phone: normalizePhone(d.phone),
      people: d.people,
      wishDay: d.wishDay || null,
      slot: d.slot,
      note: d.note.trim(),
    };
    const { remote } = this.store;
    const change: CourseRequestChange =
      d.total === typed(old?.totalMillimes)
        ? facts
        : { ...facts, totalMillimes: parseDinars(d.total) };
    const done = await this.store.run(() =>
      old
        ? remote.changeRequest(old.id, change)
        : remote.addRequest(d.courseId, {
            ...facts,
            sessionId: d.sessionId,
            lang: d.lang,
          }),
    );
    if (done) this.saved.emit();
  }

  private start(): Draft {
    const r = this.request();
    if (r) return { ...r, phone: r.phone ?? '', total: typed(r.totalMillimes) };
    return {
      courseId: this.courseId() || (this.store.given()[0]?.id ?? ''),
      sessionId: this.sessionId(),
      who: 'person',
      organisation: '',
      name: '',
      phone: '',
      people: 1,
      wishDay: null,
      slot: 'any',
      note: '',
      lang: this.i18n.lang(),
      total: '',
    };
  }
}
