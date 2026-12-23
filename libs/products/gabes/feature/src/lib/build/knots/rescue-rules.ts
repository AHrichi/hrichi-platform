import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { RESCUE_RULES } from '@ah/products/gabes/domain/howto';
import { BuildI18n } from '../build-i18n';

/**
 * What comes before any rescue. Open on every rescue knot, however someone
 * got there (the list, the search, a printed code); one tap away elsewhere.
 */
@Component({
  selector: 'ga-rescue-rules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="panel" data-tone="bad" [open]="open()">
      <summary>{{ i18n.t().knots.rules }}</summary>
      <ul class="facts">
        @for (r of rules; track $index) {
          <li>{{ i18n.local(r) }}</li>
        }
      </ul>
    </details>
  `,
  styleUrl: '../build.scss',
  styles: `
    summary {
      min-block-size: 1.75rem;
      font-size: var(--font-size-400);
      font-weight: var(--font-weight-semibold);
      cursor: pointer;
    }
  `,
})
export class RescueRules {
  protected readonly i18n = inject(BuildI18n);
  protected readonly rules = RESCUE_RULES;
  readonly open = input(false);
}
