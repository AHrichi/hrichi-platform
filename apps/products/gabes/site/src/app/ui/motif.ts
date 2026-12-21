import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { MOTIFS, type MotifId } from '@ah/products/gabes/domain/site';

/**
 * One of the season's drawings (`season-motifs.ts`), in the current colour.
 * Decoration only: hidden from screen readers, the text beside it says it.
 */
@Component({
  selector: 'gs-motif',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', class: 'gs-motif' },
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
      flex: none;
      line-height: 0;
      vertical-align: -0.15em;
    }
    svg {
      inline-size: 100%;
      block-size: 100%;
      overflow: visible;
    }
  `,
})
export class Motif {
  readonly name = input.required<MotifId>();
  protected readonly strokes = computed(() => MOTIFS[this.name()]);
}
