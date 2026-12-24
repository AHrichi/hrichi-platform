import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { AhButton } from '@ah/ui';
import { StudyPrefs } from '../state/study-prefs';

let nextId = 0;

/**
 * A card whose title folds it. Which cards are folded is kept on this
 * device. Folded, the title still says where things stand (`summary`).
 */
@Component({
  selector: 'st-fold-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'st-card', '[class.st-folded]': 'folded()' },
  template: `
    <h3 class="head">
      <button
        type="button"
        class="fold"
        [attr.aria-expanded]="!folded()"
        [attr.aria-controls]="bodyId"
        (click)="prefs.setFolded(key(), !folded())"
      >
        <span class="title">{{ heading() }}</span>
        @if (shown(); as text) {
          <span class="sum">{{ text }}</span>
        }
        <span class="chev" aria-hidden="true"></span>
      </button>
    </h3>
    <div class="body" [id]="bodyId" [hidden]="folded()">
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .head {
      margin: 0;
      font-size: var(--font-size-400);
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .fold {
      display: flex;
      gap: var(--space-3);
      align-items: center;
      inline-size: 100%;
      min-block-size: var(--control-height-md);
      margin: calc(-1 * var(--space-2)) 0;
      padding: var(--space-2) 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;
    }

    .title {
      flex: 1 1 auto;
    }

    .sum {
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
      font-weight: var(--font-weight-medium);
      letter-spacing: 0;
      white-space: nowrap;
    }

    .chev {
      flex: none;
      inline-size: 0.6rem;
      block-size: 0.6rem;
      border-block-end: 2px solid currentcolor;
      border-inline-end: 2px solid currentcolor;
      transform: rotate(45deg) translate(-2px, -2px);
      transition: transform var(--motion-duration-base)
        var(--motion-easing-standard);
    }

    :host(.st-folded) .chev {
      transform: rotate(-45deg);
    }

    :host-context([dir='rtl']):host(.st-folded) .chev {
      transform: rotate(135deg);
    }

    .body {
      padding-block-start: var(--space-3);
    }

    @media (width <= 520px) {
      .sum {
        display: none;
      }
    }
  `,
})
export class FoldCard {
  protected readonly prefs = inject(StudyPrefs);
  readonly heading = input.required<string>();
  /** Where its folded state is kept: `view:card`. */
  readonly key = input.required<string>();
  /** Shown beside the title while folded. */
  readonly summary = input('');
  readonly foldedByDefault = input(false);
  protected readonly bodyId = `st-fold-${nextId++}`;
  protected readonly folded = computed(() =>
    this.prefs.folded(this.key(), this.foldedByDefault()),
  );
  protected readonly shown = computed(() =>
    this.folded() ? this.summary() : '',
  );
}

/** "Collapse all" / "Expand all" for one screen's cards. */
@Component({
  selector: 'st-fold-all',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      ahButton="ghost"
      size="sm"
      type="button"
      (click)="prefs.setFolded(keys(), anyOpen())"
    >
      {{ anyOpen() ? 'Collapse all' : 'Expand all' }}
    </button>
  `,
})
export class FoldAll {
  protected readonly prefs = inject(StudyPrefs);
  /** Each card's key, with whether it is folded by default. */
  readonly cards = input.required<readonly (readonly [string, boolean])[]>();
  protected readonly keys = computed(() => this.cards().map(([k]) => k));
  protected readonly anyOpen = computed(() =>
    this.cards().some(([key, byDefault]) => !this.prefs.folded(key, byDefault)),
  );
}
