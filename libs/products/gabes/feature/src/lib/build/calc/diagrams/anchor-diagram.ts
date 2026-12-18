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

const GROUND = 110;
const LEFT = 70;
/** The cable drawn from the block, px. */
const CABLE = 190;

/**
 * A ground anchor in section: a concrete block, the soil over it when it
 * is buried, and the cable leaving it at its angle, with what that angle
 * makes of the pull: a lift and a drag. Drag the cable's end to change
 * its angle.
 */
@Component({
  selector: 'ga-anchor-diagram',
  imports: [SvgDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diagram.scss',
  template: `
    @let d = i18n.t().calc.diagram;
    <svg
      viewBox="0 0 420 240"
      role="group"
      [attr.aria-label]="
        d.anchor(
          i18n.n(length(), 2),
          i18n.n(height(), 2),
          i18n.n(cover(), 2),
          i18n.n(angle(), 0)
        )
      "
    >
      <rect
        class="ground"
        x="0"
        [attr.y]="GROUND"
        width="420"
        [attr.height]="240 - GROUND"
      />
      @if (cover() > 0) {
        <rect
          class="bent"
          [attr.x]="LEFT"
          [attr.y]="GROUND"
          [attr.width]="w()"
          [attr.height]="top() - GROUND"
        />
      }
      <rect
        class="concrete"
        [attr.x]="LEFT"
        [attr.y]="top()"
        [attr.width]="w()"
        [attr.height]="h()"
      />
      <text
        class="label muted"
        [attr.x]="LEFT + w() / 2"
        [attr.y]="top() + h() / 2 + 5"
        text-anchor="middle"
      >
        {{ i18n.n(length(), 2) }} × {{ i18n.n(height(), 2) }} m
      </text>
      <line
        class="cable"
        [attr.x1]="start().x"
        [attr.y1]="start().y"
        [attr.x2]="end().x"
        [attr.y2]="end().y"
      />
      @if (lift() !== null) {
        <line
          class="load"
          [attr.x1]="end().x"
          [attr.y1]="end().y"
          [attr.x2]="end().x"
          [attr.y2]="start().y"
        />
        <line
          class="dim"
          [attr.x1]="start().x"
          [attr.y1]="start().y"
          [attr.x2]="end().x"
          [attr.y2]="start().y"
        />
        <text class="label bad" [attr.x]="end().x + 8" [attr.y]="mid()">
          {{ d.lift(i18n.n(lift() ?? 0, 1)) }}
        </text>
        <text
          class="label bad"
          [attr.x]="(start().x + end().x) / 2"
          [attr.y]="start().y - 8"
          text-anchor="middle"
        >
          {{ d.drag(i18n.n(drag() ?? 0, 1)) }}
        </text>
      }
      <text class="label" [attr.x]="start().x + 30" [attr.y]="start().y + 20">
        {{ i18n.n(angle(), 0) }}°
      </text>
      <circle
        class="handle"
        [attr.cx]="end().x"
        [attr.cy]="end().y"
        r="11"
        tabindex="0"
        role="slider"
        [attr.aria-label]="d.dragAngle"
        [attr.aria-valuenow]="angle()"
        [attr.aria-valuemin]="0"
        [attr.aria-valuemax]="90"
        [attr.aria-valuetext]="i18n.n(angle(), 0) + '°'"
        (gaSvgDrag)="dragTo($event)"
        (keydown)="key($event)"
      />
    </svg>
  `,
})
export class AnchorDiagram {
  readonly length = input.required<number>();
  readonly height = input.required<number>();
  readonly cover = input.required<number>();
  readonly angle = input.required<number>();
  /** The pull, kN, to show its lift and drag; null: not given yet. */
  readonly force = input<number | null>(null);
  readonly angleChange = output<number>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly GROUND = GROUND;
  protected readonly LEFT = LEFT;

  /** Pixels per metre: the block and its cover always fit. */
  private readonly k = computed(() =>
    Math.min(
      60,
      120 / clamp(this.length(), 0.2, 6),
      115 / clamp(this.height() + this.cover(), 0.2, 6),
    ),
  );
  protected readonly w = computed(
    () => clamp(this.length(), 0.2, 6) * this.k(),
  );
  protected readonly h = computed(
    () => clamp(this.height(), 0.2, 6) * this.k(),
  );
  protected readonly top = computed(
    () => GROUND + clamp(this.cover(), 0, 6) * this.k(),
  );
  protected readonly start = computed(() => ({
    x: LEFT + this.w(),
    y: this.top(),
  }));
  protected readonly end = computed(() => {
    const a = (clamp(this.angle(), 0, 90) * Math.PI) / 180;
    const s = this.start();
    return { x: s.x + CABLE * Math.cos(a), y: s.y - CABLE * Math.sin(a) };
  });
  protected readonly mid = computed(() => (this.start().y + this.end().y) / 2);
  protected readonly lift = computed(() => {
    const f = this.force();
    return f === null ? null : f * Math.sin((this.angle() * Math.PI) / 180);
  });
  protected readonly drag = computed(() => {
    const f = this.force();
    return f === null ? null : f * Math.cos((this.angle() * Math.PI) / 180);
  });

  protected dragTo(p: SvgPoint): void {
    const s = this.start();
    const deg = (Math.atan2(s.y - p.y, p.x - s.x) * 180) / Math.PI;
    this.angleChange.emit(clamp(snap(deg, 1), 0, 90));
  }

  protected key(event: KeyboardEvent): void {
    const next = stepByKey(event, this.angle(), 1, 0, 90);
    if (next !== null) this.angleChange.emit(next);
  }
}
