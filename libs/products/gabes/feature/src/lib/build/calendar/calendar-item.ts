import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type CalendarItem, flagsOf, keyOf } from '@ah/products/gabes/domain';
import { CalendarI18n, TONES } from './calendar-i18n';
import { CalendarStore } from './calendar-store';

/**
 * One thing on the calendar, as a line: its hour, its name, what it is and
 * how many, and what it still needs. A button that opens it, or a link to
 * it from another page (`link`).
 */
@Component({
  selector: 'ga-calendar-item',
  imports: [NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (link()) {
      <a
        class="item"
        routerLink="/calendar"
        [queryParams]="target()"
        [attr.data-tone]="tone()"
        [class.is-tentative]="tentative()"
        [class.is-cancelled]="item().cancelled"
      >
        <ng-container [ngTemplateOutlet]="inside" />
      </a>
    } @else {
      <button
        type="button"
        class="item"
        [attr.data-tone]="tone()"
        [class.is-tentative]="tentative()"
        [class.is-cancelled]="item().cancelled"
        (click)="opened.emit(item())"
      >
        <ng-container [ngTemplateOutlet]="inside" />
      </button>
    }
    <ng-template #inside>
      <span class="when">
        @if (withDay()) {
          <span class="date">{{ i18n.shortDay(item().from) }}</span>
        }
        <span class="hour">{{ i18n.hourOn(item(), day()) }}</span>
      </span>
      <span class="what">
        <strong class="name"
          ><bdi>{{ item().title }}</bdi></strong
        >
        <span class="about">{{ i18n.about(item()) }}</span>
        @if (item().cancelled) {
          <span class="off">{{ cancelledText() }}</span>
        }
        @for (f of flags(); track f) {
          <span class="flag" [class.is-quiet]="f === 'off-site'">{{
            i18n.flag(f)
          }}</span>
        }
      </span>
    </ng-template>
  `,
  styleUrl: './calendar-item.scss',
})
export class CalendarItemLine {
  protected readonly i18n = inject(CalendarI18n);
  private readonly store = inject(CalendarStore);

  readonly item = input.required<CalendarItem>();
  /** The day it is listed under; a camp says which of its days that is. */
  readonly day = input<string | null>(null);
  /** Say the day too, in a list of several. */
  readonly withDay = input(false);
  /** A link to it on the calendar, instead of a button. */
  readonly link = input(false);
  readonly opened = output<CalendarItem>();

  protected readonly tone = computed(() => TONES[this.item().type]);
  protected readonly flags = computed(() =>
    flagsOf(this.item(), this.store.hours(), this.store.today()),
  );
  /** Asked for, and not sure yet. */
  protected readonly tentative = computed(() => {
    const i = this.item();
    return i.type === 'visit' && i.status === 'new';
  });
  protected readonly cancelledText = computed(() => {
    const t = this.i18n.t();
    return this.item().type === 'visit' ? t.statuses.declined : t.isCancelled;
  });
  protected readonly target = computed(() => ({
    day: this.item().from,
    open: keyOf(this.item()),
  }));
}
