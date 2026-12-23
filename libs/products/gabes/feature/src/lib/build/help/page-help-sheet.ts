import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  model,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { AhButton, AhModal } from '@ah/ui';
import { filter, map } from 'rxjs';
import { helpKeyAt, PageHelp } from './page-help';

/**
 * The "?" at the top of every page: what this page is for and how it works,
 * in three steps, then the tour and its video for whoever wants to see it
 * done. On a phone it comes up from the bottom.
 */
@Component({
  selector: 'ga-page-help',
  imports: [AhButton, AhModal, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = help.t();
    <ah-modal
      [(open)]="open"
      size="sm"
      [title]="t.title"
      [closeLabel]="t.close"
    >
      <div tabindex="-1" data-autofocus class="body">
        @if (text(); as page) {
          <p>{{ page.line }}</p>
          <ol>
            @for (step of page.steps; track step) {
              <li>{{ step }}</li>
            }
          </ol>
          <button ahButton type="button" (click)="show()">{{ t.show }}</button>
        }
        <a ahButton="ghost" routerLink="/tour" (click)="open.set(false)">{{
          t.tours
        }}</a>
      </div>
    </ah-modal>
  `,
  styles: `
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    .body:focus {
      outline: none;
    }

    p {
      margin: 0;
      color: var(--color-text-muted);
    }

    ol {
      display: grid;
      gap: var(--space-3);
      margin: 0 0 var(--space-2);
      padding: 0;
      list-style: none;
      counter-reset: step;
    }

    li {
      display: grid;
      grid-template-columns: 1.75rem minmax(0, 1fr);
      gap: var(--space-3);
      align-items: start;
      counter-increment: step;
    }

    li::before {
      content: counter(step);
      display: grid;
      place-items: center;
      block-size: 1.75rem;
      border-radius: var(--radius-pill);
      background: var(--color-accent-solid);
      color: var(--color-accent-on-solid);
      font-weight: var(--font-weight-semibold);
    }
  `,
})
export class PageHelpSheet {
  protected readonly help = inject(PageHelp);
  private readonly router = inject(Router);

  readonly open = model(false);
  /** "Show me on the page": the tour, from this page's step. */
  readonly tour = output<void>();

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  protected readonly text = computed(() => {
    const key = helpKeyAt(this.url());
    return key ? this.help.t().pages[key] : null;
  });

  protected show(): void {
    this.open.set(false);
    this.tour.emit();
  }
}
