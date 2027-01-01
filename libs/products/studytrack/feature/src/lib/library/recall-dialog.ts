import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  ANSWER_MAX,
  QUESTION_MAX,
  RECALL_MAX,
} from '@ah/products/studytrack/domain';
import { AhButton, AhModal } from '@ah/ui';
import type { DraftCard } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import { StudySession } from './study-session';

/** Questions one session may leave for review. */
export const DRAFTS_MAX = 5;

/**
 * The step between Log and the log (ADR-0038): the learner writes what they
 * remember, book closed, and may turn it into questions to review later.
 * Retrieval is what makes study stick; rereading and highlighting mostly
 * don't (Dunlosky et al. 2013). Everything here is optional: Log works
 * with the box empty.
 */
@Component({
  selector: 'st-recall-dialog',
  imports: [AhButton, AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      [(open)]="session.wrapping"
      [title]="'What do you remember?'"
      [eyebrow]="eyebrow()"
      closeLabel="Keep studying"
    >
      <p class="lead st-small">
        Close the book or pause the video first. In your own words and from
        memory, write the main ideas. The effort of recalling is what makes them
        stick; look back once you've written.
      </p>
      <label class="st-field">
        What you recall
        <textarea
          rows="6"
          [attr.maxlength]="recallMax"
          placeholder="The ideas, how they connect, and what you'd still get wrong"
          [value]="recall()"
          (input)="recall.set(value($event))"
        ></textarea>
      </label>

      <section class="cards" aria-labelledby="st-recall-cards">
        <h3 id="st-recall-cards" class="sub">Questions to review later</h3>
        <p class="st-small st-muted">
          One idea a question, like "Why is a mutable default argument shared
          between calls?" They come back tomorrow, then further apart each time
          you know them.
        </p>
        @if (drafts().length) {
          <ol class="drafts">
            @for (d of drafts(); track $index) {
              <li class="st-small">
                <span class="q">{{ d.q }}</span>
                <button
                  class="st-x"
                  type="button"
                  [attr.aria-label]="'Remove the question: ' + d.q"
                  (click)="remove($index)"
                >
                  ×
                </button>
              </li>
            }
          </ol>
        }
        @if (drafts().length < draftsMax) {
          <div class="new">
            <label class="st-field">
              Question
              <input
                type="text"
                [attr.maxlength]="questionMax"
                [value]="q()"
                (input)="q.set(value($event))"
                (keydown.enter)="$event.preventDefault(); add()"
              />
            </label>
            <label class="st-field">
              Answer
              <textarea
                rows="2"
                [attr.maxlength]="answerMax"
                [value]="a()"
                (input)="a.set(value($event))"
              ></textarea>
            </label>
            <button
              ahButton="secondary"
              size="sm"
              type="button"
              [disabled]="!q().trim()"
              (click)="add()"
            >
              Add the question
            </button>
          </div>
        }
      </section>

      <div modal-actions class="actions">
        <button ahButton="ghost" type="button" (click)="keepStudying()">
          Keep studying
        </button>
        <button ahButton type="button" (click)="log()">
          {{ logLabel() }}
        </button>
      </div>
    </ah-modal>
  `,
  styles: `
    .lead {
      margin: 0 0 var(--space-3);
    }

    .cards {
      display: grid;
      gap: var(--space-2);
      margin-block-start: var(--space-4);
      padding-block-start: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);

      p {
        margin: 0;
      }
    }

    .sub {
      margin: 0;
      font-size: var(--font-size-300);
    }

    .drafts {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding-inline-start: var(--space-5);

      li {
        display: flex;
        gap: var(--space-2);
        align-items: center;
        justify-content: space-between;
      }
    }

    .q {
      overflow-wrap: anywhere;
    }

    .new {
      display: grid;
      gap: var(--space-2);
      justify-items: start;

      .st-field {
        inline-size: 100%;
      }
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: flex-end;
    }
  `,
})
export class RecallDialog {
  private readonly store = inject(StudyStore);
  protected readonly session = inject(StudySession);
  protected readonly recallMax = RECALL_MAX;
  protected readonly questionMax = QUESTION_MAX;
  protected readonly answerMax = ANSWER_MAX;
  protected readonly draftsMax = DRAFTS_MAX;

  protected readonly recall = signal('');
  protected readonly q = signal('');
  protected readonly a = signal('');
  protected readonly drafts = signal<readonly DraftCard[]>([]);

  protected readonly eyebrow = computed(() => {
    const s = this.session.current();
    return s
      ? `Before you log · ${F.skill(s.skill, this.store.state())}`
      : 'Before you log';
  });
  protected readonly logLabel = computed(() => {
    const cards = this.drafts().length + (this.q().trim() ? 1 : 0);
    const h = `Log ${this.session.hours()} h`;
    return cards ? `${h} and ${F.plural(cards, 'card')}` : h;
  });

  constructor() {
    // Closing keeps what was written; a session that ends clears it.
    effect(() => {
      if (!this.session.current()) untracked(() => this.reset());
    });
  }

  protected add(): void {
    const q = this.q().trim();
    if (!q || this.drafts().length >= DRAFTS_MAX) return;
    this.drafts.update((d) => [...d, { q, a: this.a().trim() }]);
    this.q.set('');
    this.a.set('');
  }

  protected remove(index: number): void {
    this.drafts.update((d) => d.filter((_, i) => i !== index));
  }

  /** Logs with the recall and the questions, one typed but not added too. */
  protected log(): void {
    this.add();
    if (this.session.log({ recall: this.recall(), cards: this.drafts() })) {
      this.reset();
    }
  }

  protected keepStudying(): void {
    this.session.wrapping.set(false);
  }

  private reset(): void {
    this.recall.set('');
    this.q.set('');
    this.a.set('');
    this.drafts.set([]);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
