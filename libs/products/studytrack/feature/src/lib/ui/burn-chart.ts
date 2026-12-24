import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import {
  dayNumber,
  formatDay,
  formatDayYear,
  formatMonth,
  oneDecimal,
  planStanding,
  START,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';

const HEIGHT = 300;
const LEFT = 46;
const RIGHT = 16;
const TOP = 40;
const BOTTOM = 28;
/** An end further past the target than this would flatten the chart. */
const FAR = 180;
/** Room a month's label takes, px. */
const MONTH_WIDTH = 40;
/** The same for a letter of "You, 193.5 h". */
const LETTER_WIDTH = 8;
/** Hours between two grid lines: the first that keeps them few. */
const STEPS = [20, 50, 100, 200, 250, 500, 1000];

/**
 * Plan hours done over time against the hours due, with the target and
 * projected end, and a dotted line from today to the end.
 */
@Component({
  selector: 'st-burn-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg role="img" [attr.aria-label]="label()">
      @if (chart(); as c) {
        @for (g of c.grid; track g.v) {
          <line
            class="grid"
            [attr.x1]="left"
            [attr.x2]="c.w - right"
            [attr.y1]="g.y"
            [attr.y2]="g.y"
          />
          <text
            class="axis"
            [attr.x]="left - 8"
            [attr.y]="g.y + 4"
            text-anchor="end"
          >
            {{ g.v }}
          </text>
        }
        @for (m of c.months; track m.x) {
          <text
            class="axis"
            [attr.x]="m.x"
            [attr.y]="height - 8"
            text-anchor="middle"
          >
            {{ m.text }}
          </text>
        }
        <path class="plan" [attr.d]="c.plan" />
        <line
          class="target"
          [attr.x1]="c.target"
          [attr.x2]="c.target"
          [attr.y1]="top - 6"
          [attr.y2]="height - bottom"
        />
        <text class="axis" [attr.x]="c.target - 4" y="14" text-anchor="end">
          Target {{ c.targetText }}
        </text>
        @if (c.end; as e) {
          <g [class]="'st-' + c.tone">
            <line
              class="end"
              [attr.x1]="e.x"
              [attr.x2]="e.x"
              [attr.y1]="top - 6"
              [attr.y2]="height - bottom"
            />
            <text
              class="end-text"
              [attr.x]="e.right ? e.x + 4 : e.x - 4"
              y="30"
              [attr.text-anchor]="e.right ? 'start' : 'end'"
            >
              {{ e.text }}
            </text>
          </g>
        }
        @if (c.you; as y) {
          @if (y.projection) {
            <line
              class="projection"
              [class]="'st-' + c.tone"
              [attr.x1]="y.lastX"
              [attr.y1]="y.lastY"
              [attr.x2]="y.projection.x"
              [attr.y2]="y.projection.y"
            />
          }
          <path class="you" pathLength="1" [attr.d]="y.path" />
          <g class="you-end">
            <circle [attr.cx]="y.lastX" [attr.cy]="y.lastY" r="5" />
            <text
              [attr.x]="y.name.x"
              [attr.y]="y.name.y"
              [attr.text-anchor]="y.name.anchor"
            >
              {{ y.text }}
            </text>
          </g>
        }
        <text
          class="axis"
          [attr.x]="c.planName.x"
          [attr.y]="c.planName.y"
          [attr.text-anchor]="c.planName.anchor"
        >
          Plan
        </text>
      }
    </svg>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      block-size: 18.75rem;
    }

    svg {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      overflow: visible;
    }

    text {
      font-size: 0.75rem;
      paint-order: stroke;
      stroke: var(--color-bg-surface);
      stroke-width: 4px;
    }

    .grid {
      stroke: var(--color-border-default);
    }

    .axis {
      fill: var(--color-text-muted);
    }

    .plan {
      fill: none;
      stroke: var(--color-text-muted);
      stroke-dasharray: 5 4;
      stroke-width: 2;
    }

    .target {
      stroke: var(--color-text-muted);
      stroke-dasharray: 3 3;
    }

    .end {
      stroke: var(--c);
      stroke-width: 2;
    }

    .end-text {
      fill: var(--c);
      font-weight: var(--font-weight-bold);
    }

    .projection {
      stroke: var(--c);
      stroke-dasharray: 2 5;
      stroke-linecap: round;
      stroke-width: 2.5;
    }

    .you {
      fill: none;
      stroke: var(--color-text-default);
      stroke-linejoin: round;
      stroke-width: 3;
      animation: st-draw 1.1s cubic-bezier(0.25, 0.8, 0.25, 1);
    }

    .you-end {
      animation: st-appear 300ms 950ms backwards;

      circle {
        fill: var(--color-text-default);
      }

      text {
        fill: var(--color-text-default);
        font-size: 0.8125rem;
        font-weight: var(--font-weight-bold);
      }
    }

    @keyframes st-draw {
      from {
        stroke-dasharray: 0 1;
      }

      to {
        stroke-dasharray: 1 0;
      }
    }

    @keyframes st-appear {
      from {
        opacity: 0;
      }
    }
  `,
})
export class BurnChart {
  private readonly store = inject(StudyStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly width = signal(0);
  protected readonly height = HEIGHT;
  protected readonly left = LEFT;
  protected readonly right = RIGHT;
  protected readonly top = TOP;
  protected readonly bottom = BOTTOM;

  protected readonly chart = computed(() => {
    const w = this.width();
    if (!w) return null;
    const model = this.store.model();
    const { targets } = model;
    const target = targets.end;
    const xmax =
      Math.max(target, Math.min(model.end ?? 0, target + FAR), model.today) + 4;
    const ymax =
      Math.ceil(Math.max(model.totalEstimate, targets.hours, 1) / 50) * 50;
    const X = (d: number) =>
      LEFT + ((d - START) / (xmax - START)) * (w - LEFT - RIGHT);
    const Y = (v: number) =>
      HEIGHT - BOTTOM - (v / ymax) * (HEIGHT - BOTTOM - TOP);
    const r = (n: number) => n.toFixed(1);

    const step = STEPS.find((s) => s >= ymax / (w < 520 ? 3 : 5)) ?? ymax;
    const grid = Array.from(
      { length: Math.floor(ymax / step) + 1 },
      (_, i) => ({
        v: i * step,
        y: Y(i * step),
      }),
    );

    const months: { x: number; text: string }[] = [];
    const every = Math.max(
      w < 520 ? 2 : 1,
      Math.ceil(
        (((xmax - START) / 30.4) * MONTH_WIDTH) / Math.max(1, w - LEFT - RIGHT),
      ),
    );
    let index = 0;
    for (let y = 2026, m = 12; dayNumber(y, m, 1) <= xmax; m++) {
      if (m > 12) {
        m = 1;
        y++;
      }
      const d = dayNumber(y, m, 1);
      if (d < START) continue;
      if (index % every === 0) months.push({ x: X(d), text: formatMonth(d) });
      index++;
    }

    let plan = '';
    for (let d = targets.since; d <= target; d++) {
      plan += `${plan ? 'L' : 'M'}${r(X(d))} ${r(Y(targets.plannedBy(d)))}`;
    }
    const { tone } = planStanding(model);
    // Past the edge, the end is only named in the text above the chart.
    const end =
      model.end === null || model.end > xmax
        ? null
        : {
            x: X(model.end),
            right: X(model.end) + 110 < w,
            text: `${model.finishedOn === null ? 'Projected' : 'Finished'} ${formatDay(model.end)}`,
          };

    // Both lines climb: a name fits above a point to its left, or below it
    // to its right.
    const above = (x: number, y: number) => ({
      x: x - 8,
      y: y - 8,
      anchor: 'end',
    });
    const below = (x: number, y: number) => ({
      x: x + 8,
      y: y + 18,
      anchor: 'start',
    });
    const last = model.series.at(-1);
    const behind = !!last && last[1] < targets.plannedBy(last[0]);

    const youName = (x: number, y: number, text: string) => {
      const room = text.length * LETTER_WIDTH;
      const low = y + 24 > HEIGHT - BOTTOM;
      const left = x - room < LEFT;
      const right = x + room < w;
      if (behind && right && !low) return below(x, y);
      if (!left) return above(x, y);
      // At the start, on the axis: over the point, clear of the months.
      return { x: x + 8, y: y - 12, anchor: 'start' };
    };
    let you = null;
    if (last) {
      const finish = model.projection.finish;
      // Where the dotted line leaves the chart, when it ends past the edge.
      const shown = finish === null ? 0 : Math.min(finish, xmax);
      const share =
        finish === null || finish <= last[0]
          ? 1
          : (shown - last[0]) / (finish - last[0]);
      const text = `You, ${oneDecimal(last[1])} h`;
      you = {
        path: model.series
          .map(([d, v], i) => `${i ? 'L' : 'M'}${r(X(d))} ${r(Y(v))}`)
          .join(''),
        lastX: X(last[0]),
        lastY: Y(last[1]),
        text,
        name: youName(X(last[0]), Y(last[1]), text),
        projection:
          finish !== null && model.remainingTotal > 0
            ? {
                x: X(shown),
                y: Y(last[1] + (model.totalEstimate - last[1]) * share),
              }
            : null,
      };
    }

    const mid = targets.since + Math.round((target - targets.since) * 0.5);
    const planName = (behind ? above : below)(
      X(mid),
      Y(targets.plannedBy(mid)),
    );

    return {
      w,
      grid,
      months,
      plan,
      target: X(target),
      targetText: formatDay(target),
      tone,
      end,
      you,
      planName,
    };
  });

  protected readonly label = computed(() => {
    const model = this.store.model();
    const end =
      model.end === null
        ? 'no projected end yet'
        : `${model.finishedOn === null ? 'projected to end' : 'finished'} ${formatDayYear(model.end)}`;
    return `Plan hours done over time: ${oneDecimal(model.earned)} of ${oneDecimal(model.totalEstimate)} hours, against the plan; ${end}, target ${formatDayYear(model.targets.end)}.`;
  });

  constructor() {
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(([entry]) => {
            this.width.set(Math.round(entry.contentRect.width));
          })
        : null;
    afterNextRender(() => {
      observer?.observe(this.host.nativeElement);
      this.width.set(this.host.nativeElement.clientWidth);
    });
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
  }
}
