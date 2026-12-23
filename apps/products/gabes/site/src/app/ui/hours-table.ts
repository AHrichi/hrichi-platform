import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  hoursOn,
  type Lang,
  text,
  type Weekday,
  weekdayOf,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { LOCALES, UI } from '../i18n/ui-copy';

/** The usual week, today first lit, and the special days coming up. */
@Component({
  selector: 'gs-hours-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length) {
      <table class="hours">
        <caption class="sr-only">
          {{
            ui().week
          }}
        </caption>
        <tbody>
          @for (r of rows(); track r.day) {
            <tr [class.today]="r.today">
              <th scope="row">{{ r.name }}</th>
              <td>
                @if (r.periods.length) {
                  @for (p of r.periods; track $index) {
                    <bdi class="period">{{ p.opens }}–{{ p.closes }}</bdi>
                  }
                } @else {
                  <span class="closed">{{ ui().closed }}</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
      @if (special().length) {
        <h3 class="special-h">{{ ui().special }}</h3>
        <ul class="special">
          @for (x of special(); track x.day) {
            <li>
              <strong>{{ x.date }}</strong>
              <span>{{ x.hours }}</span>
              @if (x.note) {
                <em>{{ x.note }}</em>
              }
            </li>
          }
        </ul>
      }
    } @else {
      <p class="none">{{ ui().noHours }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .hours {
      inline-size: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      padding: 0.65rem 0.25rem;
      text-align: start;
      border-block-end: 1px solid rgb(36 21 44 / 9%);
    }
    th {
      font-weight: 600;
    }
    td {
      text-align: end;
      font-variant-numeric: tabular-nums;
    }
    .period + .period::before {
      content: ' · ';
      opacity: 0.5;
    }
    .closed {
      color: color-mix(in oklab, var(--ink) 80%, transparent);
    }
    .today th,
    .today td {
      color: var(--accent);
      font-weight: 800;
    }
    .special-h {
      font-size: 1rem;
      margin-block: 1.25rem 0.5rem;
    }
    .special {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 0.4rem;
    }
    .special li {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .special em {
      color: color-mix(in oklab, var(--ink) 80%, transparent);
    }
    .none {
      color: rgb(36 21 44 / 70%);
    }
  `,
})
export class HoursTable {
  readonly lang = input.required<Lang>();
  private readonly store = inject(SiteStore);

  protected readonly ui = computed(() => UI[this.lang()].hours);

  protected readonly rows = computed(() => {
    const site = this.store.site();
    if (!site.week.length) return [];
    const today = this.store.today();
    const todayWeekday = weekdayOf(today);
    return ([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((weekday) => ({
      day: weekday,
      name: this.ui().days[weekday - 1] ?? '',
      today: weekday === todayWeekday,
      periods: site.week
        .filter((p) => p.weekday === weekday)
        .sort((a, b) => a.opens.localeCompare(b.opens)),
    }));
  });

  protected readonly special = computed(() => {
    const site = this.store.site();
    const lang = this.lang();
    const fmt = new Intl.DateTimeFormat(LOCALES[lang], {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
    return site.exceptions
      .filter((x) => x.day >= this.store.today())
      .slice(0, 6)
      .map((x) => {
        const h = hoursOn(x.day, site.week, site.exceptions);
        return {
          day: x.day,
          date: fmt.format(new Date(`${x.day}T12:00:00Z`)),
          hours: h.periods.length
            ? h.periods.map((p) => `${p.opens}–${p.closes}`).join(' · ')
            : this.ui().closed,
          note: text(x.note, lang),
        };
      });
  });
}
