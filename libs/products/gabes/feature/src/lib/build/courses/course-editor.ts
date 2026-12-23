import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  type CourseFields,
  type CourseProblem,
  courseProblems,
  courseSlug,
  type Localized,
  missingLangs,
} from '@ah/products/gabes/domain';
import {
  type CourseBody,
  type CourseText,
  dinars,
  EMPTY_COURSE_BODY,
  MAX_COURSE_MINUTES,
  MAX_COURSE_PLACES,
  MAX_COURSE_TEXT,
  MAX_COURSE_TITLE,
  parseDinars,
  type SiteImage,
} from '@ah/products/gabes/domain/site';
import { AhButton, AhFoldSection, AhStepper, AhSwitch } from '@ah/ui';
import { map } from 'rxjs';
import { ParkSession } from '../../park/park-session';
import { type Leavable, Unsaved } from '../shared/unsaved';
import { ImageField } from '../website/image-field';
import { LocField } from '../website/loc-field';
import { CourseStore } from './course-store';
import { CoursesI18n } from './courses-i18n';

const NOTHING: Localized = { fr: '', ar: '', en: '' };

const NEW_COURSE: CourseFields = {
  title: NOTHING,
  body: EMPTY_COURSE_BODY,
  personMillimes: null,
  groupMillimes: null,
  maxPeople: 12,
  certificate: true,
  teamNote: '',
  published: false,
  archived: false,
};

/** The numbers as typed, until they read as one. */
interface Typed {
  readonly person: string;
  readonly group: string;
  readonly hours: string;
  readonly minAge: string;
}

type Draft = CourseFields & { readonly typed: Typed };

const typedPrice = (m: number | null) => (m === null ? '' : dinars(m));

/** "3", "3,5" or "3.5" hours in minutes; null for empty, NaN for neither. */
function minutesOf(typed: string): number | null {
  const t = typed.trim().replace(',', '.');
  if (!t) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return Number.NaN;
  const minutes = Math.round(Number(t) * 60);
  return minutes >= 1 && minutes <= MAX_COURSE_MINUTES ? minutes : Number.NaN;
}

function ageOf(typed: string): number | null {
  const t = typed.trim();
  if (!t) return null;
  return /^[1-9]\d?$/.test(t) ? Number(t) : Number.NaN;
}

/**
 * One course (ADR-0056): its name and texts in the three languages, its
 * price, places and length, and whether visitors see it. A new kind of
 * course is made here. Its words are the owner's: the page says so, and
 * never suggests what a safety course teaches.
 */
@Component({
  selector: 'ga-course-editor',
  imports: [
    AhButton,
    AhFoldSection,
    AhStepper,
    AhSwitch,
    ImageField,
    LocField,
    RouterLink,
    Unsaved,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-editor.html',
  styleUrls: ['../build.scss', '../camps/camps.scss', './courses.scss'],
})
export class CourseEditor implements Leavable {
  protected readonly i18n = inject(CoursesI18n);
  protected readonly store = inject(CourseStore);
  private readonly session = inject(ParkSession);
  private readonly router = inject(Router);

  protected readonly maxPlaces = MAX_COURSE_PLACES;
  protected readonly maxTitle = MAX_COURSE_TITLE;
  protected readonly maxText = MAX_COURSE_TEXT;
  /** Below the summary, folded together. */
  protected readonly lists = ['learn', 'audience', 'bring'] as const;

  protected readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly course = computed(
    () => this.store.byId().get(this.id()) ?? null,
  );
  /** By id: a request arriving meanwhile must not undo what is typed. */
  private readonly subject = computed(
    () => `${this.id()}|${this.store.loaded()}`,
  );
  protected readonly draft = linkedSignal<string, Draft>({
    source: this.subject,
    computation: () => untracked(() => this.start()),
  });
  private readonly kept = linkedSignal<string, string>({
    source: this.subject,
    computation: () => untracked(() => JSON.stringify(this.start())),
  });
  protected readonly changed = computed(
    () => JSON.stringify(this.draft()) !== this.kept(),
  );
  protected readonly tried = signal(false);
  protected readonly message = signal('');
  /** The photo goes to the website's own pictures. */
  protected readonly mayPicture = computed(() =>
    this.session.can('site.manage'),
  );

  protected readonly picture = computed<SiteImage | null>(() => {
    const url = this.draft().body.pictureUrl;
    return url ? { url, alt: NOTHING } : null;
  });
  protected readonly textsSummary = computed(() => {
    const { body } = this.draft();
    const n = (['about', ...this.lists] as const).filter((k) =>
      this.written(body[k]),
    ).length;
    return this.i18n.t().editor.filled(this.i18n.num(n));
  });
  protected readonly detailsSummary = computed(() => {
    const f = this.fields();
    return [
      Number.isNaN(f.personMillimes) || Number.isNaN(f.groupMillimes)
        ? ''
        : this.i18n.price(f),
      this.i18n.t().people(this.i18n.num(f.maxPeople)),
    ]
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly missing = computed(() => {
    const names = this.i18n.t().langs;
    const langs = missingLangs(this.draft());
    // All three missing is an empty page, not a language to add.
    return langs.length && langs.length < 3
      ? this.i18n.t().list.missing(this.i18n.list(langs.map((l) => names[l])))
      : '';
  });

  private readonly fields = computed<CourseFields>(() => {
    const { typed, ...fields } = this.draft();
    return {
      ...fields,
      personMillimes: parseDinars(typed.person),
      groupMillimes: parseDinars(typed.group),
      body: {
        ...fields.body,
        instructor: fields.body.instructor.trim(),
        durationMinutes: minutesOf(typed.hours),
        minAge: ageOf(typed.minAge),
      },
    };
  });
  private readonly found = computed<readonly CourseProblem[]>(() =>
    courseProblems(this.fields()),
  );
  protected readonly problems = computed(() => {
    if (!this.tried()) return [];
    const t = this.i18n.t().editor;
    return [
      ...this.found().map((p) => t.problems[p]),
      ...(this.badHours() ? [t.badHours] : []),
      ...(this.badAge() ? [t.badAge] : []),
    ];
  });
  protected readonly badHours = computed(() =>
    Number.isNaN(this.fields().body.durationMinutes),
  );
  protected readonly badAge = computed(() =>
    Number.isNaN(this.fields().body.minAge),
  );

  private readonly unsaved = viewChild(Unsaved);

  constructor() {
    void this.store.load();
  }

  mayLeave(): boolean | Promise<boolean> {
    return !this.changed() || (this.unsaved()?.ask() ?? true);
  }

  protected has(p: CourseProblem): boolean {
    return this.tried() && this.found().includes(p);
  }

  protected written(text: Localized): boolean {
    return Object.values(text).some((v) => v.trim());
  }

  protected patch(change: Partial<CourseFields>): void {
    this.message.set('');
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected setBody(change: Partial<CourseBody>): void {
    this.patch({ body: { ...this.draft().body, ...change } });
  }

  protected setText(key: CourseText, value: Localized): void {
    this.setBody({ [key]: value });
  }

  protected type(key: keyof Typed, event: Event): void {
    const value = this.value(event);
    this.message.set('');
    this.draft.update((d) => ({ ...d, typed: { ...d.typed, [key]: value } }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected readonly save = async (): Promise<boolean> => {
    this.tried.set(true);
    if (this.found().length || this.badHours() || this.badAge()) return false;
    const fields = this.fields();
    const { remote } = this.store;
    let made = '';
    const done = await this.store.run(async () => {
      if (this.isNew()) {
        const taken = this.store.courses().map((c) => c.slug);
        made = await remote.addCourse(courseSlug(fields.title, taken), fields);
      } else await remote.saveCourse(this.id(), fields);
    });
    if (!done) return false;
    this.tried.set(false);
    this.kept.set(JSON.stringify(this.draft()));
    if (made) {
      await this.router.navigate(['/courses/course', made], {
        replaceUrl: true,
      });
    }
    this.message.set(this.i18n.t().editor.saved);
    return true;
  };

  /** Off the lists and the website, or back on the lists. */
  protected archive(archived: boolean): void {
    this.patch({ archived, published: false });
    void this.save();
  }

  private start(): Draft {
    const course = this.course();
    const { title, body, ...rest } = course ?? NEW_COURSE;
    // Only what is filled in here: no id, address or place in the list.
    return {
      title,
      body: { ...body, durationMinutes: null, minAge: null },
      personMillimes: null,
      groupMillimes: null,
      maxPeople: rest.maxPeople,
      certificate: rest.certificate,
      teamNote: rest.teamNote,
      published: rest.published,
      archived: rest.archived,
      typed: {
        person: typedPrice(rest.personMillimes),
        group: typedPrice(rest.groupMillimes),
        hours:
          body.durationMinutes === null
            ? ''
            : String(Math.round((body.durationMinutes / 60) * 100) / 100),
        minAge: body.minAge === null ? '' : String(body.minAge),
      },
    };
  }
}
