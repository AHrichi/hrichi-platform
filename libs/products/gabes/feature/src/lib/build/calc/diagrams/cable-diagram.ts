import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { CableResult } from '@ah/products/gabes/domain';
import { BuildI18n } from '../../build-i18n';
import { clamp, snap, stepByKey, SvgDrag, type SvgPoint } from './svg-drag';

const W = 420;
const X0 = 50;
const X1 = 375;
const GROUND = 255;
const TOP_ROOM = 44;

export interface CableShape {
  readonly span: number;
  readonly high: number;
  readonly drop: number;
  readonly groundDrop: number;
  readonly sag: number;
  readonly hang: number;
}

/**
 * Side view of a line between two palms: the anchors, the cable with the
 * rider at mid-span, the rider's feet and the ground. Once the forces are
 * worked out, the dashed path is where the rider's feet pass, and the
 * lowest clearance is marked. Drag the rider to change the sag, and the low
 * palm to change the span. Heights are drawn to their own scale, so a long
 * span still shows its sag.
 */
@Component({
  selector: 'ga-cable-diagram',
  imports: [SvgDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cable-diagram.html',
  styleUrl: './diagram.scss',
})
export class CableDiagram {
  readonly shape = input.required<CableShape>();
  readonly result = input<CableResult | null>(null);
  readonly sagLimits = input.required<{ min: number; max: number }>();
  readonly spanLimits = input.required<{ min: number; max: number }>();
  readonly sagChange = output<number>();
  readonly spanChange = output<number>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly w = W;
  protected readonly x0 = X0;
  protected readonly groundY = GROUND;

  /** Pixels per metre of height. */
  private readonly k = computed(() => {
    const s = this.shape();
    const tallest = Math.max(s.high, s.high + s.groundDrop - s.drop) + 2;
    const lowest = Math.max(0, s.groundDrop);
    return Math.min(24, (GROUND - TOP_ROOM) / (tallest + lowest));
  });
  /**
   * The span fills the drawing. While the low palm is dragged it follows
   * the finger, the scale held from the drag's start; on release the
   * drawing fits the new span again.
   */
  private readonly drag = signal<{ x: number; kx: number } | null>(null);
  protected readonly x1 = computed(() => this.drag()?.x ?? X1);
  private readonly kx = computed(
    () => this.drag()?.kx ?? (X1 - X0) / this.shape().span,
  );

  /** y of a height in metres above the high palm's ground. */
  private y(m: number): number {
    return GROUND - m * this.k();
  }

  protected readonly highY = computed(() => this.y(this.shape().high));
  protected readonly lowY = computed(() =>
    this.y(this.shape().high - this.shape().drop),
  );
  protected readonly lowGroundY = computed(() =>
    this.y(-this.shape().groundDrop),
  );
  protected readonly midX = computed(() => (X0 + this.x1()) / 2);
  protected readonly riderY = computed(
    () => (this.highY() + this.lowY()) / 2 + this.shape().sag * this.k(),
  );
  protected readonly feetY = computed(
    () => this.riderY() + this.shape().hang * this.k(),
  );
  /** The groundline under the rider. */
  protected readonly midGroundY = computed(
    () => (GROUND + this.lowGroundY()) / 2,
  );

  /** The rider's feet over the whole span, from the result's positions. */
  protected readonly feetPath = computed(() => {
    const r = this.result();
    if (!r) return null;
    const hang = this.shape().hang;
    return r.positions
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'}${(X0 + p.xM * this.kx()).toFixed(1)} ${this.y(p.riderHeightM - hang).toFixed(1)}`,
      )
      .join(' ');
  });
  protected readonly lowest = computed(() => {
    const r = this.result();
    if (!r) return null;
    const x = X0 + r.minClearanceAtM * this.kx();
    const ground = this.y(
      (-this.shape().groundDrop * r.minClearanceAtM) / this.shape().span,
    );
    return {
      x,
      ground,
      feet: ground - r.minClearanceM * this.k(),
      ok: r.minClearanceM >= 0,
    };
  });

  protected palm(x: number, footY: number, topY: number): string {
    const top = topY - 1.2 * this.k();
    return `M${x} ${footY} C${x - 4} ${(footY + top) / 2} ${x + 4} ${(footY + top) / 2} ${x} ${top}`;
  }

  protected fronds(x: number, topY: number): string {
    const t = topY - 1.2 * this.k();
    const r = 22;
    return [
      `M${x} ${t} q${-r / 2} ${-r / 2} ${-r} ${r / 3}`,
      `M${x} ${t} q${r / 2} ${-r / 2} ${r} ${r / 3}`,
      `M${x} ${t} q${-r / 3} ${-r} ${-r * 0.7} ${-r * 0.5}`,
      `M${x} ${t} q${r / 3} ${-r} ${r * 0.7} ${-r * 0.5}`,
      `M${x} ${t} q0 ${-r} ${-4} ${-r * 0.9}`,
    ].join(' ');
  }

  protected dragSag(p: SvgPoint): void {
    const { min, max } = this.sagLimits();
    const chord = (this.highY() + this.lowY()) / 2;
    this.sagChange.emit(clamp(snap((p.y - chord) / this.k(), 0.05), min, max));
  }

  protected keySag(event: KeyboardEvent): void {
    const { min, max } = this.sagLimits();
    const next = stepByKey(event, this.shape().sag, 0.05, min, max, true);
    if (next !== null) this.sagChange.emit(next);
  }

  protected startSpan(): void {
    this.drag.set({ x: X1, kx: (X1 - X0) / this.shape().span });
  }

  protected dragSpan(p: SvgPoint): void {
    const d = this.drag();
    if (!d) return;
    const { min, max } = this.spanLimits();
    const span = clamp(snap((p.x - X0) / d.kx, 0.5), min, max);
    this.drag.set({ x: X0 + span * d.kx, kx: d.kx });
    this.spanChange.emit(span);
  }

  protected endSpan(): void {
    this.drag.set(null);
  }

  protected keySpan(event: KeyboardEvent): void {
    const { min, max } = this.spanLimits();
    const next = stepByKey(event, this.shape().span, 0.5, min, max);
    if (next !== null) this.spanChange.emit(next);
  }
}
