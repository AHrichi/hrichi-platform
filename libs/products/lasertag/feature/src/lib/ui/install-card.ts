import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AhButton } from '@ah/ui';
import { EVENING_EN } from '../i18n/evening-words';
import { AppInstall } from '../state/app-install';

/** Offers to put the app on the phone, once, where it can be done. */
@Component({
  selector: 'lt-install-card',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (install.way(); as way) {
      <section aria-labelledby="install-title" lang="en" dir="ltr">
        <h2 id="install-title">{{ words.title }}</h2>
        <p>{{ words.text }}</p>
        @if (way === 'by-hand') {
          <p>{{ words.iphone }}</p>
        }
        <div class="actions">
          @if (way === 'button') {
            <button ahButton type="button" (click)="install.add()">
              {{ words.button }}
            </button>
          }
          <button ahButton="ghost" type="button" (click)="install.notNow()">
            {{ words.later }}
          </button>
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    section {
      display: grid;
      gap: var(--space-3);
      padding: var(--space-5);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
    }

    h2,
    p {
      margin: 0;
    }

    h2 {
      font-size: var(--font-size-400);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
    }
  `,
})
export class InstallCard {
  protected readonly install = inject(AppInstall);
  protected readonly words = EVENING_EN.install;
}
