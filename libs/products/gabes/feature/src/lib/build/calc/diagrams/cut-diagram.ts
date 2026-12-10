import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import type { CutPlan } from '@ah/products/gabes/domain';
import { BuildI18n } from '../../build-i18n';

const X0 = 6;
const BAR_W = 408;
const ROW = 34;

/** Each length to buy as a bar, its pieces in order and the offcut. */
@Component({
  selector: 'ga-cut-diagram',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './diagram.scss',
  template: `
    @let d = i18n.t().calc.diagram;
    <svg
      [attr.viewBox]="'0 0 420 ' + height()"
      role="img"
      [attr.aria-label]="d.cuts(i18n.n(plan().bars.length, 0))"
    >
      @for (bar of rows(); track $index) {
        @for (cut of bar.cuts; track $index) {
          <rect
            class="piece"
            [attr.x]="cut.x"
            [attr.y]="bar.y"
            [attr.width]="cut.w"
            height="24"
            rx="2"
          />
          @if (cut.w > 40) {
            <text
              class="label"
              [attr.x]="cut.x + cut.w / 2"
              [attr.y]="bar.y + 17"
              text-anchor="middle"
              font-size="12"
            >
              {{ cut.label }}
            </text>
          }
        }
        <rect
          class="offcut"
          [attr.x]="bar.offX"
          [attr.y]="bar.y"
          [attr.width]="bar.offW"
          height="24"
        />
      }
    </svg>
  `,
})
export class CutDiagram {
  readonly plan = input.required<CutPlan>();
  readonly stock = input.required<number>();
  readonly kerf = input(0);

  protected readonly i18n = inject(BuildI18n);
  protected readonly height = computed(
    () => Math.max(1, this.plan().bars.length) * ROW + 4,
  );
  protected readonly rows = computed(() => {
    const k = BAR_W / this.stock();
    return this.plan().bars.map((bar, i) => {
      let x = X0;
      const cuts = bar.cuts.map((c, j) => {
        if (j > 0) x += this.kerf() * k;
        const out = { x, w: c.lengthMm * k, label: c.label };
        x += c.lengthMm * k;
        return out;
      });
      return {
        y: 4 + i * ROW,
        cuts,
        offX: X0 + BAR_W - bar.offcutMm * k,
        offW: bar.offcutMm * k,
      };
    });
  });
}
