import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  addDays,
  byClock,
  itemsOn,
  keyOf,
  type PlannedVisit,
} from '@ah/products/gabes/domain';
import { dayAndTime, whatsAppLink } from '@ah/products/gabes/domain/site';
import { AhButton, AhFoldSection } from '@ah/ui';
import { ParkSession } from '../../park/park-session';
import { CoursesWaiting } from '../courses/courses-waiting';
import { CalendarI18n } from './calendar-i18n';
import { CalendarItemLine } from './calendar-item';
import { CalendarStore } from './calendar-store';

/** How far ahead "Coming up" looks, and how much of each list shows. */
const DAYS = 14;
const MOST = 4;

interface Message {
  readonly text: string;
  readonly link?: string | null;
  readonly undo?: PlannedVisit | null;
  readonly failed?: boolean;
}

/**
 * The visitors' part of Today (ADR-0052): who waits for an answer, with the
 * button that gives it; what is on today, with the gate; what comes next.
 * With no signal and nothing read before, it stays away.
 */
@Component({
  selector: 'ga-visitors-today',
  imports: [AhButton, AhFoldSection, CalendarItemLine, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './visitors-today.html',
  styleUrl: './visitors-today.scss',
})
export class VisitorsToday {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  protected readonly session = inject(ParkSession);
  protected readonly keyOf = keyOf;
  protected readonly message = signal<Message | null>(null);

  private readonly until = computed(() => addDays(this.store.today(), DAYS));
  protected readonly known = computed(() =>
    this.store.has(this.store.today(), this.until()),
  );
  protected readonly looks = this.store.looks;
  private readonly courses = inject(CoursesWaiting);
  /** Course requests with no date: on no day of the calendar. */
  protected readonly undated = this.courses.count;
  /** People first: someone waiting for an answer comes before paperwork. */
  protected readonly first = computed(() => {
    const waits = (l: { flags: readonly string[] }) =>
      l.flags[0] === 'answer' ? 0 : 1;
    return [...this.looks()].sort((a, b) => waits(a) - waits(b)).slice(0, MOST);
  });
  protected readonly today = computed(() =>
    itemsOn(this.store.all(), this.store.today()).filter((i) => !i.cancelled),
  );
  protected readonly next = computed(() =>
    this.store
      .all()
      .filter(
        (i) =>
          !i.cancelled && i.from > this.store.today() && i.from <= this.until(),
      )
      .sort((a, b) => a.from.localeCompare(b.from) || byClock(a, b))
      .slice(0, MOST),
  );

  constructor() {
    this.store.opened();
    // What a change made here reads again.
    this.store.show(this.store.today(), this.until());
    void this.store.look();
    void this.courses.look();
  }

  protected async confirm(v: PlannedVisit): Promise<void> {
    this.message.set(null);
    const done = await this.store.run(
      () => this.store.remote.changeVisit(v.id, { status: 'confirmed' }),
      v.from,
    );
    if (!done) {
      this.fail();
      return;
    }
    this.message.set({
      text: this.i18n.t().soon.confirmed(v.title),
      link: await this.reply(v),
      undo: v,
    });
  }

  protected async undo(v: PlannedVisit): Promise<void> {
    const done = await this.store.run(
      () => this.store.remote.changeVisit(v.id, { status: 'new' }),
      v.from,
    );
    if (done) this.message.set({ text: this.i18n.t().soon.undone(v.title) });
    else this.fail();
  }

  private fail(): void {
    this.message.set({
      text: this.i18n.problem(this.store.problem() ?? 'failed'),
      failed: true,
    });
  }

  /**
   * WhatsApp, with the confirmation in the visitor's language. Its words
   * are the website's, a large file Today doesn't need before this.
   */
  private async reply(v: PlannedVisit): Promise<string | null> {
    if (!v.phone) return null;
    const [{ WEBSITE_COPY }, { longDay }] = await Promise.all([
      import('../website/website-i18n'),
      import('../camps/camps-i18n'),
    ]);
    return whatsAppLink(
      v.phone,
      WEBSITE_COPY[v.lang].requests.replyConfirm(
        v.title,
        dayAndTime(v.lang, longDay(v.lang, v.from), v.at),
      ),
    );
  }
}
