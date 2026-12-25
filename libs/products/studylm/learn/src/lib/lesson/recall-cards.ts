import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { CardSeed } from '@ah/products/studylm/lessons';
import { FlipCard } from '@ah/ui';

interface Turn {
  card: CardSeed;
  /** Changes with every showing, so a card comes back face down. */
  key: string;
  round: number;
}

/** A card not known yet comes back this many times at most. */
const ROUNDS = 3;

/**
 * The lesson's cards, answered from memory before the lesson ends: retrieval
 * is the strongest thing a learner can do with what they just read
 * (Dunlosky et al., 2013). A card they didn't know goes to the back.
 */
@Component({
  selector: 'sl-recall-cards',
  imports: [FlipCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (turn of current(); track turn.key) {
      <p class="left">
        {{ queue().length }} {{ queue().length === 1 ? 'card' : 'cards' }} left
      </p>
      <ah-flip-card
        [(flipped)]="flipped"
        [flipLabel]="flipped() ? 'Show the question' : 'Show the answer'"
        ariaLabel="Recall card"
      >
        <div flip-front class="face">
          <p class="side">Question</p>
          <p class="text">{{ turn.card.front }}</p>
          <p class="hint">Say the answer to yourself, then check.</p>
        </div>
        <div flip-back class="face">
          <p class="side">Answer</p>
          <p class="text">{{ turn.card.back }}</p>
        </div>
      </ah-flip-card>
      @if (flipped()) {
        <div class="actions" #actions>
          <button type="button" (click)="answer(false)">Not yet</button>
          <button type="button" class="knew" (click)="answer(true)">
            I knew it
          </button>
        </div>
      }
    } @empty {
      <p class="done" role="status">
        That’s all of them.
        {{
          again() === 0
            ? 'You knew every card.'
            : 'The ones you weren’t sure of are worth another look tomorrow.'
        }}
      </p>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
      max-inline-size: 36rem;
    }
    p {
      margin: 0;
    }
    .left,
    .hint {
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }
    .face {
      display: grid;
      align-content: center;
      gap: var(--space-4);
      min-block-size: 100%;
    }
    .side {
      color: var(--color-accent-default);
      font-size: var(--font-size-200);
      font-weight: var(--font-weight-semibold);
    }
    .text {
      font-size: var(--font-size-500);
      line-height: 1.4;
      overflow-wrap: anywhere;
    }
    .actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--space-3);
      /* Clear of the lesson's button bar when scrolled to. */
      scroll-margin-block-end: 6rem;
    }
    button {
      min-block-size: 3rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--color-text-default);
      font: inherit;
      font-weight: var(--font-weight-semibold);
      cursor: pointer;
    }
    .knew {
      border-color: var(--color-success-default);
      background: var(--color-success-subtle);
    }
    .done {
      font-size: var(--font-size-400);
      line-height: 1.5;
    }
  `,
})
export class RecallCards {
  readonly cards = input.required<readonly CardSeed[]>();
  /** Every card is known, or has had its rounds. */
  readonly finished = output<void>();

  protected readonly queue = linkedSignal<Turn[]>(() =>
    this.cards().map((card, i) => ({ card, key: `${i}-1`, round: 1 })),
  );
  protected readonly current = computed(() => this.queue().slice(0, 1));
  protected readonly flipped = signal(false);
  protected readonly again = signal(0);

  private readonly actions = viewChild<ElementRef<HTMLElement>>('actions');

  constructor() {
    // The turned card's buttons may be below the fold on a phone.
    afterRenderEffect(() =>
      this.actions()?.nativeElement.scrollIntoView?.({ block: 'nearest' }),
    );
  }

  protected answer(knew: boolean): void {
    this.flipped.set(false);
    const [turn, ...rest] = this.queue();
    if (!knew) {
      this.again.update((n) => n + 1);
      if (turn.round < ROUNDS) {
        const round = turn.round + 1;
        rest.push({ ...turn, round, key: `${turn.key}-${round}` });
      }
    }
    this.queue.set(rest);
    if (!rest.length) this.finished.emit();
  }
}
