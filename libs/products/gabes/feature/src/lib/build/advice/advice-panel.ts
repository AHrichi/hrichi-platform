import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  AdviceContext,
  AdviceOption,
  Suggestion,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildAdvisor } from './build-advisor';

/**
 * "Suggest fixes": the assistant's picks from a fixed list, each with its
 * reason. An option the app can work out shows a Try button; the screen
 * recomputes it itself.
 */
@Component({
  selector: 'ga-advice-panel',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let a = t.advice;
    <button
      ahButton="secondary"
      type="button"
      [disabled]="asking()"
      (click)="ask()"
    >
      {{ asking() ? a.asking : t.calc.advice }}
    </button>
    @if (note()) {
      <p class="note" role="status">{{ note() }}</p>
    }
    @if (suggestions().length > 0) {
      <section class="advice" [attr.aria-label]="a.title">
        <h3>{{ a.title }}</h3>
        <p class="lead">{{ a.lead }}</p>
        <ol>
          @for (s of suggestions(); track s.option) {
            <li>
              <strong>{{ a.options[s.option] }}</strong>
              @if (s.why) {
                <span> — {{ s.why }}</span>
              }
              @if (tryable().includes(s.option)) {
                <button
                  ahButton="ghost"
                  size="sm"
                  type="button"
                  (click)="tried.emit(s.option)"
                >
                  {{ a.tryIt }}
                </button>
              }
            </li>
          }
        </ol>
      </section>
    }
  `,
  styles: `
    .advice {
      margin-block-start: var(--space-3);
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
    }
    .lead,
    .note {
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }
    li + li {
      margin-block-start: var(--space-2);
    }
  `,
})
export class AdvicePanel {
  protected readonly i18n = inject(BuildI18n);
  private readonly advisor = inject(BuildAdvisor);

  readonly context = input.required<AdviceContext>();
  /** Options the screen can recompute itself. */
  readonly tryable = input<readonly AdviceOption[]>([]);
  readonly tried = output<AdviceOption>();

  protected readonly asking = signal(false);
  protected readonly note = signal('');
  protected readonly suggestions = signal<readonly Suggestion[]>([]);

  protected async ask(): Promise<void> {
    const a = this.i18n.t().advice;
    this.asking.set(true);
    this.note.set('');
    try {
      const r = await this.advisor.suggest(this.context(), this.i18n.lang());
      if (r.ok) {
        this.suggestions.set(r.suggestions);
      } else {
        this.suggestions.set([]);
        this.note.set(a[r.reason]);
      }
    } finally {
      this.asking.set(false);
    }
  }
}
