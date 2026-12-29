import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A way from one thing to the next, with what carries it in between. */
@Component({
  selector: 'lt-flow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol>
      @for (stop of stops(); track $index) {
        <li>
          <span class="stop">{{ stop }}</span>
          @if (links()[$index]; as link) {
            <span class="link">{{ link }}</span>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
    }

    ol {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }

    .stop {
      padding-block: var(--space-2);
      padding-inline: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-accent-subtle);
      font-weight: var(--font-weight-semibold);
    }

    .link {
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }

    .link::after {
      content: ' →';
    }

    :host-context([dir='rtl']) .link::after {
      content: ' ←';
    }
  `,
})
export class LtFlow {
  readonly stops = input.required<readonly string[]>();
  /** What joins each stop to the next one. */
  readonly links = input.required<readonly string[]>();
}
