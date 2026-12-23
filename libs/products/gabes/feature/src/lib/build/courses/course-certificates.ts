import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import type { ParkBrand } from '@ah/products/gabes/data-access';
import {
  type Course,
  courseName,
  type CoursePerson,
  type CourseSession,
  parkDay,
  sessionEndsOn,
} from '@ah/products/gabes/domain';
import { DEFAULT_SITE_CONTENT, siteLogo } from '@ah/products/gabes/domain/site';
import { CourseStore } from './course-store';
import { COURSES_COPY, CoursesI18n, fullDay } from './courses-i18n';

/**
 * The certificates of attendance on paper (ADR-0056), one to a landscape A4
 * page, each in the language its person asked in. It says who was there,
 * when and with whom, and in words that it is no official qualification:
 * the park gives attendance, not an approval it doesn't hold.
 */
@Component({
  selector: 'ga-course-certificates',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (c of pages(); track c.id) {
      <article
        class="page"
        [attr.lang]="c.lang"
        [dir]="c.lang === 'ar' ? 'rtl' : 'ltr'"
      >
        <div class="frame">
          <header>
            <img [src]="logo()" alt="" />
            <p class="park">{{ brand().brandName }}</p>
          </header>
          <h1>{{ c.t.title }}</h1>
          <p>{{ c.t.says(brand().brandName) }}</p>
          <p class="name">
            <bdi>{{ c.name }}</bdi>
          </p>
          <p>{{ c.t.attended }}</p>
          <p class="course">
            <bdi>{{ c.course }}</bdi>
          </p>
          <p>
            {{ c.when }}
            @if (c.place) {
              <br />{{ c.place }}
            }
          </p>
          <div class="signed">
            <div>
              <span>{{ c.t.instructor }}</span>
              <strong
                ><bdi>{{ session().instructor }}</bdi></strong
              >
            </div>
            <div>
              <span>{{ c.t.signature }}</span>
            </div>
          </div>
          <footer>
            <p>{{ c.t.only }}</p>
            <p class="facts">
              <span>{{ c.given }}</span>
              <span
                ><bdi>{{ c.number }}</bdi></span
              >
            </p>
          </footer>
        </div>
      </article>
    }
  `,
  styles: `
    :host {
      display: none;
    }
    @media print {
      :host(.on-paper) {
        display: block;
        color: #000;
        font-size: 14pt;
        line-height: 1.4;
        text-align: center;
      }
      .page {
        box-sizing: border-box;
        inline-size: 297mm;
        /* A hair less than the sheet: rounding must not add a blank one. */
        block-size: 209mm;
        padding: 12mm;
        break-after: page;
        break-inside: avoid;
      }
      .page:last-child {
        break-after: auto;
      }
      .frame {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 3mm;
        align-items: center;
        block-size: 100%;
        padding: 8mm 16mm;
        border: 1.5pt solid currentcolor;
        outline: 0.5pt solid currentcolor;
        outline-offset: -3mm;
      }
      header {
        display: flex;
        gap: 4mm;
        align-items: center;
      }
      img {
        block-size: 18mm;
        inline-size: auto;
        max-inline-size: 60mm;
        object-fit: contain;
      }
      p,
      h1 {
        margin: 0;
      }
      .park {
        font-size: 16pt;
        font-weight: 600;
      }
      h1 {
        font-size: 28pt;
        line-height: 1.2;
      }
      .name {
        min-inline-size: 60%;
        padding-block-end: 1mm;
        border-block-end: 0.5pt solid currentcolor;
        font-size: 24pt;
        font-weight: 700;
        line-height: 1.3;
      }
      .course {
        font-size: 18pt;
        font-weight: 600;
        line-height: 1.3;
      }
      .signed {
        display: flex;
        justify-content: space-between;
        gap: 20mm;
        inline-size: 100%;
        margin-block-start: auto;
        text-align: start;
      }
      .signed > div {
        display: flex;
        flex-direction: column;
        min-inline-size: 70mm;
        min-block-size: 22mm;
        font-size: 12pt;
      }
      footer {
        inline-size: 100%;
        font-size: 9.5pt;
      }
      .facts {
        display: flex;
        justify-content: space-between;
      }
    }
  `,
})
export class CourseCertificates {
  private readonly i18n = inject(CoursesI18n);
  private readonly store = inject(CourseStore);

  readonly session = input.required<CourseSession>();
  readonly course = input.required<Course>();
  readonly people = input.required<readonly CoursePerson[]>();

  protected readonly brand = signal<ParkBrand>(DEFAULT_SITE_CONTENT);
  protected readonly logo = computed(() => siteLogo(this.brand()));

  protected readonly pages = computed(() => {
    const s = this.session();
    const requests = new Map(this.store.requests().map((r) => [r.id, r]));
    return this.people().map((p) => {
      const lang = requests.get(p.requestId)?.lang ?? this.i18n.lang();
      const t = COURSES_COPY[lang].certificate;
      const days =
        s.days > 1
          ? t.fromTo(fullDay(lang, s.startsOn), fullDay(lang, sessionEndsOn(s)))
          : t.on(fullDay(lang, s.startsOn));
      const hours = (s.days > 1 ? t.hoursEach : t.hours)(s.startsAt, s.endsAt);
      return {
        id: p.id,
        lang,
        t,
        name: p.fullName,
        course: courseName(this.course().title, lang),
        when: days + (lang === 'ar' ? '، ' : ', ') + hours,
        place: s.place ? t.at(s.place) : '',
        given: p.certificateAt
          ? t.given(fullDay(lang, parkDay(new Date(p.certificateAt))))
          : '',
        number: t.number(p.certificateNo ?? ''),
      };
    });
  });

  constructor() {
    void this.store.remote
      .brand()
      .then((b) => this.brand.set(b))
      .catch(() => null);
  }
}

/** Prints what is on paper now, on landscape A4 with no margin of its own. */
export function printLandscape(doc: Document = document): void {
  const win = doc.defaultView;
  if (!win) return;
  const page = doc.createElement('style');
  page.textContent = '@page { size: A4 landscape; margin: 0; }';
  doc.head.append(page);
  win.addEventListener('afterprint', () => page.remove(), { once: true });
  win.print();
}
