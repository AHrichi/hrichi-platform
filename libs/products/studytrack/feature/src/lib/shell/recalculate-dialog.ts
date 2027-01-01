import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  model,
  untracked,
} from '@angular/core';
import {
  formatDay,
  formatDayYear,
  formatWeekday,
  HOURS_MAX,
  HOURS_MIN,
  hoursToEndBy,
  lateness,
  oneDecimal,
  outlook,
  phasesOf,
  replanDays,
  PLAN_END,
  plural,
  replanAt,
  span,
  weekHours,
  weekOf,
} from '@ah/products/studytrack/domain';
import { AhButton, AhModal, AhRuler, AhSegmentedControl } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { planWeeksText, WEEK_KINDS, type WeekKind } from '../ui/format';

interface Pick {
  readonly label: string;
  readonly hours: number;
}

/** `14 days later`, `about 2 months earlier`, `no change`. */
function shift(days: number): string {
  if (days === 0) return 'no change';
  return `${span(Math.abs(days))} ${days > 0 ? 'later' : 'earlier'}`;
}

/**
 * Where the learner is heading, and the plan's dates counted again from
 * today (ADR-0058). They keep the plan's weeks or choose the hours they can
 * really study, and see every gate move before anything is saved. Only the
 * targets change: sessions, finished skills and cards stay.
 */
@Component({
  selector: 'st-recalculate-dialog',
  imports: [AhButton, AhModal, AhRuler, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      [(open)]="open"
      title="Recalculate my dates"
      [eyebrow]="eyebrow()"
      closeLabel="Close, keep my dates"
    >
      @if (heading(); as now) {
        <section aria-labelledby="st-rc-now">
          <h3 id="st-rc-now" class="sub">Where you're heading now</h3>
          <dl class="now">
            @for (row of now; track row.at) {
              <div>
                <dt class="st-small">{{ row.at }}</dt>
                <dd>
                  <b>{{ row.end }}</b>
                  <span class="st-small st-muted">{{ row.late }}</span>
                </dd>
              </div>
            }
          </dl>
        </section>
      }

      <section class="new" aria-labelledby="st-rc-new">
        <h3 id="st-rc-new" class="sub">Start again from today</h3>
        <p class="ask st-small" id="st-rc-hours">
          How many hours a week can you really study?
        </p>
        <ah-segmented-control
          class="weeks"
          label="Hours a week"
          [options]="kinds"
          [(value)]="weeks"
        />
        @if (weeks() === 'same') {
          <ah-ruler
            [(value)]="hours"
            [min]="min"
            [max]="max"
            labelledBy="st-rc-hours"
            unit="h a week"
            [valueText]="hoursText"
          />
          <div class="picks" role="group" aria-label="Quick choices">
            @for (pick of picks(); track pick.label) {
              <button
                type="button"
                [attr.aria-pressed]="hours() === pick.hours"
                (click)="hours.set(pick.hours)"
              >
                {{ pick.label }} <b>{{ pick.hours }} h</b>
              </button>
            }
          </div>
        } @else {
          <p class="plan-weeks st-small">{{ planWeeks() }}</p>
        }

        @if (dates(); as d) {
          <p class="result" aria-live="polite">
            <span class="st-small st-muted"
              >New target date, Gate {{ d.gates.length }}</span
            >
            <b>{{ d.end }}</b>
            <span class="st-small st-muted">{{ d.note }}</span>
          </p>
          <ul class="gates" aria-label="Each gate's new date">
            @for (g of d.gates; track g.n) {
              <li [class]="'st-p' + g.tone">
                <span class="st-dot" aria-hidden="true"></span>
                <span class="name"
                  ><b>Gate {{ g.at }}</b>
                  <span class="st-small st-muted">{{ g.name }}</span></span
                >
                <span class="move st-num">
                  <span class="ah-visually-hidden">from </span
                  ><s class="st-muted">{{ g.from }}</s>
                  <span aria-hidden="true">→</span
                  ><span class="ah-visually-hidden"> to </span>
                  <b>{{ g.to }}</b>
                </span>
                <span class="by st-small st-muted">{{ g.by }}</span>
              </li>
            }
          </ul>
        } @else {
          <p class="result" aria-live="polite">
            {{
              nothingLeft()
                ? "Every skill is done: there's nothing to move."
                : 'That takes over ten years. Choose more hours.'
            }}
          </p>
        }
        <p class="keeps st-small st-muted">
          Only the target dates and your hours a week change. Your sessions,
          finished skills, cards and pages stay as they are.
        </p>
      </section>

      <div modal-actions class="actions">
        @if (moved()) {
          <button
            class="back"
            ahButton="ghost"
            type="button"
            (click)="restore()"
          >
            Back to the plan's own dates
          </button>
        }
        <button ahButton="secondary" type="button" (click)="open.set(false)">
          Keep my dates
        </button>
        <button ahButton type="button" [disabled]="!dates()" (click)="apply()">
          Use these dates
        </button>
      </div>
    </ah-modal>
  `,
  styles: `
    .sub {
      margin: 0;
      font-size: var(--font-size-300);
    }

    .now {
      display: grid;
      gap: var(--space-2);
      margin: var(--space-2) 0 0;

      div {
        display: flex;
        flex-wrap: wrap;
        gap: 0 var(--space-4);
        align-items: baseline;
        justify-content: space-between;
      }

      dd {
        display: flex;
        flex-wrap: wrap;
        gap: 0 var(--space-2);
        align-items: baseline;
        margin: 0;
        font-variant-numeric: tabular-nums;
      }
    }

    .new {
      margin-block-start: var(--space-4);
      padding-block-start: var(--space-4);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }

    .ask {
      margin: var(--space-1) 0 var(--space-2);
    }

    .weeks {
      display: block;
      margin-block: var(--space-2) var(--space-3);
    }

    .plan-weeks {
      margin: 0;
    }

    .picks {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: center;
      margin-block-start: var(--space-3);

      button {
        min-block-size: var(--control-height-md);
        padding-inline: var(--space-3);
        border: var(--border-width-hairline) solid var(--color-border-control);
        border-radius: var(--radius-pill);
        background: var(--color-bg-canvas);
        color: var(--color-text-default);
        font: inherit;
        font-size: var(--font-size-200);
        cursor: pointer;
        transition:
          color 200ms var(--st-ease),
          background-color 200ms var(--st-ease);

        &[aria-pressed='true'] {
          border-color: var(--color-text-default);
          background: var(--color-text-default);
          color: var(--color-bg-canvas);
        }

        &:focus-visible {
          outline: var(--focus-ring-width) solid var(--color-focus-ring);
          outline-offset: 2px;
        }
      }
    }

    .result {
      display: grid;
      justify-items: center;
      margin: var(--space-4) 0 var(--space-2);
      text-align: center;

      b {
        font-size: var(--font-size-600);
        font-variant-numeric: tabular-nums;
        font-weight: 800;
        letter-spacing: -0.02em;
        line-height: var(--font-line-height-tight);
      }
    }

    .gates {
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        gap: 0 var(--space-3);
        align-items: center;
        padding-block: var(--space-2);
        border-block-start: var(--border-width-hairline) solid
          var(--color-border-default);
      }
    }

    .name {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-2);
      align-items: baseline;
    }

    .move {
      display: flex;
      gap: var(--space-2);
      justify-content: flex-end;
    }

    .by {
      grid-column: 2 / -1;
      text-align: end;
    }

    .keeps {
      margin: var(--space-3) 0 0;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: flex-end;
    }

    .back {
      margin-inline-end: auto;
    }
  `,
})
export class RecalculateDialog {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  readonly open = model(false);
  protected readonly min = HOURS_MIN;
  protected readonly max = HOURS_MAX;
  protected readonly kinds = WEEK_KINDS;

  /** What is tried here; each opening starts from the settings. */
  protected readonly weeks = linkedSignal<boolean, WeekKind>({
    source: this.open,
    computation: () =>
      untracked(() => (this.store.state().set.same ? 'same' : 'plan')),
  });
  protected readonly hours = linkedSignal<boolean, number>({
    source: this.open,
    computation: () => untracked(() => Math.round(this.thisWeek())),
  });
  /** The choice as the domain takes it: null for the plan's weeks. */
  private readonly wanted = computed(() =>
    this.weeks() === 'same' ? this.hours() : null,
  );
  private readonly thisWeek = computed(() => {
    const state = this.store.state();
    const week = weekOf(this.store.today());
    return state.set.same ? state.set.wh : weekHours(state, week, week).total;
  });
  protected readonly planWeeks = computed(() =>
    planWeeksText(this.store.state(), this.store.today()),
  );
  protected readonly nothingLeft = computed(
    () => this.store.model().remainingTotal <= 0,
  );
  protected readonly hoursText = (hours: number) =>
    `${oneDecimal(hours)} h a week`;

  protected readonly moved = computed(() => this.store.model().targets.moved);
  protected readonly eyebrow = computed(() => {
    const model = this.store.model();
    return `${oneDecimal(model.earned)} of ${oneDecimal(model.totalEstimate)} plan hours done`;
  });

  private readonly outlook = computed(() =>
    this.open() ? outlook(this.store.state(), this.store.today()) : null,
  );

  protected readonly heading = computed(() => {
    const now = this.outlook();
    if (!now) return null;
    const target = this.store.model().targets.end;
    const row = (at: string, end: number | null, none: string) => ({
      at,
      end: end === null ? none : formatDayYear(end),
      late: end === null ? '' : lateness(end - target),
    });
    const plan = row(
      'At your planned hours',
      now.endAtPlan,
      'Over ten years away',
    );
    if (now.recent === null) return [plan];
    return [
      row(
        `At your last 14 days, ${this.hoursText(now.recent)} on the plan's skills`,
        now.endAtRecent,
        now.recent > 0 ? 'Over ten years away' : 'No end: nothing logged',
      ),
      plan,
    ];
  });

  /** Hours worth trying: this week's, the real ones, what a date takes. */
  protected readonly picks = computed<readonly Pick[]>(() => {
    const now = this.outlook();
    if (!now) return [];
    const state = this.store.state();
    const today = this.store.today();
    const picks: Pick[] = [
      { label: 'This week', hours: Math.round(this.thisWeek()) },
    ];
    const recent = Math.round(now.recentTotal ?? 0);
    if (recent >= HOURS_MIN)
      picks.push({ label: 'Last 14 days', hours: recent });
    const ends = new Set([this.store.model().targets.end, PLAN_END]);
    for (const end of ends) {
      const hours = hoursToEndBy(state, today, end);
      if (hours !== null)
        picks.push({ label: `To keep ${formatDay(end)}`, hours });
    }
    return picks;
  });

  protected readonly dates = computed(() => {
    if (!this.open()) return null;
    const state = this.store.state();
    const wanted = this.wanted();
    const replan = replanAt(state, this.store.today(), wanted);
    if (!replan) return null;
    const { targets } = this.store.model();
    const days = replanDays(state, replan);
    const end = days[days.length - 1];
    const studyDays = state.set.days.filter(Boolean).length;
    const text = (day: number) =>
      // The year only where it isn't the plan's own.
      day > PLAN_END + 131 ? formatDayYear(day) : formatDay(day);
    return {
      end: `${formatWeekday(end)} ${formatDayYear(end).slice(-4)}`,
      note:
        wanted === null
          ? "In the plan's weeks"
          : `${oneDecimal(wanted / studyDays)} h on each of your ${plural(studyDays, 'study day')} a week`,
      gates: phasesOf(state).map((phase, i) => ({
        n: phase.n,
        at: phase.at,
        tone: phase.tone,
        name: phase.name,
        from: text(targets.gates[i]),
        to: text(days[i]),
        by: shift(days[i] - targets.gates[i]),
      })),
    };
  });

  protected apply(): void {
    if (this.actions.recalculate(this.wanted())) this.open.set(false);
  }

  protected restore(): void {
    this.actions.restoreDates();
    this.open.set(false);
  }
}
