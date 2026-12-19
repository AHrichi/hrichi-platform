import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BuildI18n } from '../build/build-i18n';

/**
 * Signed in, but holding no role that opens a page yet (ADR-0039): says
 * so, and who can change it, instead of sending them round in circles.
 */
@Component({
  selector: 'ga-no-access-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().noAccess;
    <section class="panel" aria-labelledby="no-access-title">
      <h1 id="no-access-title">{{ t.title }}</h1>
      <p class="lead">{{ t.body }}</p>
    </section>
  `,
  styleUrl: '../build/build.scss',
})
export class NoAccessScreen {
  protected readonly i18n = inject(BuildI18n);
}
