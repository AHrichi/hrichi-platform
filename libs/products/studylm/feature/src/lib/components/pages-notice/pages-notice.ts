import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { AhButton } from '@ah/ui';
import { injectStudyFlowWords } from '../../i18n/study-flow-words';

/**
 * Says that the official pages can't be read for now (ADR-0062): when they
 * are tried again, or, once StudyLM gave up, that the learner may have it
 * written from memory.
 */
@Component({
  selector: 'studylm-pages-notice',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (waiting(); as text) {
      <p>{{ text }}</p>
    } @else {
      <p role="alert">{{ named(copy().stillBusy) }}</p>
      <div class="actions">
        @if (canRetry()) {
          <button
            type="button"
            ahButton="primary"
            size="sm"
            (click)="retry.emit()"
          >
            {{ copy().tryAgain }}
          </button>
        }
        <button
          type="button"
          ahButton="secondary"
          size="sm"
          (click)="fromMemory.emit()"
        >
          {{ named(copy().fromMemory) }}
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
      font-size: var(--font-size-200);
    }
    p {
      max-inline-size: 60ch;
      margin: 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class PagesNotice {
  /** When the pages are tried again; null once StudyLM gave up. */
  readonly until = input.required<number | null>();
  /** What is being written, where more than one thing can be. */
  readonly what = input<string>();
  /** Offers another try as well; not where a button for it is next to this. */
  readonly canRetry = input(false);
  readonly retry = output<void>();
  readonly fromMemory = output<void>();

  private readonly words = injectStudyFlowWords();
  protected readonly copy = computed(() => this.words.flow().pages);
  protected readonly waiting = computed(() => {
    const at = this.until();
    return at === null
      ? null
      : this.named(
          this.words.fill(this.copy().waiting, { time: this.words.time(at) }),
        );
  });

  protected named(text: string): string {
    const what = this.what();
    return what ? `${what}: ${text}` : text;
  }
}
