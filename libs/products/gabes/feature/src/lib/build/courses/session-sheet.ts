import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  addDays,
  type Course,
  type CourseSession,
} from '@ah/products/gabes/domain';
import { CourseStore } from './course-store';
import { CoursesI18n } from './courses-i18n';

/** Columns for the days; more would leave no room to sign. */
const MOST_DAYS = 5;

/**
 * The attendance list on paper (ADR-0056): each confirmed person with a box
 * a day and room to sign, and empty lines for the names still missing. Only
 * ever printed.
 */
@Component({
  selector: 'ga-session-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let s = session();
    <header>
      <h1>{{ i18n.name(course()) }}</h1>
      <p>{{ i18n.when(s) }}</p>
      @if (s.place) {
        <p>{{ s.place }}</p>
      }
      @if (s.instructor) {
        <p>{{ t.sheet.instructor(s.instructor) }}</p>
      }
    </header>
    <table>
      <thead>
        <tr>
          <th>{{ t.sheet.name }}</th>
          <th>{{ t.sheet.group }}</th>
          <th>{{ t.sheet.phone }}</th>
          @for (d of days(); track d) {
            <th class="tick">{{ d }}</th>
          }
          <th class="sign">{{ t.sheet.signature }}</th>
        </tr>
      </thead>
      <tbody>
        @for (r of rows(); track r.id) {
          <tr>
            <td>{{ r.name }}</td>
            <td>{{ r.group }}</td>
            <td dir="ltr">{{ r.phone }}</td>
            @for (d of days(); track d) {
              <td class="tick"></td>
            }
            <td class="sign"></td>
          </tr>
        }
      </tbody>
    </table>
    <footer>
      <p>{{ t.sheet.printed(printedOn()) }}</p>
      <p>{{ t.sheet.private }}</p>
    </footer>
  `,
  styles: `
    :host {
      display: none;
    }
    @media print {
      :host(.on-paper) {
        display: block;
        color: #000;
        font-size: 10pt;
        line-height: 1.3;
      }
      h1 {
        margin: 0;
        font-size: 18pt;
      }
      p {
        margin: 0;
      }
      table {
        inline-size: 100%;
        margin-block: 4mm;
        border-collapse: collapse;
      }
      th,
      td {
        block-size: 7mm;
        padding: 1.2mm 1.5mm;
        border: 0.5pt solid currentcolor;
        text-align: start;
        vertical-align: top;
      }
      tr {
        break-inside: avoid;
      }
      .tick {
        inline-size: 14mm;
        font-size: 8pt;
      }
      .sign {
        inline-size: 35mm;
      }
      footer {
        font-size: 8pt;
      }
    }
  `,
})
export class SessionSheet {
  protected readonly i18n = inject(CoursesI18n);
  private readonly store = inject(CourseStore);

  readonly session = input.required<CourseSession>();
  readonly course = input.required<Course>();

  protected readonly days = computed(() => {
    const s = this.session();
    if (s.days === 1) return [];
    return Array.from({ length: Math.min(MOST_DAYS, s.days) }, (_, i) =>
      this.i18n.day(addDays(s.startsOn, i)),
    );
  });
  protected readonly rows = computed(() => {
    const persons = this.store.persons();
    return this.store
      .requestsOn(this.session().id)
      .filter((r) => r.status === 'confirmed')
      .flatMap((r) => {
        const names = persons
          .filter((p) => p.requestId === r.id)
          .map((p) => p.fullName);
        return Array.from(
          { length: Math.max(r.people, names.length) },
          (_, i) => ({
            id: `${r.id}-${i}`,
            name: names[i] ?? '',
            group: r.organisation || (r.people > 1 ? r.name : ''),
            // Once a group: it is one phone for them all.
            phone: i === 0 ? (r.phone ?? '') : '',
          }),
        );
      });
  });
  protected readonly printedOn = computed(() =>
    this.i18n.day(this.store.today()),
  );
}
