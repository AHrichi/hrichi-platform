import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
  type Channel,
  CHANNELS,
  formatDay,
  jobOdds,
  parseDay,
  plural,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';

export const JOBS_CARDS = [
  ['jobs:applications', false],
  ['jobs:add-an-application', false],
  ['jobs:odds', false],
] as const;

/** Applications sent, how they're going, and the odds of an offer by Gate 4. */
@Component({
  selector: 'st-jobs',
  imports: [AhButton, FoldAll, FoldCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './jobs.html',
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
      justify-content: space-between;
    }

    select {
      min-inline-size: 8em;
      min-block-size: var(--control-height-md);
      padding-inline: var(--space-2);
      border: var(--border-width-hairline) solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
      color: var(--color-text-default);
      font: inherit;
      font-size: var(--font-size-200);
    }

    .offer {
      margin: 0 0 var(--space-3);
    }

    .note {
      margin-block-end: 0;
    }
  `,
})
export class JobsScreen {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly f = F;
  protected readonly cards = JOBS_CARDS;
  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly channels = Object.entries(CHANNELS) as [Channel, string][];

  protected readonly odds = computed(() =>
    jobOdds(this.store.state(), this.store.model()),
  );
  protected readonly sub = computed(() => {
    const o = this.odds();
    return `${plural(o.applications, 'application')} so far against about ${o.target} by today in the plan. Targets: 1 to 2 a week until week 8, then 3 to 4 a week.`;
  });
  protected readonly kpis = computed(() => {
    const o = this.odds();
    return [
      [o.applications, `applications, plan about ${o.target}`],
      [o.interviews, 'interviews'],
      [
        o.applications ? F.pct(o.interviews / o.applications) : '–',
        'your interview rate',
      ],
      [o.offers, o.offers === 1 ? 'offer' : 'offers'],
      [o.referrals, 'via referral'],
    ] as const;
  });
  protected readonly rows = computed(() =>
    [...this.store.state().apps]
      .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0))
      .map((a) => ({
        ...a,
        day: formatDay(parseDay(a.d)),
        channel: CHANNELS[a.ch],
      })),
  );

  protected readonly day = signal<string | null>(null);
  protected readonly company = signal('');
  protected readonly role = signal('');
  protected readonly channel = signal<Channel>('board');
  protected readonly status = signal<ApplicationStatus>('applied');
  protected readonly dayValue = computed(
    () => this.day() ?? this.store.model().todayIso,
  );

  protected add(): void {
    const added = this.actions.addApplication({
      day: this.dayValue(),
      company: this.company(),
      role: this.role(),
      channel: this.channel(),
      status: this.status(),
    });
    if (added) {
      this.company.set('');
      this.role.set('');
    }
  }

  protected setChannel(event: Event): void {
    const value = this.value(event);
    if (value in CHANNELS) this.channel.set(value as Channel);
  }

  protected setStatus(event: Event): void {
    const value = this.value(event);
    const status = APPLICATION_STATUSES.find((s) => s.id === value);
    if (status) this.status.set(status.id);
  }

  protected changeStatus(id: string, event: Event): void {
    const value = this.value(event);
    const status = APPLICATION_STATUSES.find((s) => s.id === value);
    if (status) this.actions.setApplicationStatus(id, status.id);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected readonly summaries = computed(() => ({
    list: `${plural(this.odds().applications, 'application')} logged`,
    odds: `${F.pct(this.odds().chanceWithReferrals)} with referrals`,
  }));
}
