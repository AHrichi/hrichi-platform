import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { BuildI18n } from '../../build-i18n';
import { clamp, snap, stepByKey, SvgDrag, type SvgPoint } from './svg-drag';

const GROUND = 220;
const CX = 150;
/** Top of the drawing: the tallest height drawn sits here. */
const TOP = 24;

/**
 * A palm from the side: its trunk (as wide as measured, thinning to the
 * attachment), the cable's pull at the attachment, and the weakest
 * section the estimate found. Drag the attachment to change its height.
 */
@Component({
  selector: 'ga-palm-diagram',
  imports: [SvgDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diagram.scss',
  template: `
    @let d = i18n.t().calc.diagram;
    <svg
      viewBox="0 0 420 240"
      role="group"
      [attr.aria-label]="d.palm(i18n.n(attach(), 1), i18n.n(baseCm(), 0))"
    >
      <rect class="ground" x="0" [attr.y]="GROUND" width="420" height="20" />
      <!-- The trunk, leaning as measured -->
      <g [attr.transform]="'rotate(' + lean() + ' ' + CX + ' ' + GROUND + ')'">
        <path class="trunk" [attr.d]="trunk()" />
        @for (f of fronds(); track $index) {
          <path class="frond" [attr.d]="f" />
        }
        @if (critical() !== null) {
          <line
            class="critical"
            [attr.x1]="CX - 40"
            [attr.x2]="CX + 40"
            [attr.y1]="y(critical() ?? 0)"
            [attr.y2]="y(critical() ?? 0)"
          />
          <text
            class="label bad"
            [attr.x]="CX - 46"
            [attr.y]="y(critical() ?? 0) - 4"
            text-anchor="end"
          >
            {{ d.weakest(i18n.n(critical() ?? 0, 1)) }}
          </text>
        }
        <!-- The pull -->
        <line
          class="load"
          [attr.x1]="CX + halfAt(attach())"
          [attr.x2]="CX + halfAt(attach()) + 90"
          [attr.y1]="y(attach())"
          [attr.y2]="y(attach()) + 22"
        />
        <polygon class="load-head" [attr.points]="arrowHead()" />
        @if (capacity() !== null) {
          <text
            class="label"
            [attr.x]="CX + halfAt(attach()) + 96"
            [attr.y]="y(attach()) + 26"
          >
            ≤ {{ i18n.n(capacity() ?? 0, 2) }} kN
          </text>
        }
        <line
          class="dim"
          [attr.x1]="CX - 60"
          [attr.x2]="CX - 60"
          [attr.y1]="GROUND"
          [attr.y2]="y(attach())"
        />
        <text
          class="label"
          [attr.x]="CX - 66"
          [attr.y]="(GROUND + y(attach())) / 2"
          text-anchor="end"
        >
          {{ i18n.n(attach(), 1) }} m
        </text>
        <circle
          class="handle"
          [attr.cx]="CX + halfAt(attach())"
          [attr.cy]="y(attach())"
          r="11"
          tabindex="0"
          role="slider"
          [attr.aria-label]="d.dragAttach"
          [attr.aria-valuenow]="attach()"
          [attr.aria-valuemin]="limits().min"
          [attr.aria-valuemax]="limits().max"
          [attr.aria-valuetext]="i18n.n(attach(), 1) + ' m'"
          (gaSvgDrag)="drag($event)"
          (keydown)="key($event)"
        />
      </g>
    </svg>
  `,
  styles: `
    .trunk {
      fill: color-mix(
        in srgb,
        var(--color-warning-default) 35%,
        var(--color-bg-surface)
      );
      stroke: var(--color-text-muted);
      stroke-width: 1.5;
    }

    .frond {
      fill: none;
      stroke: var(--color-success-default);
      stroke-width: 3;
      stroke-linecap: round;
    }

    .critical {
      stroke: var(--color-danger-default);
      stroke-width: 2.5;
      stroke-dasharray: 6 4;
    }

    .bad {
      fill: var(--color-danger-default);
    }

    .load {
      stroke: var(--color-accent-default);
      stroke-width: 3;
    }

    .load-head {
      fill: var(--color-accent-default);
    }
  `,
})
export class PalmDiagram {
  /** Attachment height, m. */
  readonly attach = input.required<number>();
  /** The palm's height, m; null: drawn a little above the attachment. */
  readonly height = input<number | null>(null);
  readonly baseCm = input.required<number>();
  readonly attachCm = input<number | null>(null);
  readonly lean = input(0);
  /** The weakest section's height, m, once worked out. */
  readonly critical = input<number | null>(null);
  readonly capacity = input<number | null>(null);
  readonly limits = input.required<{ min: number; max: number }>();
  readonly attachChange = output<number>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly GROUND = GROUND;
  protected readonly CX = CX;

  private readonly topM = computed(() =>
    Math.max(this.height() ?? 0, this.attach() + 1.5, 4),
  );
  /** Pixels per metre, up the trunk. */
  private readonly k = computed(() => (GROUND - TOP - 30) / this.topM());

  protected y(m: number): number {
    return GROUND - m * this.k();
  }

  /** Half the trunk's drawn width at a height: widened, so the girth shows. */
  protected halfAt(m: number): number {
    const base = this.baseCm() / Math.PI;
    const top = (this.attachCm() ?? this.baseCm()) / Math.PI;
    const h = this.attach();
    const d =
      m <= 1 || h <= 1
        ? base
        : base + ((top - base) * Math.min(m - 1, h - 1)) / (h - 1);
    return clamp(d * 0.4, 4, 28);
  }

  protected readonly trunk = computed(() => {
    const top = this.topM();
    const pts: string[] = [];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const m = (top * i) / steps;
      pts.push(`${CX + this.halfAt(m)} ${this.y(m)}`);
    }
    for (let i = steps; i >= 0; i--) {
      const m = (top * i) / steps;
      pts.push(`${CX - this.halfAt(m)} ${this.y(m)}`);
    }
    return 'M' + pts.join(' L') + 'Z';
  });

  protected readonly fronds = computed(() => {
    const y = this.y(this.topM());
    return [-1, -0.5, 0, 0.5, 1].map(
      (s) =>
        `M${CX} ${y} Q${CX + s * 45} ${y - 30} ${CX + s * 80} ${y + 10 - Math.abs(s) * 2}`,
    );
  });

  protected readonly arrowHead = computed(() => {
    const x = CX + this.halfAt(this.attach()) + 90;
    const y = this.y(this.attach()) + 22;
    return `${x + 10} ${y + 2.4} ${x - 3} ${y - 7} ${x - 1} ${y + 8}`;
  });

  protected drag(p: SvgPoint): void {
    const { min, max } = this.limits();
    // Along the trunk, which leans by the measured angle.
    const along = (GROUND - p.y) / Math.cos((this.lean() * Math.PI) / 180);
    this.attachChange.emit(clamp(snap(along / this.k(), 0.1), min, max));
  }

  protected key(event: KeyboardEvent): void {
    const { min, max } = this.limits();
    const next = stepByKey(event, this.attach(), 0.1, min, max);
    if (next !== null) this.attachChange.emit(next);
  }
}
