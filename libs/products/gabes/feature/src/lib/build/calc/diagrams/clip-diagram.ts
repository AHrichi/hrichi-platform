import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { BuildI18n } from '../../build-i18n';

const START = 80;
const END = 405;

/**
 * The cable's end turned back round a thimble, with each clip where the
 * calculator puts it, saddles on the live side. Without positions, an
 * empty turn-back.
 */
@Component({
  selector: 'ga-clip-diagram',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diagram.scss',
  template: `
    @let d = i18n.t().calc.diagram;
    <svg viewBox="0 0 420 170" role="img" [attr.aria-label]="d.clips">
      <!-- Thimble and the cable round it -->
      <path
        class="steel"
        d="M80 55 C20 55 20 115 80 115"
        fill="none"
        stroke-width="10"
      />
      <path class="cable" d="M80 60 C32 60 32 110 80 110" />
      <line class="cable" x1="80" y1="60" [attr.x2]="END" y2="60" />
      <line class="cable" x1="80" y1="110" [attr.x2]="tailX()" y2="110" />
      <text class="label muted" [attr.x]="END - 4" y="46" text-anchor="end">
        {{ d.live }}
      </text>
      <text class="label muted" [attr.x]="tailX()" y="140" text-anchor="end">
        {{ d.tail }}
      </text>
      @for (x of xs(); track $index) {
        <rect
          class="steel"
          [attr.x]="x - 9"
          y="48"
          width="18"
          height="26"
          rx="3"
        />
        <path class="load" [attr.d]="'M' + (x - 9) + ' 110 q9 18 18 0'" />
        <text class="label" [attr.x]="x" y="34" text-anchor="middle">
          {{ i18n.n(positions()[$index] ?? 0, 0) }}
        </text>
      }
    </svg>
  `,
})
export class ClipDiagram {
  readonly positions = input<readonly number[]>([]);
  readonly turnBack = input<number | null>(null);

  protected readonly i18n = inject(BuildI18n);
  protected readonly END = END;
  /** Pixels per mm, so the turn-back fills the drawing. */
  private readonly k = computed(
    () => (END - 20 - START) / Math.max(this.turnBack() ?? 300, 1),
  );
  protected readonly tailX = computed(
    () => START + (this.turnBack() ?? 300) * this.k(),
  );
  protected readonly xs = computed(() =>
    this.positions().map((p) => START + p * this.k()),
  );
}
