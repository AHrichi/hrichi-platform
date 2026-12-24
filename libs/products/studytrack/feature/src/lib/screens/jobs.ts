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
  CHANGE_REACH_AT,
  type Channel,
  CHANNELS,
  COLD_RATE,
  currentTitle,
  formatDay,
  formatWeekday,
  JOB_HOURS,
  type JobOdds,
  jobOdds,
  parseDay,
  PLAN_START,
  plural,
  RATE_AFTER,
  REVIEW_CV_AT,
  searching,
  searchWords,
  type SearchStep,
  titleText,
  weeklyApplications,
  weekOf,
} from '@ah/products/studytrack/domain';
import { RouterLink } from '@angular/router';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';

export const JOBS_CARDS = [
  ['jobs:applications', false],
  ['jobs:next', false],
  ['jobs:add-an-application', false],
  ['jobs:titles', false],
  ['jobs:odds', false],
  ['jobs:hired', false],
] as const;

/** What to do next, for what the numbers say. */
const STEPS: Readonly<
  Record<
    SearchStep,
    { readonly title: string; readonly text: (o: JobOdds) => string }
  >
> = {
  send: {
    title: 'Keep sending',
    text: () =>
      `Too few to judge the CV yet. Review it after ${REVIEW_CV_AT} applications without an interview.`,
  },
  works: {
    title: 'Your CV works, keep the pace',
    text: (o) =>
      `${plural(o.applications, 'application')} brought ${plural(o.interviews, 'interview')}. Keep to the week's number, and note what every interviewer asks: that is what to practise next.`,
  },
  cv: {
    title: 'Review your CV',
    text: (o) =>
      `${o.sinceInterview} applications in a row without an interview. Ask someone who hires to read the CV, put the words of the ads you want first, then go on. Low numbers prove little on their own: at ${Math.round(COLD_RATE * 100)} in 100, even ${CHANGE_REACH_AT} applications bring no interview 3 times in 10.`,
  },
  reach: {
    title: 'Change how you reach companies',
    text: (o) =>
      `${o.sinceInterview} applications in a row without an interview. Rewrite the CV for one title, and begin with a person before you apply: someone in the team, a former colleague, the recruiter named in the ad.`,
  },
  practise: {
    title: 'Practise interviews',
    text: (o) =>
      `The CV works: ${plural(o.interviews, 'interview')} so far. Write down every question you couldn't answer, and answer it aloud before the next one.`,
  },
  offer: {
    title: 'You have an offer',
    text: () =>
      'Read the contract, ask who reviews your code and what you will build in the first months, and keep applying until you have signed.',
  },
};

/** Applications sent, how they're going, and the odds of an offer. */
@Component({
  selector: 'st-jobs',
  imports: [AhButton, FoldAll, FoldCard, RouterLink],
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

    .lead {
      margin: 0 0 var(--space-2);
      font-weight: var(--font-weight-semibold);
    }

    .words {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: var(--space-2) 0 var(--space-3);
      padding: 0;
      list-style: none;

      li {
        padding: var(--space-1) var(--space-3);
        border: var(--border-width-hairline) solid var(--color-border-strong);
        border-radius: var(--radius-sm);
        background: var(--color-bg-canvas);
        font-size: var(--font-size-200);
      }
    }

    p {
      text-wrap: pretty;
    }

    .note {
      margin-block-end: 0;
    }

    .hired {
      margin-block-start: var(--space-3);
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
  protected readonly searching = computed(() => searching(this.store.state()));
  protected readonly jobHours = JOB_HOURS;
  protected readonly coldRate = Math.round(COLD_RATE * 100);
  protected readonly rateAfter = RATE_AFTER;

  protected readonly sub = computed(() => {
    const o = this.odds();
    const { today } = this.store.model();
    const sent = `${plural(o.applications, 'application')} so far`;
    if (!this.searching()) return `${sent}. The search is parked.`;
    return today < PLAN_START
      ? `${sent}. The plan starts sending on ${formatWeekday(PLAN_START)}, ${weeklyApplications(weekOf(PLAN_START))} a week at first.`
      : `${sent}, against about ${o.target} by today in the plan, which has ${weeklyApplications(weekOf(today))} this week.`;
  });
  protected readonly step = computed(() => {
    const { title, text } = STEPS[this.odds().step];
    return { title, text: text(this.odds()) };
  });
  /** The title to apply with, and what to type into a job board. */
  protected readonly titles = computed(() => {
    const state = this.store.state();
    const { title, plus, next } = currentTitle(state);
    return {
      now: titleText({ title, plus }),
      words: searchWords(state),
      next: next && { name: titleText(next), after: F.short(next.skill.n) },
    };
  });
  protected readonly kpis = computed(() => {
    const o = this.odds();
    return [
      [
        o.applications,
        this.searching()
          ? `applications, plan about ${o.target}`
          : 'applications',
      ],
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
