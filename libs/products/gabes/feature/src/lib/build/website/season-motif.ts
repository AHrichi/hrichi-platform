import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { MOTIFS, type MotifId } from '@ah/products/gabes/domain/site';

/** A season drawing, as the website shows it (`season-motifs.ts`). */
@Component({
  selector: 'ga-season-motif',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      focusable="false"
    >
      @for (s of strokes(); track $index) {
        <path
          [attr.d]="s.d"
          [attr.fill]="s.fill ? 'currentColor' : null"
          [attr.stroke]="s.fill ? 'none' : null"
          [attr.transform]="s.rotate ? 'rotate(' + s.rotate + ' 12 12)' : null"
        />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      inline-size: 1em;
      block-size: 1em;
      line-height: 0;
    }
    svg {
      inline-size: 100%;
      block-size: 100%;
      overflow: visible;
    }
  `,
})
export class SeasonMotif {
  readonly name = input.required<MotifId>();
  protected readonly strokes = computed(() => MOTIFS[this.name()]);
}
