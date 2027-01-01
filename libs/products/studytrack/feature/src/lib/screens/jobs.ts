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
  type JobStage,
  jobStage,
  jobTasks,
  jobTextKey,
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
import { Router, RouterLink } from '@angular/router';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { TEXTS } from '../jobs/job-copy';
import { JobPapers, type OpenPaper } from '../jobs/job-papers';
import { JobTaskList, tasksSummary } from '../jobs/job-tasks';
import { StudyActions } from '../state/study-actions';
import { StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';
import { DEVICES_CARD } from '../sync/devices-card';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';

export const JOBS_CARDS = [
  ['jobs:follow-up', false],
  ['jobs:applications', false],
  ['jobs:next', false],
  ['jobs:add-an-application', false],
  ['jobs:titles', false],
  ['jobs:odds', false],
  ['jobs:hired', false],
] as const;

type Shown = JobStage | 'all';

/** The groups of the list, and what each says while it's empty. */
const STAGES: readonly {
  readonly value: Shown;
  readonly label: string;
  readonly none: string;
}[] = [
  { value: 'all', label: 'All', none: '' },
  { value: 'send', label: 'To send', none: 'None is waiting to be sent.' },
  { value: 'waiting', label: 'Sent', none: 'None is waiting for an answer.' },
  { value: 'replies', label: 'Replies', none: 'No open reply yet.' },
  { value: 'closed', label: 'Closed', none: 'None was rejected or given up.' },
];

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

/**
 * Applications: what each asks for next, where they stand, and the odds of
 * an offer. Each has a page of its own (ADR-0063).
 */
@Component({
  selector: 'st-jobs',
  imports: [
    AhButton,
    AhSegmentedControl,
    FoldAll,
    FoldCard,
    JobPapers,
    JobTaskList,
    RouterLink,
  ],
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

    .stages {
      margin-block-end: var(--space-2);
    }

    .list {
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2) var(--space-3);
        align-items: center;
        padding-block: var(--space-3);
        border-block-start: var(--border-width-hairline) solid
          var(--color-border-default);

        &:first-child {
          border-block-start: 0;
        }
      }

      .st-grow {
        flex-basis: 12rem;
        overflow-wrap: anywhere;
      }
    }

    .name {
      color: inherit;
      font-weight: var(--font-weight-bold);
      text-underline-offset: 0.15em;
    }

    .saved {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-2);
      align-items: center;
      margin-block-start: var(--space-1);

      button {
        min-block-size: 1.75rem;
        padding-inline: var(--space-3);
        background: var(--color-bg-canvas);
        font-family: inherit;
        cursor: pointer;

        &:hover {
          background: var(--color-accent-subtle);
        }

        &:focus-visible {
          outline: var(--focus-ring-width) solid var(--color-focus-ring);
          outline-offset: var(--focus-ring-offset);
        }
      }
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
  private readonly router = inject(Router);
  private readonly prefs = inject(StudyPrefs);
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
      next: next && {
        name: titleText(next),
        after: F.short(next.skill.n, this.store.state()),
      },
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
  protected readonly tasks = computed(() =>
    jobTasks(this.store.state(), this.store.today()),
  );

  // The list
  protected readonly stage = signal<Shown>('all');
  /** The CV or the letter of one of them, open to read. */
  protected readonly paper = signal<OpenPaper | null>(null);
  protected readonly total = computed(() => this.store.state().apps.length);
  protected readonly stages = computed(() => {
    const { apps } = this.store.state();
    const count = (stage: Shown) =>
      stage === 'all'
        ? apps.length
        : apps.filter((a) => jobStage(a.st) === stage).length;
    return STAGES.map(({ value, label }) => ({
      value,
      label: `${label} ${count(value)}`,
    }));
  });
  protected readonly none = computed(
    () => STAGES.find((s) => s.value === this.stage())?.none ?? '',
  );
  protected readonly rows = computed(() => {
    const { apps, jobs, jt } = this.store.state();
    const stage = this.stage();
    return apps
      .filter((a) => stage === 'all' || jobStage(a.st) === stage)
      .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0))
      .map((a) => ({
        ...a,
        about: [
          a.role,
          `${a.st === 'ready' ? 'ready' : 'sent'} ${formatDay(parseDay(a.d))}`,
          CHANNELS[a.ch],
        ]
          .filter(Boolean)
          .join(' · '),
        /** What was sent, to read from here. */
        papers: [
          ...(jobs[a.id]?.cv
            ? [{ show: 'cv', label: 'View CV' } as const]
            : []),
          ...(jt[jobTextKey(a.id, 'letter')]
            ? [{ show: 'letter', label: 'View letter' } as const]
            : []),
        ],
        /** What else is kept with it, so what's missing shows too. */
        saved: TEXTS.filter(
          (t) => t.kind !== 'letter' && jt[jobTextKey(a.id, t.kind)],
        ).map((t) => t.short),
      }));
  });

  /** The card may be folded: a link to it opens it. */
  protected openDevices(): void {
    this.prefs.setFolded(DEVICES_CARD, false);
  }

  protected readonly day = signal<string | null>(null);
  protected readonly company = signal('');
  protected readonly role = signal('');
  protected readonly link = signal('');
  protected readonly channel = signal<Channel>('board');
  protected readonly status = signal<ApplicationStatus>('applied');
  protected readonly dayValue = computed(
    () => this.day() ?? this.store.model().todayIso,
  );

  /** Adds it; with `open`, goes on to its page. */
  protected add(open: boolean): void {
    if (!this.company().trim()) {
      this.store.say('Enter the company first');
      return;
    }
    const added = this.actions.addApplication({
      day: this.dayValue(),
      company: this.company(),
      role: this.role(),
      channel: this.channel(),
      status: this.status(),
      link: this.link(),
    });
    if (!added) return;
    this.company.set('');
    this.role.set('');
    this.link.set('');
    if (open) void this.router.navigate(['/jobs', added]);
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
    tasks: tasksSummary(this.tasks().now.length),
    list: `${plural(this.total(), 'application')} logged`,
    odds: `${F.pct(this.odds().chanceWithReferrals)} with referrals`,
  }));
}
