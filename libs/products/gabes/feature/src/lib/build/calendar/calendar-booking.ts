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
  isDate,
  MAX_PLAN_AHEAD,
  type TeamBookingDraft,
  teamBookingInput,
  type TeamBookingProblem,
  teamBookingProblems,
} from '@ah/products/gabes/domain';
import {
  type DaySlot,
  type Lang,
  MAX_NAME,
  MAX_NOTE,
  MAX_PEOPLE,
  MAX_REQUEST_ACTIVITIES,
  VISIT_KINDS,
  type VisitKind,
} from '@ah/products/gabes/domain/site';
import { AhButton, AhFilterChips, AhSegmentedControl, AhStepper } from '@ah/ui';
import { WebsiteI18n } from '../website/website-i18n';
import { CalendarActivities } from './calendar-activities';
import { CalendarI18n } from './calendar-i18n';
import { CalendarStore } from './calendar-store';
import { focusFirstProblem } from './focus-problem';

/**
 * Someone called, or wrote on WhatsApp: their booking, written down by the
 * team and confirmed at once. The hour is there to agree on, never asked
 * for; the phone may come later.
 */
@Component({
  selector: 'ga-calendar-booking',
  imports: [AhButton, AhFilterChips, AhSegmentedControl, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-booking.html',
  styleUrls: ['../build.scss', './calendar-forms.scss'],
})
export class CalendarBooking {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  protected readonly activities = inject(CalendarActivities);
  private readonly website = inject(WebsiteI18n);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly day = input.required<string>();
  readonly saved = output<string>();
  readonly closed = output<void>();

  protected readonly max = { MAX_NAME, MAX_NOTE, MAX_PEOPLE };
  private readonly tried = signal(false);
  protected readonly draft = linkedSignal<TeamBookingDraft>(() => ({
    kind: 'family',
    day: this.day(),
    slot: 'any',
    at: '',
    people: 2,
    name: '',
    phone: '',
    activities: [],
    note: '',
    lang: this.i18n.lang(),
  }));

  protected readonly latest = computed(() =>
    addDays(this.store.today(), MAX_PLAN_AHEAD),
  );
  protected readonly kinds = VISIT_KINDS;
  protected readonly slots = computed(() =>
    (['any', 'morning', 'afternoon', 'evening'] as const).map((value) => ({
      value: value as DaySlot,
      label: this.i18n.t().slots[value],
    })),
  );
  protected readonly langs = computed(() =>
    (['ar', 'fr', 'en'] as const).map((value) => ({
      value: value as Lang,
      label: this.website.t().langs[value],
    })),
  );
  protected readonly opening = computed(() =>
    isDate(this.draft().day)
      ? this.i18n.opening(this.draft().day, this.store.hours())
      : '',
  );
  protected readonly problems = computed(() =>
    this.tried() ? teamBookingProblems(this.draft(), this.store.today()) : [],
  );

  constructor() {
    this.activities.load();
  }

  protected patch(change: Partial<TeamBookingDraft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected setActivities(activities: readonly string[]): void {
    this.patch({ activities: activities.slice(0, MAX_REQUEST_ACTIVITIES) });
  }

  protected setKind(event: Event): void {
    this.patch({ kind: this.value(event) as VisitKind });
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected has(p: TeamBookingProblem): boolean {
    return this.problems().includes(p);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    if (this.problems().length) {
      focusFirstProblem(this.host.nativeElement);
      return;
    }
    const booking = teamBookingInput(this.draft());
    const done = await this.store.run(
      () => this.store.remote.addBooking(booking),
      booking.day,
    );
    if (done) this.saved.emit(booking.day);
  }
}
