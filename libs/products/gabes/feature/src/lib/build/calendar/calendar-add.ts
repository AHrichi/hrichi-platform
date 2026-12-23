import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ParkSession } from '../../park/park-session';
import { BuildIcon } from '../shared/build-icon';
import { CalendarI18n, TONES } from './calendar-i18n';
import { CalendarStore } from './calendar-store';

/**
 * What to put on a day. A movie night and a camp open their own forms with
 * the day filled in, and come back here; the other two are written on the
 * spot. Only what this person may plan is offered.
 */
@Component({
  selector: 'ga-calendar-add',
  imports: [BuildIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().adding;
    <div class="sheet">
      <p>{{ t.on(i18n.dayInside(day(), store.today())) }}</p>
      <ul class="choices">
        <li>
          <button
            type="button"
            class="choice"
            [attr.data-tone]="tones.visit"
            (click)="chosen.emit('visit')"
          >
            <ga-icon name="requests" />
            <strong>{{ t.visit.name }}</strong>
            <span class="hint">{{ t.visit.hint }}</span>
          </button>
        </li>
        @if (session.can('screenings.manage')) {
          <li>
            <a
              class="choice"
              routerLink="/screenings"
              [queryParams]="{ new: day(), back: day() }"
              [attr.data-tone]="tones.film"
            >
              <ga-icon name="screenings" />
              <strong>{{ t.film.name }}</strong>
              <span class="hint">{{ t.film.hint }}</span>
            </a>
          </li>
        }
        @if (session.can('camps.manage')) {
          <li>
            <a
              class="choice"
              routerLink="/camps"
              [queryParams]="{ new: day(), back: day() }"
              [attr.data-tone]="tones.camp"
            >
              <ga-icon name="camps" />
              <strong>{{ t.camp.name }}</strong>
              <span class="hint">{{ t.camp.hint }}</span>
            </a>
          </li>
        }
        @if (session.can('courses.manage')) {
          <li>
            <a
              class="choice"
              routerLink="/courses"
              [queryParams]="{ new: day(), back: day() }"
              [attr.data-tone]="tones.course"
            >
              <ga-icon name="courses" />
              <strong>{{ t.course.name }}</strong>
              <span class="hint">{{ t.course.hint }}</span>
            </a>
          </li>
        }
        <li>
          <button
            type="button"
            class="choice"
            [attr.data-tone]="tones.event"
            (click)="chosen.emit('event')"
          >
            <ga-icon name="calendar" />
            <strong>{{ t.event.name }}</strong>
            <span class="hint">{{ t.event.hint }}</span>
          </button>
        </li>
      </ul>
    </div>
  `,
  styleUrls: ['../build.scss', './calendar-forms.scss'],
})
export class CalendarAdd {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  protected readonly session = inject(ParkSession);
  protected readonly tones = TONES;

  readonly day = input.required<string>();
  readonly chosen = output<'visit' | 'event'>();
}
