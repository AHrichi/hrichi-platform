import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

/** Vial geometry, in viewBox units. */
const VIAL = { size: 120, c: 60, r: 54, bubble: 11 } as const;

/**
 * A round spirit level, for a reading that comes from a sensor: the bubble
 * drifts toward the raised side and turns to the success colour once both
 * angles are within `tolerance`.
 *
 * `along` is the tilt of the top edge (positive: the top is raised, the
 * bubble goes up); `across` the tilt of the side (positive: the right side
 * is raised, the bubble goes right). Both are physical, so they don't swap
 * in a right-to-left page. Past `range` degrees the bubble stops at the rim.
 *
 * It only shows a value: the reading itself belongs in text nearby, and
 * `valueText` puts it in the accessible name.
 */
@Component({
  selector: 'ah-bubble-level',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.viewBox]="'0 0 ' + vial.size + ' ' + vial.size"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        class="glass"
        [attr.cx]="vial.c"
        [attr.cy]="vial.c"
        [attr.r]="vial.r"
      />
      <circle
        class="ring"
        [attr.cx]="vial.c"
        [attr.cy]="vial.c"
        [attr.r]="ringR()"
      />
      <line
        class="cross"
        [attr.x1]="vial.c - vial.r"
        [attr.x2]="vial.c + vial.r"
        [attr.y1]="vial.c"
        [attr.y2]="vial.c"
      />
      <line
        class="cross"
        [attr.y1]="vial.c - vial.r"
        [attr.y2]="vial.c + vial.r"
        [attr.x1]="vial.c"
        [attr.x2]="vial.c"
      />
      <circle
        class="bubble"
        [attr.r]="vial.bubble"
        [attr.cx]="vial.c"
        [attr.cy]="vial.c"
        [style.transform]="
          'translate(' + offset().x + 'px, ' + offset().y + 'px)'
        "
      />
    </svg>
  `,
  styleUrl: './bubble-level.scss',
  host: {
    class: 'ah-bubble-level',
    role: 'img',
    '[attr.aria-label]': 'name()',
    '[class.is-level]': 'level()',
  },
})
export class BubbleLevel {
  readonly label = input.required<string>();
  /** Tilt of the top edge, degrees. */
  readonly along = input(0);
  /** Tilt of the side, degrees. */
  readonly across = input(0);
  /** Degrees at which the bubble reaches the rim. */
  readonly range = input(10);
  /** Within this many degrees on both axes counts as level. */
  readonly tolerance = input(0.5);
  /** The reading in words, for the accessible name. */
  readonly valueText = input('');

  protected readonly vial = VIAL;
  private readonly travel = VIAL.r - VIAL.bubble - 2;

  protected readonly level = computed(
    () =>
      Math.abs(this.along()) <= this.tolerance() &&
      Math.abs(this.across()) <= this.tolerance(),
  );

  protected readonly ringR = computed(() => {
    const range = this.range() > 0 ? this.range() : 10;
    return Math.max(
      VIAL.bubble + 2,
      Math.min(VIAL.r, VIAL.bubble + (this.tolerance() / range) * this.travel),
    );
  });

  /** Where the bubble sits, kept inside the rim. */
  protected readonly offset = computed(() => {
    const range = this.range() > 0 ? this.range() : 10;
    const finite = (n: number) => (Number.isFinite(n) ? n : 0);
    let x = (finite(this.across()) / range) * this.travel;
    let y = (-finite(this.along()) / range) * this.travel;
    const length = Math.hypot(x, y);
    if (length > this.travel) {
      x = (x / length) * this.travel;
      y = (y / length) * this.travel;
    }
    return { x: round(x), y: round(y) };
  });

  protected readonly name = computed(() =>
    this.valueText() ? `${this.label()}: ${this.valueText()}` : this.label(),
  );
}

function round(n: number): number {
  return Math.round(n * 100) / 100 || 0;
}
