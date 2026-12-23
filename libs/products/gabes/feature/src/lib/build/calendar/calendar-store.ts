import {
  computed,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import {
  type CalendarRemote,
  DemoCalendar,
  remoteErrorKind,
  type RemoteErrorKind,
  SupabaseCalendar,
} from '@ah/products/gabes/data-access';
import {
  CALENDAR_TYPES,
  type CalendarItem,
  type CalendarType,
  keyOf,
  type ParkCalendar,
  parkDay,
  toLookAt,
} from '@ah/products/gabes/domain';
import { shiftMonth } from '@ah/ui';
import { ParkClient } from '../../park/park-client';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { CAMP_REMOTE } from '../camps/camp-store';
import { COURSE_REMOTE } from '../courses/course-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';

export const CALENDAR_REMOTE = new InjectionToken<CalendarRemote>(
  'CALENDAR_REMOTE',
  {
    providedIn: 'root',
    factory: () => {
      const client = inject(ParkClient);
      return client.enabled
        ? new SupabaseCalendar(() => client.get())
        : new DemoCalendar({
            park: inject(PARK_REMOTE),
            site: inject(SITE_ADMIN),
            camps: inject(CAMP_REMOTE),
            courses: inject(COURSE_REMOTE),
          });
    },
  },
);

/** One month as the server last gave it. */
interface Month {
  readonly items: readonly CalendarItem[];
  readonly week: ParkCalendar['week'];
  readonly exceptions: ParkCalendar['exceptions'];
  /** When it was read. */
  readonly at: number;
  /** Something changed since: read it again when it is looked at. */
  readonly stale?: boolean;
}

const HIDDEN = 'gabes-calendar-hidden';
const CANCELLED = 'gabes-calendar-cancelled';
/** Older than this, a month on screen is asked for again, quietly. */
const FRESH_MS = 60_000;
/** The server gives at most five months at once. */
const MOST_MONTHS = 5;

function read<T>(key: string, base: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? base;
  } catch {
    return base;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not remembered: it starts with everything shown next time.
  }
}

/** The months from one day to another, `YYYY-MM`. */
export function monthsIn(from: string, to: string): string[] {
  const out: string[] = [];
  const last = to.slice(0, 7);
  for (let d = `${from.slice(0, 7)}-01`; d.slice(0, 7) <= last;) {
    out.push(d.slice(0, 7));
    d = shiftMonth(d, 1);
  }
  return out;
}

const monthsOf = (days: readonly string[]): string[] => {
  const sorted = [...days].sort();
  const [first, second] = [days[0], days[1]];
  const span = first && second ? monthsIn(first, second) : [];
  return [...new Set([...span, ...sorted.map((d) => d.slice(0, 7))])];
};

/** Months in runs the server gives in one answer. */
function together(months: readonly string[]): string[][] {
  const runs: string[][] = [];
  for (const m of months) {
    const run = runs.at(-1);
    const first = run?.[0];
    if (
      run &&
      first &&
      monthsIn(`${first}-01`, `${m}-01`).length <= MOST_MONTHS
    ) {
      run.push(m);
    } else runs.push([m]);
  }
  return runs;
}

/** Why a change was refused, as the calendar says it. */
export type CalendarProblem =
  'offline' | 'not-allowed' | 'past' | 'begun' | 'gone' | 'failed';

export function problemOf(error: unknown): CalendarProblem {
  const kind = remoteErrorKind(error);
  if (kind === 'offline') return 'offline';
  const text = String((error as Error | null)?.message ?? error);
  if (/past-day/.test(text)) return 'past';
  if (/has-begun/.test(text)) return 'begun';
  if (/not-there/.test(text)) return 'gone';
  if (kind === 'auth' || /not-allowed|row-level|permission/i.test(text)) {
    return 'not-allowed';
  }
  return 'failed';
}

/**
 * What the calendar shows (ADR-0051). Months stay in memory once seen, so
 * going back and forth is instant; each is asked for again quietly when it
 * is looked at after a minute. With no signal, what was seen stays, and
 * the page says from when.
 */
@Injectable({ providedIn: 'root' })
export class CalendarStore {
  readonly remote = inject(CALENDAR_REMOTE);

  private readonly months = signal<ReadonlyMap<string, Month>>(new Map());
  /** The last request for each month: an older answer never wins. */
  private readonly asked = new Map<string, number>();
  private sequence = 0;
  private readonly waiting = signal(0);

  /** Months asked for and not answered yet: not asked for twice. */
  private readonly reading = new Set<string>();
  private readonly shown = signal<readonly string[]>([]);

  readonly loading = computed(() => this.waiting() > 0);
  /** A change on its way. */
  readonly busy = signal(false);
  /** Why the last change was refused. */
  readonly problem = signal<CalendarProblem | null>(null);
  /** Why the last read failed; null once one worked. */
  readonly failure = signal<RemoteErrorKind | null>(null);
  readonly today = signal(parkDay(new Date()));

  readonly hidden = signal<ReadonlySet<CalendarType>>(
    new Set(
      read<CalendarType[]>(HIDDEN, []).filter((t) =>
        CALENDAR_TYPES.includes(t),
      ),
    ),
  );
  readonly withCancelled = signal(read(CANCELLED, false));

  /** Everything read so far, each item once. */
  readonly all = computed(() => {
    const out = new Map<string, CalendarItem>();
    // Oldest first, so what was read last is what shows.
    for (const m of [...this.months().values()].sort((a, b) => a.at - b.at)) {
      for (const i of m.items) out.set(keyOf(i), i);
    }
    return [...out.values()];
  });
  /** The same, through the filters. */
  readonly items = computed(() =>
    this.all().filter(
      (i) =>
        !this.hidden().has(i.type) && (this.withCancelled() || !i.cancelled),
    ),
  );
  /** What needs someone, the soonest first: at the top of the calendar, on
   * Today, and counted on the Visitors area. */
  readonly looks = computed(() =>
    toLookAt(
      { from: '', to: '', items: this.all(), ...this.hours() },
      this.today(),
    ),
  );
  readonly hours = computed(() => {
    const months = [...this.months().values()].sort((a, b) => a.at - b.at);
    const exceptions = new Map(
      months.flatMap((m) => m.exceptions).map((x) => [x.day, x]),
    );
    return {
      week: months.at(-1)?.week ?? [],
      exceptions: [...exceptions.values()],
    };
  });

  /** Whether every day from one to another has been read. */
  has(from: string, to = from): boolean {
    const months = this.months();
    return monthsIn(from, to).every((m) => months.has(m));
  }

  /** When the oldest of these days was read; null: not all have been. */
  readAt(from: string, to = from): number | null {
    const months = this.months();
    const at = monthsIn(from, to).map((m) => months.get(m)?.at ?? null);
    return at.includes(null) ? null : Math.min(...(at as number[]));
  }

  /**
   * These days are looked at: reads the months not known yet, or known for
   * over a minute. `fresh` reads them whatever their age (after a change).
   */
  async need(from: string, to = from, fresh = false): Promise<void> {
    this.today.set(parkDay(new Date()));
    const now = Date.now();
    const known = this.months();
    const missing = monthsIn(from, to).filter((m) => {
      if (fresh) return true;
      if (this.reading.has(m)) return false;
      const month = known.get(m);
      return !month || month.stale || now - month.at > FRESH_MS;
    });
    await Promise.all(together(missing).map((months) => this.read(months)));
  }

  /**
   * After a change: what is on screen again now, the rest when it is next
   * looked at. `also` is a day the change touched, on screen or not.
   */
  async refresh(also: string | null = null): Promise<void> {
    const shown = this.shown();
    const days = also ? [...shown, also] : shown;
    const keep = new Set(monthsOf(days));
    // The change may have moved something out of a month not on screen.
    this.months.update((all) => {
      const next = new Map(all);
      for (const [m, month] of all) {
        if (!keep.has(m)) next.set(m, { ...month, stale: true });
      }
      return next;
    });
    await Promise.all(
      together([...keep].sort()).map((months) => this.read(months)),
    );
  }

  /**
   * The calendar is opened: what is known shows at once, and all of it is
   * read again when looked at. A film saved on its own page a moment ago
   * must be there on the way back.
   */
  opened(): void {
    this.months.update(
      (all) => new Map([...all].map(([m, v]) => [m, { ...v, stale: true }])),
    );
  }

  /** Reads far enough ahead to know what needs someone. */
  async look(): Promise<void> {
    const today = parkDay(new Date());
    await this.need(today, shiftMonth(today, MOST_MONTHS - 1));
  }

  /** The days on screen, first and last: what a change reads again. */
  show(from: string, to: string): void {
    this.shown.set([from, to]);
  }

  /**
   * A change, then the calendar as it now is. False when it was refused,
   * and `problem` says why; the calendar is read again then too when
   * someone else had changed the item first.
   */
  async run(
    work: () => Promise<unknown>,
    also: string | null = null,
  ): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.problem.set(null);
    try {
      await work();
      await this.refresh(also);
      return true;
    } catch (error) {
      const why = problemOf(error);
      this.problem.set(why);
      if (why === 'gone' || why === 'begun') await this.refresh();
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  itemOf(key: string): CalendarItem | null {
    return this.all().find((i) => keyOf(i) === key) ?? null;
  }

  toggle(type: CalendarType): void {
    this.hidden.update((h) => {
      const next = new Set(h);
      if (!next.delete(type)) next.add(type);
      return next;
    });
    write(HIDDEN, [...this.hidden()]);
  }

  showAll(): void {
    this.hidden.set(new Set());
    write(HIDDEN, []);
  }

  setCancelled(on: boolean): void {
    this.withCancelled.set(on);
    write(CANCELLED, on);
  }

  private async read(months: readonly string[]): Promise<void> {
    const first = months[0];
    const last = months.at(-1);
    if (!first || !last) return;
    const mine = ++this.sequence;
    // From the first to the last: the ones between come along.
    const span = monthsIn(`${first}-01`, `${last}-01`);
    for (const m of span) {
      this.asked.set(m, mine);
      this.reading.add(m);
    }
    this.waiting.update((n) => n + 1);
    try {
      const from = `${first}-01`;
      const to = lastDay(last);
      const calendar = await this.remote.load(from, to);
      const at = Date.now();
      this.failure.set(null);
      this.months.update((all) => {
        const next = new Map(all);
        for (const m of span) {
          if (this.asked.get(m) !== mine) continue;
          next.set(m, {
            items: calendar.items.filter(
              (i) => i.from <= lastDay(m) && i.to >= `${m}-01`,
            ),
            week: calendar.week,
            exceptions: calendar.exceptions.filter((x) => x.day.startsWith(m)),
            at,
          });
        }
        // What moved, or went, must not live on in a month read before.
        const now = new Set(calendar.items.map(keyOf));
        for (const [m, month] of next) {
          if (span.includes(m)) continue;
          const items = month.items.filter(
            (i) => i.from > to || i.to < from || now.has(keyOf(i)),
          );
          if (items.length !== month.items.length) {
            next.set(m, { ...month, items });
          }
        }
        return next;
      });
    } catch (error) {
      this.failure.set(remoteErrorKind(error));
    } finally {
      for (const m of span) {
        if (this.asked.get(m) === mine) this.reading.delete(m);
      }
      this.waiting.update((n) => n - 1);
    }
  }
}

function lastDay(month: string): string {
  const next = shiftMonth(`${month}-01`, 1);
  return new Date(Date.parse(`${next}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
}
