import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import {
  endStanding,
  formatDay,
  formatDayYear,
  formatWeekday,
  gateStanding,
  lateness,
  parseDay,
  PHASES,
  plural,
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
    const standing = endStanding(late);
    const ahead = model.earned - model.expected;
    return {
      title:
        model.end === null
          ? `Behind: ${model.usesPace && !model.pace ? '' : 'the end is '}${whyNoEnd(model)}`
          : `${standing.label}: ending ${formatDayYear(model.end)}, ${lateness(late)}`,
      sub: `${F.h(model.earned)} of ${F.h(model.totalEstimate)} plan hours done. You are ${F.h(Math.abs(ahead))} h ${ahead >= 0 ? 'ahead of' : 'behind'} the plan's hours up to yesterday, about ${plural(Math.round((Math.abs(ahead) / 5) * 10) / 10, 'study day')}.`,
      kpis: [
        [
          `${F.h(model.earned)} h`,
          `plan hours done, ${Math.round((model.earned / model.totalEstimate) * 100)}% of the track`,
        ],
        [
          `${ahead >= 0 ? '+' : '−'}${F.h(Math.abs(ahead))} h`,
          'against the plan up to yesterday',
        ],
        [
          `${F.h(model.lastSevenDays)} h`,
          `logged in the last 7 days, plan ${F.h(this.store.state().set.wh)} h`,
        ],
        [
          model.pace === null ? 'Not yet' : `${F.h(model.pace * 7)} h/wk`,
          `your 14-day pace${model.pace === null ? ', after 7 days of data' : ''}`,
        ],
        [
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
    return PHASES.map((p, i) => {
      const projected = model.gates[i];
      const target = model.targets.gates[i];
      return {
        phase: p,
        target: formatDay(target),
        projected: projected === null ? 'unknown' : formatDay(projected),
        standing: gateStanding(projected === null ? null : projected - target),
        checks: `${p.checks.filter((_, j) => state.gc[`${p.n}-${j}`]).length} of ${p.checks.length}`,
      };
    });
  });

  protected readonly ends = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    const target = model.targets.end;
    const latenessOf = (d: number | null) =>
      lateness(d === null ? null : d - target);
    return {
      target: formatDayYear(target),
      plan: model.endAtPlan === null ? 'None' : formatDayYear(model.endAtPlan),
      planText: `at ${F.h(state.set.wh)} h a week, ${latenessOf(model.endAtPlan)}`,
      pace: !model.paceReady
        ? 'Not yet'
        : model.endAtPace === null
          ? 'None'
          : formatDayYear(model.endAtPace),
      paceText: model.paceReady
        ? `at your 14-day pace, ${latenessOf(model.endAtPace)}`
        : 'at your 14-day pace, after 7 days of data',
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
    const { moved, since } = this.store.model().targets;
    const day = formatDay(since);
    return moved
      ? {
          line: `Your dates from ${day}, with the buffer week`,
          gates: `You recalculated these dates on ${day}. Each gate is on the Sunday of the week its phase should end, and up to 3 days late still counts as on track.`,
        }
      : {
          line: 'Plan, 25 h a week with the buffer week',
          gates:
            'Phases 1 to 3 hold 585 hours in 23 weeks, a little over 25 a week, so at exactly 25 hours a gate can land 2 to 3 days after its date. That counts as on track; the buffer week absorbs it.',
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
          : `Projected ${formatWeekday(model.end)}`,
    };
  });
}
