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

const CORNER_X = 70;
const CORNER_Y = 160;
/** Pixels per mm of leg. */
const K = 8;

/**
 * A fillet weld in section: two plates at a right angle, the weld's leg
 * and its throat, the thinnest part that carries the load. Drag the weld's
 * toe to change the leg.
 */
@Component({
  selector: 'ga-weld-diagram',
  imports: [SvgDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diagram.scss',
  template: `
    @let d = i18n.t().calc.diagram;
    <svg
      viewBox="0 0 420 220"
      role="group"
      [attr.aria-label]="d.weld(i18n.n(leg(), 1), i18n.n(throat(), 2))"
    >
      <!-- The plates -->
      <rect class="steel" x="20" [attr.y]="CORNER_Y" width="220" height="26" />
      <rect
        class="steel"
        [attr.x]="CORNER_X - 26"
        y="20"
        width="26"
        [attr.height]="CORNER_Y - 20"
      />
      <!-- The weld -->
      <path
        class="weld"
        [attr.d]="
          'M' +
          CORNER_X +
          ' ' +
          CORNER_Y +
          ' L' +
          (CORNER_X + px()) +
          ' ' +
          CORNER_Y +
          ' L' +
          CORNER_X +
          ' ' +
          (CORNER_Y - px()) +
          'Z'
        "
      />
      <!-- The throat: from the root square to the face -->
      <line
        class="dim"
        [attr.x1]="CORNER_X"
        [attr.y1]="CORNER_Y"
        [attr.x2]="CORNER_X + px() / 2"
        [attr.y2]="CORNER_Y - px() / 2"
        stroke-width="2"
      />
      <text
        class="label"
        [attr.x]="CORNER_X + px() / 2 + 8"
        [attr.y]="CORNER_Y - px() / 2 - 6"
      >
        a = {{ i18n.n(throat(), 2) }} mm
      </text>
      <text
        class="label muted"
        [attr.x]="CORNER_X + px() / 2"
        [attr.y]="CORNER_Y + 48"
        text-anchor="middle"
      >
        {{ d.leg(i18n.n(leg(), 1)) }}
      </text>

      <!-- The length, seen from above -->
      <rect class="steel" x="270" y="40" width="130" height="140" />
      <rect class="weld" x="270" y="40" [attr.width]="lengthPx()" height="14" />
      <text
        class="label"
        [attr.x]="270 + lengthPx() / 2"
        y="74"
        text-anchor="middle"
      >
        {{ d.length(i18n.n(length(), 0)) }}
      </text>

      <circle
        class="handle"
        [attr.cx]="CORNER_X + px()"
        [attr.cy]="CORNER_Y"
        r="11"
        tabindex="0"
        role="slider"
        [attr.aria-label]="d.dragLeg"
        [attr.aria-valuenow]="leg()"
        [attr.aria-valuemin]="limits().min"
        [attr.aria-valuemax]="limits().max"
        [attr.aria-valuetext]="i18n.n(leg(), 1) + ' mm'"
        (gaSvgDrag)="drag($event)"
        (keydown)="key($event)"
      />
    </svg>
  `,
})
export class WeldDiagram {
  readonly leg = input.required<number>();
  readonly length = input.required<number>();
  readonly limits = input.required<{ min: number; max: number }>();
  readonly lengthMax = input(600);
  readonly legChange = output<number>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly CORNER_X = CORNER_X;
  protected readonly CORNER_Y = CORNER_Y;
  protected readonly px = computed(() => clamp(this.leg(), 0, 16) * K);
  protected readonly throat = computed(() => this.leg() * Math.SQRT1_2);
  protected readonly lengthPx = computed(
    () => clamp(this.length() / this.lengthMax(), 0.05, 1) * 130,
  );

  protected drag(p: SvgPoint): void {
    const { min, max } = this.limits();
    this.legChange.emit(clamp(snap((p.x - CORNER_X) / K, 0.5), min, max));
  }

  protected key(event: KeyboardEvent): void {
    const { min, max } = this.limits();
    const next = stepByKey(event, this.leg(), 0.5, min, max);
    if (next !== null) this.legChange.emit(next);
  }
}
