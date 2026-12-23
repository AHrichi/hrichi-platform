import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import {
  addDays,
  daysBetween,
  draftOfEvent,
  isDate,
  MAX_EVENT_NOTE,
  MAX_EVENT_PLACE,
  MAX_EVENT_REPEAT,
  MAX_EVENT_TITLE,
  MAX_PLAN_AHEAD,
  PARK_EVENT_KINDS,
  type ParkEventDraft,
  type ParkEventKind,
  type ParkEventProblem,
  parkEventProblems,
  parkEvents,
  type PlannedEvent,
} from '@ah/products/gabes/domain';
import { AhButton, AhStepper, AhSwitch } from '@ah/ui';
import { CalendarI18n } from './calendar-i18n';
import { CalendarStore } from './calendar-store';
import { focusFirstProblem } from './focus-problem';

/** What is wrong with the days, said under both of them. */
const DAYS: readonly ParkEventProblem[] = [
  'bad-day',
  'too-far',
  'ends-first',
  'too-long',
];
const TIMES: readonly ParkEventProblem[] = ['bad-time', 'time-order'];

/**
 * The team's own event, new or changed: a concert, a private party, works,
 * a training day. All day or at an hour, over several days, or repeated
 * every week, where each one is then its own.
 */
@Component({
  selector: 'ga-calendar-event',
  imports: [AhButton, AhStepper, AhSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-event.html',
  styleUrls: ['../build.scss', './calendar-forms.scss'],
})
export class CalendarEvent {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly day = input.required<string>();
  /** The event to change; null adds one. */
  readonly event = input<PlannedEvent | null>(null);
  readonly saved = output<string>();
  readonly closed = output<void>();

  protected readonly max = {
    MAX_EVENT_TITLE,
    MAX_EVENT_PLACE,
    MAX_EVENT_NOTE,
    MAX_EVENT_REPEAT,
  };
  protected readonly kinds = PARK_EVENT_KINDS;
  private readonly tried = signal(false);
  protected readonly draft = linkedSignal<ParkEventDraft>(() =>
    draftOfEvent(this.day(), this.event()),
  );
  protected readonly latest = computed(() =>
    addDays(this.store.today(), MAX_PLAN_AHEAD),
  );
  protected readonly problems = computed(() =>
    this.tried() ? parkEventProblems(this.draft(), this.store.today()) : [],
  );
  protected readonly dayProblems = computed(() =>
    this.problems().filter((p) => DAYS.includes(p)),
  );
  protected readonly timeProblems = computed(() =>
    this.problems().filter((p) => TIMES.includes(p)),
  );
  /** "5 in all, the last on Saturday 30 January." */
  protected readonly repeats = computed(() => {
    const t = this.i18n.t().event;
    const d = this.draft();
    if (!d.repeat || !isDate(d.from) || !isDate(d.to)) return t.once;
    const all = parkEvents(d);
    const last = all.at(-1)?.from ?? d.from;
    return t.repeatHint(
      this.i18n.num(all.length),
      this.i18n.dayInside(last, this.store.today()),
    );
  });

  protected patch(change: Partial<ParkEventDraft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  /** The last day follows the first, as many days after it as before. */
  protected setFrom(event: Event): void {
    const from = this.value(event);
    const d = this.draft();
    const length =
      isDate(d.from) && isDate(d.to) ? daysBetween(d.from, d.to) : 0;
    this.patch({
      from,
      to: isDate(from) ? addDays(from, Math.max(0, length)) : d.to,
    });
  }

  protected setKind(event: Event): void {
    this.patch({ kind: this.value(event) as ParkEventKind });
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected has(p: ParkEventProblem): boolean {
    return this.problems().includes(p);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    if (this.problems().length) {
      focusFirstProblem(this.host.nativeElement);
      return;
    }
    const events = parkEvents(this.draft());
    const [first] = events;
    if (!first) return;
    const old = this.event();
    const { remote } = this.store;
    const done = await this.store.run(
      () => (old ? remote.saveEvent(old.id, first) : remote.addEvents(events)),
      first.from,
    );
    if (done) this.saved.emit(first.from);
  }
}
