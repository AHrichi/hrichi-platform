import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import {
  formatDay,
  formatDayYear,
  formatWeekday,
  gateCount,
  gateStanding,
  lateness,
  parseDay,
  phasesOf,
  planStanding,
  plural,
  weekHours,
  weekOf,
  whyNoEnd,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { BurnChart } from '../ui/burn-chart';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';

export const PROGRESS_CARDS = [
  ['progress:chart', false],
  ['progress:gates', false],
  ['progress:end-date', false],
] as const;

/** Where the learner stands against the plan, and where the end is heading. */
@Component({
  selector: 'st-progress',
  imports: [BurnChart, FoldAll, FoldCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress.html',
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
      justify-content: space-between;
    }

    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-4);
      margin-block-start: var(--space-2);
      color: var(--color-text-muted);
      font-size: var(--font-size-100);

      i {
        display: inline-block;
        inline-size: 0.625rem;
        block-size: 0.625rem;
        margin-inline-end: var(--space-1);
        border-radius: 50%;
        vertical-align: -0.0625rem;
      }
    }

    .k-plan {
      background: var(--color-text-muted);
    }

    .k-you {
      background: var(--color-text-default);
    }

    .k-projection {
      border: 2px dashed var(--color-text-default);
    }

    .note {
      margin-block-end: 0;
    }

    h4 {
      margin: var(--space-5) 0 var(--space-2);
      font-size: var(--font-size-300);
    }
  `,
})
export class ProgressScreen {
  protected readonly store = inject(StudyStore);
  protected readonly f = F;
  protected readonly cards = PROGRESS_CARDS;

  protected readonly top = computed(() => {
    const model = this.store.model();
    const target = model.targets.end;
    const late = model.end === null ? null : model.end - target;
    const finished = model.finishedOn !== null;
    // To the tenth shown, so that a rounding error isn't "−0 h".
    const ahead = Math.round((model.earned - model.expected) * 10) / 10;
    // In this week's study days: the plan's weeks aren't alike.
    const state = this.store.state();
    const week = weekOf(model.today);
    const perDay =
      weekHours(state, week, week).building /
      state.set.days.filter(Boolean).length;
    const days =
      perDay && ahead
        ? `, about ${plural(Math.round((Math.abs(ahead) / perDay) * 10) / 10, 'study day')}`
        : '';
    const against = ahead
      ? `${F.h(Math.abs(ahead))} h ${ahead > 0 ? 'ahead of' : 'behind'}`
      : 'level with';
    return {
      title:
        model.end === null
          ? `Behind: ${model.usesPace && !model.pace ? '' : 'the end is '}${whyNoEnd(model)}`
          : `${planStanding(model).label}${finished ? '' : ': ending'} ${formatDayYear(model.end)}, ${lateness(late)}`,
      sub: finished
        ? `Every skill of the plan is finished, ${F.h(model.totalEstimate)} hours in all.`
        : `${F.h(model.earned)} of ${F.h(model.totalEstimate)} plan hours done. You are ${against} the plan's hours up to yesterday${days}.`,
      kpis: [
        [
          `${F.h(model.earned)} h`,
          `plan hours done, ${Math.round((model.earned / model.totalEstimate) * 100)}% of the track`,
        ],
        [
          `${ahead > 0 ? '+' : ahead < 0 ? '−' : ''}${F.h(Math.abs(ahead))} h`,
          'against the plan up to yesterday',
        ],
        [
          `${F.h(model.lastSevenDays)} h`,
          `on the plan's skills in the last 7 days, of ${F.h(model.plannedSevenDays)} h planned`,
        ],
        [
          model.pace === null ? 'Not yet' : `${F.h(model.pace * 7)} h/wk`,
          `your 14-day pace${model.pace === null ? ', after 7 days of data' : ''}`,
        ],
        finished
          ? ['0 h/wk', 'still needed: every skill is finished']
          : [
              model.neededPerWeek === null
                ? 'Past target'
                : `${F.h(model.neededPerWeek)} h/wk`,
              `needed to end by ${formatDayYear(target)}`,
            ],
      ] as const,
    };
  });

  protected readonly gates = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    return phasesOf(state).map((p, i) => {
      const projected = model.gates[i];
      const target = model.targets.gates[i];
      const checks = gateCount(state, p);
      return {
        phase: p,
        target: formatDay(target),
        projected: projected === null ? 'unknown' : formatDay(projected),
        standing: gateStanding(projected === null ? null : projected - target),
        checks: `${checks.done} of ${checks.total}`,
      };
    });
  });

  protected readonly ends = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    const target = model.targets.end;
    const latenessOf = (d: number | null) =>
      lateness(d === null ? null : d - target);
    const dates = {
      plan: model.endAtPlan === null ? 'None' : formatDayYear(model.endAtPlan),
      planText: `at your planned hours, ${latenessOf(model.endAtPlan)}`,
      pace: !model.paceReady
        ? 'Not yet'
        : model.endAtPace === null
          ? 'None'
          : formatDayYear(model.endAtPace),
      paceText: model.paceReady
        ? `at your 14-day pace, ${latenessOf(model.endAtPace)}`
        : 'at your 14-day pace, after 7 days of data',
    };
    return {
      target: formatDayYear(target),
      dates:
        model.finishedOn === null
          ? [
              [dates.plan, dates.planText],
              [dates.pace, dates.paceText],
            ]
          : [
              [
                formatDayYear(model.finishedOn),
                `the last skill finished, ${latenessOf(model.finishedOn)}`,
              ],
            ],
      history: Object.keys(state.hist)
        .sort()
        .reverse()
        .slice(0, 14)
        .map((day) => {
          const value = state.hist[day];
          const end = value === 'none' ? null : parseDay(value);
          return {
            day: formatWeekday(parseDay(day)),
            end: end === null ? 'None' : formatDayYear(end),
            against: latenessOf(end),
          };
        }),
    };
  });

  /** What the plan line and the gates' dates are. */
  protected readonly basis = computed(() => {
    const { byHand, moved, since } = this.store.model().targets;
    const day = formatDay(since);
    if (byHand) {
      return {
        line: 'Your own dates, with the buffer week',
        gates:
          'You put at least one of these gates on a day of your own, in Plan. Up to 3 days late still counts as on track.',
      };
    }
    return moved
      ? {
          line: `Your dates from ${day}, with the buffer week`,
          gates: `You recalculated these dates on ${day}. Each gate is on the Sunday of the week its phase should end, and up to 3 days late still counts as on track.`,
        }
      : {
          line: 'The plan, with its buffer week',
          gates:
            "At the plan's hours each phase ends about a week or more before its gate, so one short week doesn't move it. Up to 3 days late still counts as on track.",
        };
  });

  protected readonly summaries = computed(() => {
    const model = this.store.model();
    return {
      chart: `${F.h(model.earned)} h done`,
      gates: this.gates()
        .map((g) => g.standing.label)
        .join(' · '),
      end:
        model.end === null
          ? 'No end yet'
          : `${model.finishedOn === null ? 'Projected' : 'Finished'} ${formatWeekday(model.end)}`,
    };
  });
}
