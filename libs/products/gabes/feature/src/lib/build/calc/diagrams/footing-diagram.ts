import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import type { FootingShape } from '@ah/products/gabes/domain';
import { BuildI18n } from '../../build-i18n';
import { clamp, snap, stepByKey, SvgDrag, type SvgPoint } from './svg-drag';

const GROUND = 50;
const CX = 120;
/** Pixels per metre. */
const K = 62;

/**
 * A footing in section and from above: round or square, its size and
 * depth, and a post set in it. Drag the bottom of the hole to change the
 * depth.
 */
@Component({
  selector: 'ga-footing-diagram',
  imports: [SvgDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diagram.scss',
  template: `
    @let d = i18n.t().calc.diagram;
    <svg
      viewBox="0 0 420 240"
      role="group"
      [attr.aria-label]="
        d.footing(i18n.n(count(), 0), i18n.n(size(), 2), i18n.n(depth(), 2))
      "
    >
      <rect
        class="ground"
        x="0"
        [attr.y]="GROUND"
        width="270"
        [attr.height]="240 - GROUND"
      />
      <rect
        class="concrete"
        [attr.x]="CX - w() / 2"
        [attr.y]="GROUND"
        [attr.width]="w()"
        [attr.height]="h()"
      />
      <rect
        class="member"
        [attr.x]="CX - 9"
        [attr.y]="GROUND - 40"
        width="18"
        [attr.height]="h() + 30"
      />
      <line
        class="dim"
        [attr.x1]="CX - w() / 2"
        [attr.x2]="CX + w() / 2"
        [attr.y1]="GROUND - 14"
        [attr.y2]="GROUND - 14"
      />
      <text
        class="label"
        [attr.x]="CX"
        [attr.y]="GROUND - 20"
        text-anchor="middle"
      >
        {{ i18n.n(size(), 2) }} m
      </text>
      <text
        class="label"
        [attr.x]="CX + w() / 2 + 10"
        [attr.y]="GROUND + h() / 2"
      >
        {{ d.depth(i18n.n(depth(), 2)) }}
      </text>

      <!-- From above -->
      @if (shape() === 'round') {
        <circle class="concrete" cx="350" cy="120" [attr.r]="w() / 2" />
      } @else {
        <rect
          class="concrete"
          [attr.x]="350 - w() / 2"
          [attr.y]="120 - w() / 2"
          [attr.width]="w()"
          [attr.height]="w()"
        />
      }
      <text class="label muted" x="350" y="225" text-anchor="middle">
        × {{ i18n.n(count(), 0) }}
      </text>

      <circle
        class="handle"
        [attr.cx]="CX"
        [attr.cy]="GROUND + h()"
        r="11"
        tabindex="0"
        role="slider"
        [attr.aria-label]="d.dragDepth"
        [attr.aria-valuenow]="depth()"
        [attr.aria-valuemin]="limits().min"
        [attr.aria-valuemax]="limits().max"
        [attr.aria-valuetext]="i18n.n(depth(), 2) + ' m'"
        (gaSvgDrag)="drag($event)"
        (keydown)="key($event)"
      />
    </svg>
  `,
})
export class FootingDiagram {
  readonly shape = input.required<FootingShape>();
  readonly count = input.required<number>();
  readonly size = input.required<number>();
  readonly depth = input.required<number>();
  readonly limits = input.required<{ min: number; max: number }>();
  readonly depthChange = output<number>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly GROUND = GROUND;
  protected readonly CX = CX;
  protected readonly w = computed(() => clamp(this.size(), 0.1, 2) * K);
  protected readonly h = computed(() => clamp(this.depth(), 0.1, 2.6) * K);

  protected drag(p: SvgPoint): void {
    const { min, max } = this.limits();
    this.depthChange.emit(clamp(snap((p.y - GROUND) / K, 0.05), min, max));
  }

  protected key(event: KeyboardEvent): void {
    const { min, max } = this.limits();
    const next = stepByKey(event, this.depth(), 0.05, min, max, true);
    if (next !== null) this.depthChange.emit(next);
  }
}
