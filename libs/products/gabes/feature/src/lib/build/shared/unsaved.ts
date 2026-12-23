import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
} from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { AhButton, AhModal } from '@ah/ui';
import { BuildI18n } from '../build-i18n';

/** A page that may hold words nobody saved. */
export interface Leavable {
  mayLeave(): boolean | Promise<boolean>;
}

/** On the page's route: it asks before what was typed is lost. */
export const askBeforeLeaving: CanDeactivateFn<Leavable> = (page) =>
  page.mayLeave();

/**
 * "Save before leaving?", for a page with a Save button (ADR-0052). It says
 * nothing while everything is saved. Closing the tab gets the browser's own
 * question, which can't be worded.
 */
@Component({
  selector: 'ga-unsaved',
  imports: [AhButton, AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'onClose($event)' },
  template: `
    @let t = i18n.t().common.unsaved;
    <ah-modal
      [(open)]="open"
      size="sm"
      [title]="t.title"
      [closeLabel]="t.stay"
      (closed)="answer(false)"
    >
      <p tabindex="-1" data-autofocus>{{ t.body }}</p>
      <div class="ways">
        <button
          ahButton
          type="button"
          [disabled]="busy()"
          (click)="saveAndGo()"
        >
          {{ t.save }}
        </button>
        <button
          ahButton="secondary"
          type="button"
          [disabled]="busy()"
          (click)="answer(true)"
        >
          {{ t.leave }}
        </button>
      </div>
    </ah-modal>
  `,
  styles: `
    p {
      margin: 0;

      &:focus {
        outline: none;
      }
    }

    .ways {
      display: grid;
      gap: var(--space-2);
    }
  `,
})
export class Unsaved {
  protected readonly i18n = inject(BuildI18n);

  /** For the browser's own question, when the tab is closed. */
  readonly dirty = input.required<boolean>();
  /** Saves it all; false when it couldn't: the page says why. */
  readonly save = input.required<() => Promise<boolean>>();

  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  private settle: ((go: boolean) => void) | null = null;

  /**
   * Asks. The page checks first whether anything is unsaved: `dirty` here
   * only follows at the next render, late for a save that leaves at once.
   */
  ask(): Promise<boolean> {
    this.settle?.(false);
    this.open.set(true);
    return new Promise((settle) => (this.settle = settle));
  }

  protected answer(go: boolean): void {
    this.open.set(false);
    this.settle?.(go);
    this.settle = null;
  }

  protected async saveAndGo(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.answer(await this.save()());
    } finally {
      this.busy.set(false);
    }
  }

  protected onClose(event: Event): void {
    if (this.dirty()) event.preventDefault();
  }
}
