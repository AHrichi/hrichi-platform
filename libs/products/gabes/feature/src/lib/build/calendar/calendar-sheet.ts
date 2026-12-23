import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  type CalendarItem,
  canMove,
  flagsOf,
  type PlannedVisit,
} from '@ah/products/gabes/domain';
import {
  dayAndTime,
  type RequestStatus,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { AhBadge, AhButton, AhProgressBar, type BadgeVariant } from '@ah/ui';
import { ParkSession } from '../../park/park-session';
import { CAMP_REMOTE } from '../camps/camp-store';
import { CAMPS_COPY, longDay } from '../camps/camps-i18n';
import { WEBSITE_COPY } from '../website/website-i18n';
import { CalendarActivities } from './calendar-activities';
import { CalendarI18n } from './calendar-i18n';
import { CalendarStore } from './calendar-store';

const STATUS: Readonly<Record<RequestStatus, BadgeVariant>> = {
  new: 'warning',
  confirmed: 'success',
  declined: 'neutral',
  done: 'info',
};

/**
 * One thing on the calendar, opened: when, how many, what it still needs,
 * and what this person may do about it from here. A booking is answered on
 * the spot; a film, a camp and a course open on their own pages.
 */
@Component({
  selector: 'ga-calendar-sheet',
  imports: [AhBadge, AhButton, AhProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-sheet.html',
  styleUrls: ['../build.scss', './calendar-forms.scss'],
})
export class CalendarSheet {
  protected readonly i18n = inject(CalendarI18n);
  protected readonly store = inject(CalendarStore);
  protected readonly session = inject(ParkSession);
  protected readonly activities = inject(CalendarActivities);
  private readonly camps = inject(CAMP_REMOTE);
  private readonly router = inject(Router);

  readonly item = input.required<CalendarItem>();
  /** Said at the top after a change: who to tell. */
  readonly notice = input<string | null>(null);
  readonly move = output<void>();
  readonly edit = output<void>();
  readonly removed = output<void>();

  protected readonly deleting = signal(false);
  protected readonly saved = signal('');
  private readonly serverNote = computed(() => {
    const i = this.item();
    return i.type === 'visit' ? i.staffNote : '';
  });
  /** The note as typed; the server's until then. */
  protected readonly note = linkedSignal(() => this.serverNote());

  protected readonly flags = computed(() =>
    flagsOf(this.item(), this.store.hours(), this.store.today()),
  );
  protected readonly movable = computed(() => {
    const i = this.item();
    if (!canMove(i, this.store.today())) return false;
    if (i.type === 'film') return this.session.can('screenings.manage');
    if (i.type === 'camp') return this.session.can('camps.manage');
    if (i.type === 'course') return this.session.can('courses.manage');
    return true;
  });
  /** The gate opens for the film on its day. */
  protected readonly atGate = computed(() => {
    const i = this.item();
    return (
      i.type === 'film' &&
      !i.cancelled &&
      i.from === this.store.today() &&
      this.session.can('tickets.scan')
    );
  });
  protected readonly camping = computed(
    () => CAMPS_COPY[this.i18n.lang()].request,
  );

  constructor() {
    this.activities.load();
  }

  protected statusTone(s: RequestStatus): BadgeVariant {
    return STATUS[s];
  }

  protected value(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  /** A night was asked for: by its count, or by the activity alone. */
  protected wantsCamp(v: PlannedVisit): boolean {
    return (
      this.session.can('camps.manage') &&
      !v.campId &&
      (v.status === 'new' || v.status === 'confirmed') &&
      (!!v.nights || v.activities.includes('camping'))
    );
  }

  /** WhatsApp, with a message in the visitor's own language. */
  protected reply(v: PlannedVisit): string | null {
    const words = WEBSITE_COPY[v.lang].requests;
    return whatsAppLink(
      v.phone,
      v.status === 'confirmed'
        ? words.replyConfirm(
            v.title,
            dayAndTime(v.lang, longDay(v.lang, v.from), v.at),
          )
        : words.replyAsk(v.title),
    );
  }

  /** The answer, with the note as it is typed. */
  protected async answer(
    v: PlannedVisit,
    status: RequestStatus,
  ): Promise<void> {
    this.saved.set('');
    const done = await this.store.run(() =>
      this.store.remote.changeVisit(v.id, { status, staffNote: this.note() }),
    );
    if (done) this.saved.set(this.i18n.t().sheet.saved);
  }

  /** Confirms the booking with a camp of its own, and opens it. */
  protected async makeCamp(v: PlannedVisit): Promise<void> {
    let id = '';
    const done = await this.store.run(async () => {
      id = await this.camps.fromRequest(v.id, v.title, v.nights ?? 1);
    });
    if (done) await this.router.navigate(['/camps', id]);
  }

  protected async remove(): Promise<void> {
    const { id } = this.item();
    const done = await this.store.run(() => this.store.remote.deleteEvent(id));
    if (done) this.removed.emit();
    else this.deleting.set(false);
  }
}
