import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import type { BeamResult } from '@ah/products/gabes/domain';
import { BuildI18n } from '../../build-i18n';
import { clamp, snap, stepByKey, SvgDrag, type SvgPoint } from './svg-drag';

const LEFT = 30;
const MAX_RIGHT = 300;
const MIN_RIGHT = 120;
const BEAM_Y = 110;

/**
 * A deck beam on two supports: the deck's load along it, a point load at
 * mid-span if any, the bent shape (exaggerated) and the cross-section.
 * Drag the right support to change the span.
 */
@Component({
  selector: 'ga-beam-diagram',
  imports: [SvgDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diagram.scss',
  template: `
    @let d = i18n.t().calc.diagram;
    <svg
      viewBox="0 0 420 220"
      role="group"
      [attr.aria-label]="
        d.beam(i18n.n(span(), 2), i18n.n(width(), 0), i18n.n(depth(), 0))
      "
    >
      @for (x of arrows(); track $index) {
        <line
          class="load"
          [attr.x1]="x"
          [attr.x2]="x"
          y1="52"
          [attr.y2]="BEAM_Y - 8"
        />
        <path
          class="load-head"
          [attr.d]="
            'M' +
            (x - 4) +
            ' ' +
            (BEAM_Y - 12) +
            ' L' +
            x +
            ' ' +
            (BEAM_Y - 4) +
            ' L' +
            (x + 4) +
            ' ' +
            (BEAM_Y - 12) +
            'Z'
          "
        />
      }
      <line class="load" [attr.x1]="LEFT" [attr.x2]="right()" y1="52" y2="52" />
      @if (point() > 0) {
        <line
          class="load"
          [attr.x1]="mid()"
          [attr.x2]="mid()"
          y1="20"
          [attr.y2]="BEAM_Y - 8"
          stroke-width="4"
        />
        <text class="label" [attr.x]="mid() + 8" y="30">
          {{ d.point(i18n.n(point(), 1)) }}
        </text>
      }
      <rect
        class="member"
        [attr.x]="LEFT"
        [attr.y]="BEAM_Y - 8"
        [attr.width]="right() - LEFT"
        height="16"
        rx="2"
      />
      @if (result(); as r) {
        <path
          class="bent"
          [attr.d]="
            'M' +
            LEFT +
            ' ' +
            BEAM_Y +
            ' Q' +
            mid() +
            ' ' +
            (BEAM_Y + 2 * bend(r)) +
            ' ' +
            right() +
            ' ' +
            BEAM_Y
          "
        />
      }
      <path
        class="support"
        [attr.d]="'M' + LEFT + ' ' + (BEAM_Y + 8) + ' l-12 22 h24 Z'"
      />
      <path
        class="support"
        [attr.d]="'M' + right() + ' ' + (BEAM_Y + 8) + ' l-12 22 h24 Z'"
      />
      <text class="label" [attr.x]="mid()" y="170" text-anchor="middle">
        {{ d.span(i18n.n(span(), 2)) }}
      </text>

      <!-- The cross-section, to scale with itself -->
      <rect
        class="member"
        [attr.x]="370 - sw() / 2"
        [attr.y]="110 - sh() / 2"
        [attr.width]="sw()"
        [attr.height]="sh()"
      />
      <text class="label muted" x="370" y="196" text-anchor="middle">
        {{ i18n.n(width(), 0) }} × {{ i18n.n(depth(), 0) }}
      </text>

      <circle
        class="handle"
        [attr.cx]="right()"
        [attr.cy]="BEAM_Y + 18"
        r="12"
        tabindex="0"
        role="slider"
        [attr.aria-label]="d.dragSpan"
        [attr.aria-valuenow]="span()"
        [attr.aria-valuemin]="limits().min"
        [attr.aria-valuemax]="limits().max"
        [attr.aria-valuetext]="i18n.n(span(), 2) + ' m'"
        (gaSvgDrag)="drag($event)"
        (keydown)="key($event)"
      />
    </svg>
  `,
})
export class BeamDiagram {
  readonly span = input.required<number>();
  readonly width = input.required<number>();
  readonly depth = input.required<number>();
  readonly point = input(0);
  readonly result = input<BeamResult | null>(null);
  readonly limits = input.required<{ min: number; max: number }>();
  readonly spanChange = output<number>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly LEFT = LEFT;
  protected readonly BEAM_Y = BEAM_Y;

  protected readonly right = computed(() => {
    const { min, max } = this.limits();
    const t = (clamp(this.span(), min, max) - min) / (max - min);
    return MIN_RIGHT + t * (MAX_RIGHT - MIN_RIGHT);
  });
  protected readonly mid = computed(() => (LEFT + this.right()) / 2);
  protected readonly arrows = computed(() => {
    const n = Math.max(3, Math.round((this.right() - LEFT) / 30));
    const step = (this.right() - LEFT) / n;
    return Array.from({ length: n + 1 }, (_, i) => LEFT + i * step);
  });
  /** The section, the larger side 70 px. */
  private readonly sectionScale = computed(
    () => 64 / Math.max(this.width(), this.depth(), 1),
  );
  protected readonly sw = computed(() => this.width() * this.sectionScale());
  protected readonly sh = computed(() => this.depth() * this.sectionScale());

  /** The bend, shown 0 to 40 px: half the limit is 20 px. */
  protected bend(r: BeamResult): number {
    return clamp((r.deflectionMm / r.deflectionLimitMm) * 20, 0, 40);
  }

  protected drag(p: SvgPoint): void {
    const { min, max } = this.limits();
    const t = (p.x - MIN_RIGHT) / (MAX_RIGHT - MIN_RIGHT);
    this.spanChange.emit(clamp(snap(min + t * (max - min), 0.05), min, max));
  }

  protected key(event: KeyboardEvent): void {
    const { min, max } = this.limits();
    const next = stepByKey(event, this.span(), 0.05, min, max);
    if (next !== null) this.spanChange.emit(next);
  }
}
