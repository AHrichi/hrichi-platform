import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  formatDay,
  phaseHours,
  phasesOf,
  plural,
} from '@ah/products/studytrack/domain';
import { StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';

const MARGIN = 16;
const LINE_Y = 40;

/**
 * The track as a metro line: coloured phases sized by their hours,
 * each gate a station, the learner a train at the plan hours done, and a
 * ring where the plan expects them today. The train glides to its place.
 */
@Component({
  selector: 'st-metro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg role="img" [attr.aria-label]="label()">
      @if (geometry(); as g) {
        @for (p of g.phases; track p.n) {
          <line
            class="rail"
            [class]="'st-p' + p.tone"
            [attr.x1]="p.x"
            [attr.x2]="p.x + p.w"
            [attr.y1]="y"
            [attr.y2]="y"
          />
          @if (p.done > 0) {
            <line
              class="done"
              [class]="'st-p' + p.tone"
              [attr.x1]="p.x"
              [attr.x2]="p.x + p.done"
              [attr.y1]="y"
              [attr.y2]="y"
            />
          }
        }
        <circle class="origin" [attr.cx]="margin" [attr.cy]="y" r="5" />
        @for (p of g.phases; track p.n) {
          <circle
            class="station"
            [class]="'st-p' + p.tone"
            [attr.cx]="p.gx"
            [attr.cy]="y"
            r="7"
          />
          <text
            class="gate"
            [attr.x]="p.tx"
            y="16"
            [attr.text-anchor]="$last ? 'end' : 'middle'"
          >
            {{ p.label }}
          </text>
        }
        <circle class="expected" [attr.cx]="g.expected" [attr.cy]="y" r="10" />
        <g class="train" [class.glide]="glide()" [style.transform]="train()">
          <circle class="you" cx="0" [attr.cy]="y" r="7" />
          <text
            class="you-label"
            [attr.x]="g.labelShift"
            y="68"
            text-anchor="middle"
          >
            You
          </text>
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      block-size: 4.625rem;
    }

    svg {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      overflow: visible;
    }

    text {
      font-size: 0.78rem;
      font-weight: var(--font-weight-semibold);
      paint-order: stroke;
      stroke: var(--color-bg-canvas);
      stroke-width: 4px;
    }

    .rail,
    .done {
      stroke: var(--c);
      stroke-width: 9;
    }

    .rail {
      stroke-opacity: 0.25;
    }

    .origin {
      fill: var(--color-text-default);
    }

    .station {
      fill: var(--color-bg-canvas);
      stroke: var(--c);
      stroke-width: 3;
    }

    .gate {
      fill: var(--color-text-muted);
    }

    .expected {
      fill: none;
      stroke: var(--color-text-default);
      stroke-width: 2;
    }

    .you {
      fill: var(--color-text-default);
      stroke: var(--color-bg-canvas);
      stroke-width: 3;
    }

    .you-label {
      fill: var(--color-text-default);
      font-size: 0.8125rem;
      font-weight: var(--font-weight-bold);
    }

    .glide {
      transition: transform 1s cubic-bezier(0.35, 0.6, 0.15, 1);
    }
  `,
})
export class Metro {
  private readonly store = inject(StudyStore);
  private readonly prefs = inject(StudyPrefs);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly margin = MARGIN;
  protected readonly y = LINE_Y;
  private readonly width = signal(0);
  /** Where the train is drawn; it follows `geometry().you`. */
  private readonly trainX = signal(MARGIN);
  protected readonly glide = signal(false);

  protected readonly geometry = computed(() => {
    const width = this.width();
    if (!width) return null;
    const state = this.store.state();
    const model = this.store.model();
    const usable = width - 2 * MARGIN;
    const total = model.totalEstimate || 1;
    // Room for a gate's date beside each of them.
    const big = width >= 160 * phasesOf(state).length;
    let x = MARGIN;
    const plan = phasesOf(state);
    const phases = plan.map((phase, i) => {
      const { done, total: hours } = phaseHours(state, model, phase.n);
      const w = (usable * hours) / total;
      const start = x;
      x += w;
      const last = i === plan.length - 1;
      return {
        n: phase.n,
        tone: phase.tone,
        x: start,
        w,
        done: hours ? (w * done) / hours : 0,
        gx: last ? width - MARGIN : x,
        tx: last
          ? width - MARGIN
          : Math.min(Math.max(x, MARGIN + 24), width - MARGIN - 24),
        label: big
          ? `Gate ${phase.at} · ${formatDay(model.targets.gates[i])}`
          : `G${phase.at}`,
      };
    });
    const you = MARGIN + usable * Math.min(1, model.earned / total);
    const labelX = Math.min(Math.max(you, MARGIN + 14), width - MARGIN - 14);
    return {
      phases,
      expected:
        MARGIN +
        usable * Math.min(1, model.expected / (model.targets.hours || 1)),
      you,
      labelShift: labelX - you,
    };
  });

  protected readonly train = computed(() => `translateX(${this.trainX()}px)`);

  protected readonly label = computed(() => {
    const model = this.store.model();
    const done = Math.round((model.earned / (model.totalEstimate || 1)) * 100);
    const expected = Math.round(
      Math.min(1, model.expected / (model.targets.hours || 1)) * 100,
    );
    return `Progress along the ${plural(phasesOf(this.store.state()).length, 'phase')} of the plan: ${done}% of the plan hours done; the plan expects ${expected}% by today.`;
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

    // The first time, the train leaves the start; after that it moves on
    // from where it was. A new width puts it straight in place.
    let lastWidth = 0;
    effect(() => {
      const g = this.geometry();
      const width = this.width();
      if (!g) return;
      const moving = untracked(() => this.prefs.moving());
      const resized = lastWidth !== 0 && lastWidth !== width;
      lastWidth = width;
      this.glide.set(moving && !resized);
      if (moving && !resized)
        requestAnimationFrame(() => this.trainX.set(g.you));
      else this.trainX.set(g.you);
    });
  }
}
