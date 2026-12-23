import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import type { HelpKey } from './i18n/page-help.en';
import { PageHelp } from './page-help';

/**
 * The one line under a page's title: what the page is for (ADR-0052). How
 * it works is behind the "?" at the top, so it isn't in the way each time.
 */
@Component({
  selector: 'ga-lead',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>{{ help.t().pages[page()].line }}</p>`,
  styles: `
    p {
      margin: 0 0 var(--space-4);
      color: var(--color-text-muted);
    }
  `,
})
export class PageLead {
  protected readonly help = inject(PageHelp);
  readonly page = input.required<HelpKey>();
}
