import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import {
  type CalendarItem,
  isClosedOn,
  itemsOn,
  keyOf,
  peopleOn,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { BuildIcon } from '../shared/build-icon';
import { CalendarI18n } from './calendar-i18n';
import { CalendarItemLine } from './calendar-item';
import { CalendarStore } from './calendar-store';

/**
 * A day and everything on it: beside the month, as a column of the week,
 * and as a part of the list. Says when the park is open and how many
 * people are expected, and has a button to add something.
 */
@Component({
  selector: 'ga-calendar-day',
  imports: [AhButton, BuildIcon, CalendarItemLine],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <section
      [attr.aria-labelledby]="id()"
      [class.is-column]="column()"
      [class.is-today]="day() === store.today()"
      [class.is-past]="day() < store.today()"
      [class.is-empty]="!items().length"
    >
      <header>
        <h2 [id]="id()" tabindex="-1">
          @if (column()) {
            <span class="ah-visually-hidden">{{
              i18n.day(day(), store.today())
            }}</span>
            <span aria-hidden="true">{{ i18n.shortDay(day()) }}</span>
          } @else {
            {{ i18n.day(day(), store.today()) }}
          }
        </h2>
        @if (day() >= store.today()) {
          <button
            type="button"
            class="add"
            [attr.aria-label]="
              t.addHere + ', ' + i18n.dayInside(day(), store.today())
            "
            (click)="add.emit(day())"
          >
            <ga-icon name="add" />
          </button>
        }
      </header>
      @if (opening() || expected() || day() === store.today()) {
        <p class="facts">
          @if (day() === store.today()) {
            <span class="today">{{ t.today }}</span>
          }
          @if (opening()) {
            <span [class.is-closed]="closed()">{{ opening() }}</span>
          }
          @if (expected(); as people) {
            <span>{{ t.expected(i18n.num(people)) }}</span>
          }
        </p>
      }
      @if (items().length) {
        <ul>
          @for (i of items(); track keyOf(i)) {
            <li>
              <ga-calendar-item
                [item]="i"
                [day]="day()"
                (opened)="opened.emit($event)"
              />
            </li>
          }
        </ul>
      } @else if (!store.has(day())) {
        <p class="none" [attr.aria-busy]="store.loading()">
          {{ store.loading() ? t.loading : '–' }}
        </p>
      } @else if (hiddenHere()) {
        <p class="none">{{ t.nothingHidden }}</p>
        <button
          ahButton="ghost"
          size="sm"
          type="button"
          (click)="store.showAll()"
        >
          {{ t.showAll }}
        </button>
      } @else {
        <p class="none">{{ t.nothing }}</p>
      }
    </section>
  `,
  styleUrl: './calendar-day.scss',
})
export class CalendarDay {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  protected readonly keyOf = keyOf;

  readonly day = input.required<string>();
  /** Narrow, one of seven side by side. */
  readonly column = input(false);
  readonly opened = output<CalendarItem>();
  readonly add = output<string>();

  protected readonly id = computed(() => `calendar-day-${this.day()}`);
  protected readonly items = computed(() =>
    itemsOn(this.store.items(), this.day()),
  );
  /** There is something, and the filters hide all of it. */
  protected readonly hiddenHere = computed(() =>
    itemsOn(this.store.all(), this.day()).some(
      (i) => this.store.hidden().has(i.type) && !i.cancelled,
    ),
  );
  /** Everyone due, whatever the filters show. */
  protected readonly expected = computed(() =>
    peopleOn(this.store.all(), this.day()),
  );
  protected readonly opening = computed(() =>
    this.i18n.opening(this.day(), this.store.hours()),
  );
  protected readonly closed = computed(() =>
    isClosedOn(this.day(), this.store.hours()),
  );
}
