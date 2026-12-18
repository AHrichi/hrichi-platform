import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

/** The bar's words, from the page's own copy. */
export interface UndoWords {
  readonly history: string;
  readonly undo: string;
  readonly redo: string;
  undoWhat(what: string): string;
  redoWhat(what: string): string;
}

/**
 * Undo and redo, side by side (ADR-0037, undo addendum): arrow buttons
 * with their words, each saying what it would take back or do again.
 * The keys are Ctrl+Z and Ctrl+Y (⌘ on a Mac). Its words come from the
 * page, so the flat plan doesn't load the 3D pages' copy.
 */
@Component({
  selector: 'ga-undo-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': 'compact()' },
  template: `
    @let v = words();
    <div class="bar" role="group" [attr.aria-label]="v.history">
      <button
        type="button"
        [disabled]="!canUndo()"
        [attr.aria-label]="undoLabel() ? v.undoWhat(undoLabel()) : v.undo"
        [title]="(undoLabel() ? v.undoWhat(undoLabel()) : v.undo) + ' (Ctrl+Z)'"
        (click)="undo.emit()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" />
        </svg>
        <span class="word" aria-hidden="true">{{ v.undo }}</span>
      </button>
      <button
        type="button"
        [disabled]="!canRedo()"
        [attr.aria-label]="redoLabel() ? v.redoWhat(redoLabel()) : v.redo"
        [title]="(redoLabel() ? v.redoWhat(redoLabel()) : v.redo) + ' (Ctrl+Y)'"
        (click)="redo.emit()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h3" />
        </svg>
        <span class="word" aria-hidden="true">{{ v.redo }}</span>
      </button>
    </div>
  `,
  styles: `
    :host {
      display: inline-block;
    }
    :host(.compact) .word {
      display: none;
    }
    :host(.compact) button {
      justify-content: center;
      inline-size: 2.75rem;
      padding-inline: 0;
    }
    .bar {
      display: inline-flex;
      gap: var(--space-1);
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      min-block-size: 2.75rem;
      padding-block: 0;
      padding-inline: var(--space-3);
      border: 1px solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
      color: var(--color-text-default);
      font: inherit;
      cursor: pointer;
    }
    button:hover:not(:disabled) {
      background: var(--color-bg-raised);
    }
    button:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.45;
      cursor: default;
    }
    svg {
      inline-size: 1.25rem;
      block-size: 1.25rem;
      fill: none;
      stroke: currentcolor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    /* Arrows point the way the words read. */
    :host-context([dir='rtl']) svg {
      transform: scaleX(-1);
    }
  `,
})
export class UndoBar {
  readonly words = input.required<UndoWords>();
  /** Arrows only (the words stay as the buttons' names), for over a map. */
  readonly compact = input(false);
  readonly canUndo = input(false);
  readonly canRedo = input(false);
  readonly undoLabel = input('');
  readonly redoLabel = input('');
  readonly undo = output<void>();
  readonly redo = output<void>();
}
