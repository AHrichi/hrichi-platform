import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  addDays,
  type CalendarItem,
  isDate,
  itemsOn,
  keyOf,
  MAX_PLAN_AHEAD,
  type ParkEventInput,
  slotOf,
} from '@ah/products/gabes/domain';
import type { DaySlot } from '@ah/products/gabes/domain/site';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { CalendarI18n } from './calendar-i18n';
import { CalendarStore } from './calendar-store';
import { focusFirstProblem } from './focus-problem';

/** Moved: to where, and how to put it back. */
export interface Moved {
  readonly item: CalendarItem;
  readonly day: string;
  /** People who were told the old day. */
  readonly expecting: number;
  readonly undo: () => Promise<unknown>;
}

/**
 * Another day or hour for a film, a camp, an event or a booking, asked
 * before it is done: how many people have booked for the old day, and
 * what else is on the new one. Dragging on the month ends here too.
 */
@Component({
  selector: 'ga-calendar-move',
  imports: [AhButton, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-move.html',
  styleUrls: ['../build.scss', './calendar-forms.scss'],
})
export class CalendarMove {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly keyOf = keyOf;

  readonly item = input.required<CalendarItem>();
  /** The day it was dropped on. */
  readonly to = input<string | null>(null);
  readonly moved = output<Moved>();
  readonly closed = output<void>();

  protected readonly day = linkedSignal(() => this.to() ?? this.item().from);
  protected readonly at = linkedSignal(() => this.item().at ?? '');
  protected readonly slot = linkedSignal<DaySlot>(() => {
    const i = this.item();
    return i.type === 'visit' ? i.slot : 'any';
  });
  private readonly tried = signal(false);

  protected readonly latest = computed(() =>
    addDays(this.store.today(), MAX_PLAN_AHEAD),
  );
  /** An event all day long has no hour to change. */
  protected readonly timed = computed(() => {
    const i = this.item();
    return i.type !== 'event' || i.at !== null;
  });
  protected readonly dayOk = computed(
    () => isDate(this.day()) && this.day() >= this.store.today(),
  );
  protected readonly problem = computed(() => {
    const m = this.i18n.t().move;
    if (this.dayOk() || (!this.tried() && !isDate(this.day()))) return '';
    return isDate(this.day()) ? m.past : m.badDay;
  });
  protected readonly expecting = computed(() => {
    const i = this.item();
    if (i.type === 'event') return 0;
    return i.type === 'visit' && i.status === 'new' ? 0 : i.people;
  });
  protected readonly others = computed(() =>
    itemsOn(this.store.all(), this.day()).filter(
      (o) => !o.cancelled && keyOf(o) !== keyOf(this.item()),
    ),
  );
  protected readonly opening = computed(() =>
    this.i18n.opening(this.day(), this.store.hours()),
  );
  protected readonly slots = computed(() =>
    (['any', 'morning', 'afternoon', 'evening'] as const).map((value) => ({
      value: value as DaySlot,
      label: this.i18n.t().slots[value],
    })),
  );

  constructor() {
    // What else is on the new day, in a month not looked at yet.
    effect(() => {
      const day = this.dayOk() ? this.day() : null;
      if (day) untracked(() => void this.store.need(day));
    });
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    if (!this.dayOk()) {
      focusFirstProblem(this.host.nativeElement);
      return;
    }
    const item = this.item();
    const day = this.day();
    const at = this.at() || null;
    const expecting = day === item.from ? 0 : this.expecting();
    const { remote } = this.store;
    const done = await this.store.run(
      () =>
        item.type === 'visit'
          ? remote.changeVisit(item.id, {
              day,
              at,
              slot: at ? slotOf(at) : this.slot(),
            })
          : remote.move(item, day, at === item.at ? null : at),
      day,
    );
    if (done) {
      this.moved.emit({ item, day, expecting, undo: () => this.putBack(item) });
    }
  }

  /** As it was, hours and length included. */
  private putBack(item: CalendarItem): Promise<unknown> {
    const { remote } = this.store;
    switch (item.type) {
      case 'visit':
        return remote.changeVisit(item.id, {
          day: item.from,
          at: item.at,
          slot: item.slot,
        });
      case 'event':
        return remote.saveEvent(item.id, eventInput(item));
      default:
        return remote.move(item, item.from, item.at);
    }
  }
}

const eventInput = (e: ParkEventInput): ParkEventInput => ({
  title: e.title,
  kind: e.kind,
  from: e.from,
  to: e.to,
  at: e.at,
  until: e.until,
  place: e.place,
  note: e.note,
});
