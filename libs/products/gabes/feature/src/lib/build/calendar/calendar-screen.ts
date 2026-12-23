import { Location } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, type ParamMap, Router } from '@angular/router';
import {
  addDays,
  CALENDAR_TYPES,
  type CalendarItem,
  type CalendarType,
  canMove,
  isClosedOn,
  isDate,
  itemsOn,
  keyOf,
  type PlannedEvent,
  toLookAt,
} from '@ah/products/gabes/domain';
import {
  AhButton,
  AhFilterChips,
  AhModal,
  AhMonthGrid,
  type AhMonthItem,
  type AhMonthMove,
  AhSegmentedControl,
  injectReducedMotion,
  isRtl,
  monthDays,
  shiftMonth,
  weekStart,
} from '@ah/ui';
import { ParkSession } from '../../park/park-session';
import { NotificationInvite } from '../notifications/notification-invite';
import { TeamNotifications } from '../notifications/team-notifications';
import { BuildIcon } from '../shared/build-icon';
import { CalendarAdd } from './calendar-add';
import { CalendarBooking } from './calendar-booking';
import { CalendarDay } from './calendar-day';
import { CalendarEvent } from './calendar-event';
import { CalendarI18n, TONES } from './calendar-i18n';
import { CalendarItemLine } from './calendar-item';
import { CalendarMove, type Moved } from './calendar-move';
import { CalendarSheet } from './calendar-sheet';
import { CalendarStore } from './calendar-store';

const VIEWS = ['month', 'week', 'list'] as const;
type View = (typeof VIEWS)[number];
const VIEW_KEY = 'gabes-calendar-view';

/** What is open over the calendar. */
type Sheet =
  | { readonly kind: 'add' | 'visit' | 'event' }
  | { readonly kind: 'item' | 'edit'; readonly key: string }
  | { readonly kind: 'move'; readonly key: string; readonly to: string | null };

/** A change that went through, and how to take it back. */
interface Message {
  readonly text: string;
  readonly undo: (() => Promise<unknown>) | null;
  /** It didn't work: said as a warning, not as done. */
  readonly failed?: boolean;
}

/** How far ahead "to look at" looks, in months from this one. */
const AHEAD = 4;
/** A finger moved this far sideways turns the page. */
const SWIPE = 60;

function savedView(): View {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return VIEWS.find((x) => x === v) ?? 'month';
  } catch {
    return 'month';
  }
}

/**
 * The calendar (ADR-0051): movie nights, bookings, camps, the open day and
 * the team's own events, by month, week or as a list. Anything on it opens
 * where it is, to answer, move or change; anything new is added from the
 * day it is for.
 *
 * The day, the view and what is open are in the address: a link opens the
 * same thing, and the phone's Back closes what is open before it leaves.
 */
@Component({
  selector: 'ga-calendar-screen',
  imports: [
    AhButton,
    AhFilterChips,
    AhModal,
    AhMonthGrid,
    AhSegmentedControl,
    BuildIcon,
    CalendarAdd,
    CalendarBooking,
    CalendarDay,
    CalendarEvent,
    CalendarItemLine,
    CalendarMove,
    CalendarSheet,
    NotificationInvite,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-screen.html',
  styleUrls: ['../build.scss', './calendar-screen.scss'],
  host: { '(document:visibilitychange)': 'onVisible()' },
})
export class CalendarScreen {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  private readonly session = inject(ParkSession);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly arrived = inject(TeamNotifications).arrived;
  private readonly still = injectReducedMotion();
  protected readonly keyOf = keyOf;

  protected readonly view = signal<View>(savedView());
  /** The day chosen: the week, the month and the list follow it. */
  protected readonly day = signal(this.store.today());
  /** The month drawn; the keyboard may leave the chosen day's. */
  protected readonly month = linkedSignal(() => this.day().slice(0, 7));
  protected readonly sheet = signal<Sheet | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly message = signal<Message | null>(null);
  /** The list starts today; the days before are a tap away. */
  protected readonly withEarlier = signal(false);
  /** Our own step back in the history: its address is not news. */
  private leaving = false;
  private touch: { readonly x: number; readonly y: number } | null = null;

  protected readonly views = computed(() =>
    VIEWS.map((value) => ({ value, label: this.i18n.t().views[value] })),
  );
  protected readonly types = computed(() =>
    CALENDAR_TYPES.map((value) => ({
      value: value as CalendarType,
      label: this.i18n.t().types[value],
      tone: TONES[value],
    })),
  );
  protected readonly shownTypes = computed(() =>
    CALENDAR_TYPES.filter((t) => !this.store.hidden().has(t)),
  );
  /** Something called off is on screen, or being shown. */
  protected readonly cancelledHere = computed(() => {
    const [from, to] = this.range();
    return (
      this.store.withCancelled() ||
      this.store.all().some((i) => i.cancelled && i.from <= to && i.to >= from)
    );
  });

  /** The first and last days on screen. */
  protected readonly range = computed<readonly [string, string]>(() => {
    if (this.view() === 'week') {
      const monday = weekStart(this.day());
      return [monday, addDays(monday, 6)];
    }
    const weeks = monthDays(this.month());
    if (this.view() === 'month') {
      return [weeks[0]?.[0] ?? this.day(), weeks.at(-1)?.at(-1) ?? this.day()];
    }
    const first = `${this.month()}-01`;
    return [first, addDays(shiftMonth(first, 1), -1)];
  });
  protected readonly heading = computed(() => {
    const [from, to] = this.range();
    return this.view() === 'week'
      ? this.i18n.range(from, to)
      : this.i18n.month(this.month());
  });
  protected readonly known = computed(() => this.store.has(...this.range()));
  /** "This is how it was at 14:05", when it can't be read again. */
  protected readonly trouble = computed(() => {
    const why = this.store.failure();
    if (!why) return null;
    const t = this.i18n.t();
    const at = this.store.readAt(...this.range());
    if (why !== 'offline') return t.failed;
    return at ? t.offlineSince(this.i18n.clockAt(at)) : t.offline;
  });

  protected readonly looks = computed(() =>
    toLookAt(
      { from: '', to: '', items: this.store.all(), ...this.store.hours() },
      this.store.today(),
    ),
  );

  // --------------------------------------------------------------- month --

  protected readonly bars = computed<readonly AhMonthItem[]>(() =>
    this.store.items().map((i) => ({
      id: keyOf(i),
      start: i.from,
      end: i.to,
      label: i.title,
      time: i.at ?? undefined,
      tone: TONES[i.type],
      tentative: i.type === 'visit' && i.status === 'new',
      cancelled: i.cancelled,
      movable: this.movable(i),
    })),
  );
  protected readonly closedDays = computed<ReadonlySet<string>>(() => {
    const hours = this.store.hours();
    return new Set(
      monthDays(this.month())
        .flat()
        .filter((d) => isClosedOn(d, hours)),
    );
  });
  /** What a day is called: its date, and all that is on it. */
  protected readonly dayName = computed(() => {
    const t = this.i18n.t();
    const today = this.store.today();
    const closed = this.closedDays();
    return (day: string, items: readonly AhMonthItem[]) => {
      const date = this.i18n.day(day, today);
      const name = closed.has(day) ? `${date} (${t.closed})` : date;
      return items.length
        ? t.dayName(
            name,
            this.i18n.num(items.length),
            items
              .map((i) => (i.time ? `${i.time} ${i.label}` : i.label))
              .join(this.i18n.lang() === 'ar' ? '، ' : ', '),
          )
        : t.dayEmpty(name);
    };
  });
  protected readonly moreName = computed(() => {
    const t = this.i18n.t();
    return (n: number) => t.more(this.i18n.num(n));
  });

  // -------------------------------------------------------- week and list --

  protected readonly week = computed(() => {
    const monday = weekStart(this.day());
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  });
  /** The month's days with something on them, and today. */
  protected readonly listed = computed(() => {
    const [from, to] = this.range();
    const today = this.store.today();
    const items = this.store.items();
    const days: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (d === today || itemsOn(items, d).length) days.push(d);
    }
    return days;
  });
  /** Only this month has days to fold away. */
  protected readonly earlier = computed(() => {
    const today = this.store.today();
    return this.month() === today.slice(0, 7)
      ? this.listed().filter((d) => d < today)
      : [];
  });
  protected readonly days = computed(() => {
    const hide = this.withEarlier() ? [] : this.earlier();
    return this.listed().filter((d) => !hide.includes(d));
  });
  protected readonly nothingListed = computed(
    () =>
      this.known() &&
      !this.listed().some((d) => itemsOn(this.store.items(), d).length),
  );

  // --------------------------------------------------------------- sheet --

  /**
   * What the sheet is about. While the calendar is being read again it
   * stays as it last was, so a move to another month doesn't close it.
   */
  protected readonly item = linkedSignal<
    {
      readonly key: string | null;
      readonly found: CalendarItem | null;
      readonly waiting: boolean;
    },
    CalendarItem | null
  >({
    source: () => {
      const s = this.sheet();
      const key = s && 'key' in s ? s.key : null;
      return {
        key,
        found: key ? this.store.itemOf(key) : null,
        waiting: this.store.busy() || this.store.loading(),
      };
    },
    computation: ({ key, found, waiting }, previous) => {
      const last = previous?.value;
      return found ?? (waiting && last && keyOf(last) === key ? last : null);
    },
  });
  protected readonly toChange = computed<PlannedEvent | null>(() => {
    const i = this.item();
    return i?.type === 'event' ? i : null;
  });
  protected readonly open = computed(() => {
    const s = this.sheet();
    return !!s && (!('key' in s) || !!this.item());
  });
  protected readonly dropped = computed(() => {
    const s = this.sheet();
    return s?.kind === 'move' ? s.to : null;
  });
  /** A new thing goes on the chosen day, or today if that has passed. */
  protected readonly newDay = computed(() => {
    const today = this.store.today();
    return this.day() < today ? today : this.day();
  });
  protected readonly sheetTitle = computed(() => {
    const t = this.i18n.t();
    const s = this.sheet();
    const title = this.item()?.title ?? '';
    switch (s?.kind) {
      case 'add':
        return t.adding.title;
      case 'visit':
        return t.booking.title;
      case 'event':
        return t.event.titleNew;
      case 'edit':
        return t.event.titleEdit;
      case 'move':
        return t.move.title(title);
      default:
        return title || t.title;
    }
  });
  protected readonly eyebrow = computed(() => {
    const i = this.item();
    return this.sheet()?.kind === 'item' && i
      ? this.i18n.t().one[i.type]
      : undefined;
  });
  /** A tap beside a form would lose what was typed. */
  protected readonly easyClose = computed(() =>
    ['item', 'add'].includes(this.sheet()?.kind ?? ''),
  );

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((q) => this.follow(q));
    this.store.opened();
    // What is on screen is read, and read again when it has aged.
    effect(() => {
      const [from, to] = this.range();
      untracked(() => {
        this.store.show(from, to);
        void this.store.need(from, to);
      });
    });
    const today = this.store.today();
    void this.store.need(today, shiftMonth(today, AHEAD));
    effect(() => {
      if (this.arrived()) untracked(() => void this.store.refresh());
    });
  }

  /** Back to the app after a while: it may be another day, or have news. */
  protected onVisible(): void {
    if (this.host.nativeElement.ownerDocument.visibilityState === 'visible') {
      void this.store.need(...this.range());
    }
  }

  // ---------------------------------------------------------- the address --

  private follow(q: ParamMap): void {
    const wanted = q.get('open');
    if (this.leaving || (this.sheet() && !wanted)) {
      // Closed, by us or by the phone's Back: the day stays the one on
      // screen, which may have changed while the sheet was open.
      this.leaving = false;
      this.sheet.set(null);
      this.keepAddress();
      return;
    }
    const day = q.get('day');
    if (day && isDate(day)) this.day.set(day);
    const view = VIEWS.find((v) => v === q.get('view'));
    if (view) this.view.set(view);
    if (wanted && !this.sheet()) this.sheet.set(sheetFrom(wanted));
  }

  private address() {
    const s = this.sheet();
    const day = this.day();
    return {
      day: day === this.store.today() ? null : day,
      view: this.view() === savedView() ? null : this.view(),
      open: s ? ('key' in s ? s.key : s.kind) : null,
    };
  }

  /** The address as things now are, without a step in the history. */
  private keepAddress(): void {
    void this.router.navigate([], {
      queryParams: this.address(),
      replaceUrl: true,
      state: { sheet: this.stepped() },
    });
  }

  /** Whether opening the sheet was a step of ours in the history. */
  private stepped(): boolean {
    const state = this.location.getState() as { sheet?: boolean } | null;
    return state?.sheet === true;
  }

  protected openSheet(sheet: Sheet): void {
    const already = !!this.sheet();
    this.store.problem.set(null);
    this.message.set(null);
    this.notice.set(null);
    this.sheet.set(sheet);
    if (already) {
      this.focusSheet();
      return;
    }
    void this.router.navigate([], {
      queryParams: this.address(),
      state: { sheet: true },
    });
  }

  protected closeSheet(): void {
    if (!this.sheet()) return;
    this.sheet.set(null);
    this.notice.set(null);
    this.store.problem.set(null);
    if (this.stepped()) {
      this.leaving = true;
      this.location.back();
    } else {
      this.keepAddress();
    }
  }

  /** The dialog is already open: its new content takes the focus. */
  private focusSheet(): void {
    afterNextRender(
      () => {
        const body = this.host.nativeElement.querySelector('.sheet-body');
        body
          ?.querySelector<HTMLElement>(
            '[data-autofocus], input, select, button, a',
          )
          ?.focus();
      },
      { injector: this.injector },
    );
  }

  // ----------------------------------------------------------- going round --

  protected choose(day: string | null): void {
    if (!day) return;
    this.message.set(null);
    this.day.set(day);
    this.keepAddress();
    this.revealDay();
  }

  protected setView(view: View): void {
    this.view.set(view);
    // The month may have been left behind by the keyboard.
    this.month.set(this.day().slice(0, 7));
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // Not remembered: the month next time.
    }
    this.keepAddress();
  }

  protected step(by: 1 | -1): void {
    const today = this.store.today();
    if (this.view() === 'week') {
      const monday = addDays(weekStart(this.day()), by * 7);
      const inside = today >= monday && today <= addDays(monday, 6);
      this.day.set(inside ? today : monday);
    } else {
      const month = shiftMonth(`${this.month()}-01`, by).slice(0, 7);
      this.day.set(today.startsWith(month) ? today : `${month}-01`);
      this.month.set(month);
    }
    this.withEarlier.set(false);
    this.message.set(null);
    this.keepAddress();
  }

  protected goToday(): void {
    const today = this.store.today();
    this.day.set(today);
    this.month.set(today.slice(0, 7));
    this.keepAddress();
    this.revealDay();
  }

  /** On a phone the day is under the month: brings it into sight. */
  private revealDay(): void {
    afterNextRender(
      () =>
        this.host.nativeElement.querySelector('.beside')?.scrollIntoView?.({
          block: 'nearest',
          behavior: this.still() ? 'auto' : 'smooth',
        }),
      { injector: this.injector },
    );
  }

  protected onTouchStart(event: TouchEvent): void {
    const [t, second] = [event.touches[0], event.touches[1]];
    this.touch = t && !second ? { x: t.clientX, y: t.clientY } : null;
  }

  protected onTouchEnd(event: TouchEvent): void {
    const from = this.touch;
    const t = event.changedTouches[0];
    this.touch = null;
    if (!from || !t) return;
    const x = t.clientX - from.x;
    const y = t.clientY - from.y;
    if (Math.abs(x) < SWIPE || Math.abs(x) < Math.abs(y) * 2) return;
    // The next page comes from the end side: the left one in Arabic.
    const forward = x < 0 !== isRtl(this.host.nativeElement);
    this.step(forward ? 1 : -1);
  }

  protected setTypes(shown: readonly CalendarType[]): void {
    for (const t of CALENDAR_TYPES) {
      if (shown.includes(t) === this.store.hidden().has(t)) {
        this.store.toggle(t);
      }
    }
  }

  // -------------------------------------------------------------- changing --

  private movable(i: CalendarItem): boolean {
    if (!canMove(i, this.store.today())) return false;
    if (i.type === 'film') return this.session.can('screenings.manage');
    if (i.type === 'camp') return this.session.can('camps.manage');
    return true;
  }

  protected openKey(key: string): void {
    const i = this.store.itemOf(key);
    if (
      i &&
      this.view() === 'month' &&
      (this.day() < i.from || this.day() > i.to)
    ) {
      this.day.set(i.from);
    }
    this.openSheet({ kind: 'item', key });
  }

  protected addOn(day: string): void {
    this.day.set(day);
    this.openSheet({ kind: 'add' });
  }

  /** Let go of on another day: asked first, with who is expecting it. */
  protected drop(move: AhMonthMove): void {
    this.openSheet({ kind: 'move', key: move.id, to: move.day });
  }

  protected toMove(): void {
    const i = this.item();
    if (i) this.openSheet({ kind: 'move', key: keyOf(i), to: null });
  }

  protected toEdit(): void {
    const i = this.item();
    if (i) this.openSheet({ kind: 'edit', key: keyOf(i) });
  }

  /** Leaves a step inside the sheet: back to the item it is about. */
  protected toItem(): void {
    const i = this.item();
    if (!i || this.dropped()) this.closeSheet();
    else this.openSheet({ kind: 'item', key: keyOf(i) });
  }

  protected onMoved(moved: Moved): void {
    this.day.set(moved.day);
    if (moved.expecting) {
      this.openSheet({ kind: 'item', key: keyOf(moved.item) });
      this.notice.set(
        this.i18n.t().sheet.movedTell(this.i18n.num(moved.expecting)),
      );
      return;
    }
    this.closeSheet();
    this.message.set({
      text: this.i18n
        .t()
        .moved(
          moved.item.title,
          this.i18n.dayInside(moved.day, this.store.today()),
        ),
      undo: async () => {
        await moved.undo();
        this.day.set(moved.item.from);
      },
    });
  }

  protected async undo(message: Message): Promise<void> {
    const { undo } = message;
    if (!undo) return;
    const done = await this.store.run(undo);
    if (!done) {
      const why = this.store.problem() ?? 'failed';
      this.message.set({
        text: this.i18n.problem(why),
        undo: why === 'offline' || why === 'failed' ? undo : null,
        failed: true,
      });
      return;
    }
    await this.store.refresh(this.day());
    this.keepAddress();
    this.message.set({ text: this.i18n.t().undone, undo: null });
  }

  protected onSaved(day: string, text: string): void {
    this.day.set(day);
    this.closeSheet();
    this.message.set({ text, undo: null });
  }
}

/** `?open=`: an item by its key, or a form by its name. */
function sheetFrom(value: string): Sheet | null {
  if (value === 'add' || value === 'visit' || value === 'event') {
    return { kind: value };
  }
  const [type] = value.split(':');
  return CALENDAR_TYPES.some((t) => t === type)
    ? { kind: 'item', key: value }
    : null;
}
