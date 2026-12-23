import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BUILT_IN_LOGO } from '@ah/products/gabes/domain/site';

/**
 * The park's logo in the app's header (the owner's, built into the app on
 * 2026-12-22; it was a drawn stand-in before). Decorative: the name next to
 * it says what it is. The service worker keeps it for offline use.
 */
@Component({
  selector: 'ga-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<img [src]="src" alt="" width="45" height="40" />`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      block-size: var(--space-8);
    }

    img {
      inline-size: auto;
      block-size: 100%;
      object-fit: contain;
    }
  `,
})
export class GabesMark {
  protected readonly src = BUILT_IN_LOGO;
}
