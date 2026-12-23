import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  model,
  output,
  signal,
} from '@angular/core';
import { isRtl } from '../direction';
import {
  dayGap,
  layoutWeek,
  monthDays,
  type MonthItem,
  type MonthWeek,
  shiftDay,
  shiftMonth,
  weekStart,
} from './month-layout';

/** An item let go of on another day: where it would now begin. */
export interface MonthMove {
  readonly id: string;
  readonly day: string;
}

/**
 * A month of days with what happens on them: bars across the days they
 * last, one under another, and "+2" for what doesn't fit.
 *
 * Give it room (36rem) and it shows names; on a phone the same bars become thin
 * coloured lines, and the page lists the chosen day under it.
 *
 * Each day is a button. The arrow keys move between days (mirrored in
 * Arabic), Home and End go to the week's ends, Page Up and Page Down to the
 * month before and after, with Shift to the year. The bars are for the
 * mouse: a screen reader gets them from the day's name (`dayLabel`), and
 * the page must list a day's items when it is chosen, so nothing is only
 * reachable with a pointer.
 *
 * Dragging a bar only asks (`moved`): the page decides, and should ask
 * first when people are expecting that day.
 */
@Component({
  selector: 'ah-month-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './month-grid.html',
  styleUrl: './month-grid.scss',
  host: {
    class: 'ah-month-grid',
    '[style.--lanes]': 'lanes()',
    '[class.is-dragging]': 'dragging() !== null',
    '(click)': 'onClick($event)',
    '(dragstart)': 'onDragStart($event)',
    '(dragover)': 'onDragOver($event)',
    '(dragleave)': 'over.set(null)',
    '(drop)': 'onDrop($event)',
    '(dragend)': 'endDrag()',
  },
})
export class MonthGrid {
  /** `YYYY-MM`. Changes when the keyboard leaves the month. */
  readonly month = model.required<string>();
  /** The day chosen, `YYYY-MM-DD`. */
  readonly selected = model<string | null>(null);
  readonly items = input<readonly MonthItem[]>([]);
  readonly today = input<string | null>(null);
  /** The grid's name: "December 2026". */
  readonly label = input.required<string>();
  /** For the names of the days: "fr-FR". */
  readonly locale = input('en-GB');
  /**
   * What a day is called, with what is on it. Say the day as people do
   * ("Saturday 2 January"): its number is what is seen, so it must be in
   * its name. Null: the date in `locale`, and the labels.
   */
  readonly dayLabel = input<
    ((day: string, items: readonly MonthItem[]) => string) | null
  >(null);
  readonly moreLabel = input<(count: number) => string>((count) => `+${count}`);
  /** Days to shade, as when the place is closed. */
  readonly shaded = input<ReadonlySet<string>>(new Set());
  /** Bars a day shows before "+2". */
  readonly lanes = input(3);
  /** 1 is Monday, 0 is Sunday. */
  readonly startsOn = input(1);

  readonly itemChosen = output<string>();
  readonly moved = output<MonthMove>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly dragging = signal<{
    readonly item: MonthItem;
    /** Which of its days was taken hold of. */
    readonly grabbed: number;
  } | null>(null);
  protected readonly over = signal<string | null>(null);

  private readonly grid = computed(() =>
    monthDays(this.month(), this.startsOn()),
  );
  protected readonly weeks = computed<readonly MonthWeek[]>(() =>
    this.grid().map((days) => layoutWeek(this.items(), days, this.lanes())),
  );
  protected readonly weekdays = computed(() => {
    const names = (weekday: 'long' | 'short' | 'narrow') =>
      new Intl.DateTimeFormat(this.locale(), { weekday, timeZone: 'UTC' });
    return (this.grid()[0] ?? []).map((day) => {
      const at = new Date(`${day}T00:00:00Z`);
      return {
        day,
        long: names('long').format(at),
        short: names('short').format(at),
        narrow: names('narrow').format(at),
      };
    });
  });
  private readonly dates = computed(
    () =>
      new Intl.DateTimeFormat(this.locale(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }),
  );
  private readonly numbers = computed(
    () => new Intl.NumberFormat(this.locale(), { useGrouping: false }),
  );

  /** The one day in the tab order: the chosen one, today, or the first. */
  protected readonly tabStop = linkedSignal<string>(() => {
    const month = this.month();
    const inside = (d: string | null) => (d?.startsWith(month) ? d : null);
    return inside(this.selected()) ?? inside(this.today()) ?? `${month}-01`;
  });

  protected number(day: string): string {
    return this.numbers().format(Number(day.slice(8)));
  }

  protected isOutside(day: string): boolean {
    return !day.startsWith(this.month());
  }

  protected nameOf(day: string): string {
    const items = this.items()
      .filter((i) => i.start <= day && i.end >= day)
      .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
    const own = this.dayLabel();
    if (own) return own(day, items);
    const date = this.dates().format(new Date(`${day}T00:00:00Z`));
    return items.length
      ? `${date}: ${items.map((i) => i.label).join(', ')}`
      : date;
  }

  protected choose(day: string): void {
    this.tabStop.set(day);
    this.selected.set(day);
    if (this.isOutside(day)) this.goTo(day);
  }

  protected onKey(event: KeyboardEvent, day: string): void {
    const forward = isRtl(this.host.nativeElement) ? -1 : 1;
    const week = weekStart(day, this.startsOn());
    const to: Readonly<Record<string, () => string>> = {
      ArrowRight: () => shiftDay(day, forward),
      ArrowLeft: () => shiftDay(day, -forward),
      ArrowDown: () => shiftDay(day, 7),
      ArrowUp: () => shiftDay(day, -7),
      Home: () => week,
      End: () => shiftDay(week, 6),
      PageDown: () => shiftMonth(day, event.shiftKey ? 12 : 1),
      PageUp: () => shiftMonth(day, event.shiftKey ? -12 : -1),
    };
    const next = to[event.key]?.();
    if (!next || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    this.goTo(next);
  }

  // ------------------------------------------------------------- pointer --

  protected onClick(event: MouseEvent): void {
    const id = this.itemAt(event);
    if (id) this.itemChosen.emit(id);
  }

  protected onDragStart(event: DragEvent): void {
    const bar = (event.target as HTMLElement).closest?.<HTMLElement>(
      '[data-item]',
    );
    const item = this.items().find((i) => i.id === bar?.dataset['item']);
    if (!bar || !item?.movable) {
      event.preventDefault();
      return;
    }
    event.dataTransfer?.setData('text/plain', item.id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    // Taking hold of a camp by its second day keeps the second day there.
    const box = bar.getBoundingClientRect();
    const span = Number(bar.dataset['span']) || 1;
    const along = isRtl(this.host.nativeElement)
      ? box.right - event.clientX
      : event.clientX - box.left;
    const column = Math.min(
      span - 1,
      Math.max(0, Math.floor((along / (box.width || 1)) * span)),
    );
    const grabbed =
      dayGap(item.start, bar.dataset['from'] ?? item.start) + column;
    // After the browser has taken its picture of the bar: from here the
    // bars let the pointer through to the days under them.
    setTimeout(() => this.dragging.set({ item, grabbed }));
  }

  protected onDragOver(event: DragEvent): void {
    if (!this.dragging()) return;
    const day = this.dayAt(event);
    this.over.set(day);
    if (day) event.preventDefault();
  }

  protected onDrop(event: DragEvent): void {
    const drag = this.dragging();
    const day = this.dayAt(event);
    this.endDrag();
    if (!drag || !day) return;
    event.preventDefault();
    const start = shiftDay(day, -drag.grabbed);
    if (start !== drag.item.start) {
      this.moved.emit({ id: drag.item.id, day: start });
    }
  }

  protected endDrag(): void {
    this.dragging.set(null);
    this.over.set(null);
  }

  private itemAt(event: Event): string | null {
    return (
      (event.target as HTMLElement).closest?.<HTMLElement>('[data-item]')
        ?.dataset['item'] ?? null
    );
  }

  private dayAt(event: Event): string | null {
    return (
      (event.target as HTMLElement).closest?.<HTMLElement>('[data-day]')
        ?.dataset['day'] ?? null
    );
  }

  /** Focus on a day, in another month if need be. */
  private goTo(day: string): void {
    const month = day.slice(0, 7);
    if (month !== this.month()) this.month.set(month);
    this.tabStop.set(day);
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>(`[data-day="${day}"]`)
          ?.focus(),
      { injector: this.injector },
    );
  }
}
