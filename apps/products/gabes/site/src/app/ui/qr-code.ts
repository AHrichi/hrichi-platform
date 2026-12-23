import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { qrPath } from '@ah/products/gabes/domain/site';

/** Dark on white in every theme: scanners read that best. */
@Component({
  selector: 'gs-qr-code',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      role="img"
      [attr.aria-label]="label()"
      [attr.viewBox]="'0 0 ' + path().size + ' ' + path().size"
      shape-rendering="crispEdges"
    >
      <rect
        [attr.width]="path().size"
        [attr.height]="path().size"
        fill="#fff"
      />
      <path [attr.d]="path().d" fill="#111" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: auto;
      border-radius: 12px;
    }
  `,
})
export class QrCode {
  readonly text = input.required<string>();
  readonly label = input.required<string>();
  protected readonly path = computed(() => qrPath(this.text()));
}
