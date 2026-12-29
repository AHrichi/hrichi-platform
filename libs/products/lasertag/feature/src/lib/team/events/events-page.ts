import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  FIRST_VENUE_BOOKING,
  localDay,
  type TeamEventView,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhFoldSection } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { copyText } from '../../ui/copy-text';
import { ArenaWords } from '../arena/arena-words';
import { TeamI18n } from '../team-i18n';
import { EventDesk } from './event-desk';
import { EveningMoney } from './evening-money';

/**
 * Every evening in the arena (ADR-0070): what comes next, who will hear
 * about it, what was, and whether an evening like these pays.
 */
@Component({
  selector: 'lt-events-page',
  imports: [
    AhAlert,
    AhButton,
    AhFoldSection,
    EveningMoney,
    NgTemplateOutlet,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './events-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './events-page.scss',
  ],
})
export class EventsPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly arena = inject(ArenaWords);
  protected readonly venue = inject(VenueDesk);
  protected readonly desk = inject(EventDesk);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);

  protected readonly copied = signal(false);
  protected readonly rows = computed(() => {
    const now = Date.now();
    const events = this.desk.view()?.events ?? [];
    const isPast = (e: TeamEventView) => Date.parse(e.end) <= now;
    const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
    return {
      ahead: sorted.filter((e) => !isPast(e)).map((e) => this.row(e, false)),
      past: sorted
        .filter(isPast)
        .reverse()
        .map((e) => this.row(e, true)),
    };
  });

  constructor() {
    void this.desk.load();
  }

  private row(event: TeamEventView, past: boolean) {
    const t = this.team.t().events;
    const day = localDay(new Date(event.start), FIRST_VENUE_BOOKING);
    return {
      id: event.id,
      title: event.title,
      place: event.place,
      when: `${this.i18n.day(day)}, ${this.i18n.venueTime(event.start)}`,
      kind: t.kinds[event.kind],
      status: event.status,
      state:
        past && event.status === 'announced'
          ? t.over
          : t.statuses[event.status],
      going:
        event.status === 'announced'
          ? t.going(this.i18n.num(event.going), this.i18n.num(event.places))
          : null,
    };
  }

  /** Opened at first when a link asks for it. */
  protected starts(section: string): boolean {
    return this.fragment() === section;
  }

  protected async copy(text: string): Promise<void> {
    this.copied.set(await copyText(text));
  }
}
