import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Lang } from '@ah/products/gabes/domain/site';
import { UI } from '../i18n/ui-copy';
import { longDay } from '../pages/page-kit';
import { Icon } from './icon';

/** One night as the calendar shows it. */
export interface CalendarFilm {
  readonly id: string;
  readonly title: string;
  /** `YYYY-MM-DD`, in Gabès. */
  readonly day: string;
  readonly time: string;
  /** Where its seats are picked; null while booking isn't open. */
  readonly link: { readonly path: string; readonly query: object } | null;
  /** "Sold out", "Booking opens soon", or the places left. */
  readonly state: string;
}

const LOCALES: Record<Lang, string> = {
  ar: 'ar-TN',
  fr: 'fr-TN',
  en: 'en-GB',
};

function monthOf(day: string): string {
  return day.slice(0, 7);
}

function addMonths(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * The movie nights on a month's calendar: the days with a film stand out
 * and open what's on below, so a visitor plans by the date. Weeks start on
 * Monday, as in Tunisia; in Arabic the grid runs right to left.
 */
@Component({
  selector: 'gs-film-calendar',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './film-calendar.scss',
  template: `
    @let u = ui();
    <div class="cal">
      <div class="head">
        <button
          type="button"
          class="step prev"
          [disabled]="!canMove(-1)"
          [attr.aria-label]="u.cinema.cal.prev"
          (click)="move(-1)"
        >
          <gs-icon name="back" />
        </button>
        <h3 aria-live="polite">{{ title() }}</h3>
        <button
          type="button"
          class="step next"
          [disabled]="!canMove(1)"
          [attr.aria-label]="u.cinema.cal.next"
          (click)="move(1)"
        >
          <gs-icon name="back" />
        </button>
      </div>
      <table class="grid">
        <caption class="sr-only">
          {{
            title()
          }}
        </caption>
        <thead>
          <tr>
            @for (d of weekdays(); track d.long) {
              <th scope="col" [attr.abbr]="d.long">
                <span class="wide" aria-hidden="true">{{ d.short }}</span>
                <span class="narrow" aria-hidden="true">{{ d.narrow }}</span>
                <span class="sr-only">{{ d.long }}</span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (week of weeks(); track $index) {
            <tr>
              @for (cell of week; track $index) {
                <td>
                  @if (cell; as c) {
                    @if (c.films.length) {
                      <button
                        type="button"
                        class="day has"
                        [class.today]="c.day === today()"
                        [attr.aria-pressed]="c.day === chosen()"
                        [attr.aria-label]="c.label"
                        (click)="chosen.set(c.day)"
                      >
                        <span class="n">{{ c.n }}</span>
                        <span class="titles" aria-hidden="true">
                          @for (f of c.films; track f.id) {
                            <span class="t">{{ f.title }}</span>
                          }
                        </span>
                        <span class="dot" aria-hidden="true"></span>
                      </button>
                    } @else {
                      <span class="day" [class.today]="c.day === today()">
                        <span class="n">{{ c.n }}</span>
                      </span>
                    }
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>

      @if (!inMonth().length) {
        <p class="note">{{ u.cinema.cal.none }}</p>
      } @else if (chosenFilms(); as list) {
        <div class="on-day" aria-live="polite">
          <h4>{{ chosenTitle() }}</h4>
          <ul>
            @for (f of list; track f.id) {
              <li>
                <span class="time"
                  ><bdi>{{ f.time }}</bdi></span
                >
                <strong class="title">{{ f.title }}</strong>
                @if (f.link; as l) {
                  <a
                    class="btn"
                    [routerLink]="l.path"
                    [queryParams]="l.query"
                    >{{ u.cinema.pickSeats }}</a
                  >
                }
                <span class="state">{{ f.state }}</span>
              </li>
            }
          </ul>
        </div>
      } @else {
        <p class="note">{{ u.cinema.cal.pickDay }}</p>
      }
    </div>
  `,
})
export class FilmCalendar {
  readonly films = input.required<readonly CalendarFilm[]>();
  readonly lang = input.required<Lang>();
  /** The park's today, `YYYY-MM-DD`. */
  readonly today = input.required<string>();

  protected readonly ui = computed(() => UI[this.lang()]);

  /** The first month with a film, else this one. */
  private readonly days = computed(() =>
    this.films()
      .map((f) => f.day)
      .sort(),
  );
  private readonly first = computed(() =>
    monthOf(this.days()[0] ?? this.today()),
  );
  private readonly last = computed(() =>
    monthOf(this.days().at(-1) ?? this.today()),
  );

  protected readonly month = linkedSignal(() => this.first());

  /** The day whose films show below the grid: the month's first film day. */
  protected readonly chosen = linkedSignal<string | null>(
    () => this.inMonth()[0]?.day ?? null,
  );

  protected readonly inMonth = computed(() =>
    this.films().filter((f) => monthOf(f.day) === this.month()),
  );

  protected readonly title = computed(() => {
    const [y, m] = this.month().split('-').map(Number) as [number, number];
    return new Intl.DateTimeFormat(LOCALES[this.lang()], {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, 1)));
  });

  /** Monday first; the long name for screen readers, a short one to see. */
  protected readonly weekdays = computed(() => {
    const locale = LOCALES[this.lang()];
    const long = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      timeZone: 'UTC',
    });
    const short = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      timeZone: 'UTC',
    });
    const narrow = new Intl.DateTimeFormat(locale, {
      weekday: 'narrow',
      timeZone: 'UTC',
    });
    // 2024-01-01 was a Monday.
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(Date.UTC(2024, 0, 1 + i));
      return {
        long: long.format(d),
        short: short.format(d),
        narrow: narrow.format(d),
      };
    });
  });

  protected readonly weeks = computed(() => {
    const [y, m] = this.month().split('-').map(Number) as [number, number];
    const byDay = new Map<string, CalendarFilm[]>();
    for (const f of this.inMonth()) {
      byDay.set(f.day, [...(byDay.get(f.day) ?? []), f]);
    }
    const ui = this.ui();
    const lang = this.lang();
    const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
    // Monday is 0.
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const cells: ({
      day: string;
      n: number;
      films: CalendarFilm[];
      label: string;
    } | null)[] = Array.from({ length: lead }, () => null);
    for (let n = 1; n <= length; n++) {
      const day = `${this.month()}-${String(n).padStart(2, '0')}`;
      const films = byDay.get(day) ?? [];
      cells.push({
        day,
        n,
        films,
        label: `${longDay(day, lang)}: ${ui.cinema.cal.films(films.length)}, ${films
          .map((f) => f.title)
          .join(', ')}`,
      });
    }
    while (cells.length % 7) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  });

  protected readonly chosenFilms = computed(() => {
    const day = this.chosen();
    const list = day ? this.inMonth().filter((f) => f.day === day) : [];
    return list.length ? list : null;
  });
  protected readonly chosenTitle = computed(() => {
    const day = this.chosen();
    return day ? longDay(day, this.lang()) : '';
  });

  protected canMove(by: number): boolean {
    const next = addMonths(this.month(), by);
    const lowest =
      monthOf(this.today()) < this.first()
        ? monthOf(this.today())
        : this.first();
    return by < 0 ? next >= lowest : next <= this.last();
  }

  protected move(by: number): void {
    if (this.canMove(by)) this.month.set(addMonths(this.month(), by));
  }
}
