import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { StudyStore } from '../state/study-store';
import { type PutResult, StudyFiles } from './study-files';

const SAID: Record<Exclude<PutResult, 'saved'>, string> = {
  'not-pdf': "That file isn't a PDF",
  'too-big': 'That PDF is over 500 MB',
  'no-storage': 'This browser has no room to keep it',
};

/**
 * Picks a PDF for a material and keeps it on this device. A real file
 * input inside its label, so it works by keyboard, touch and screen reader.
 */
@Component({
  selector: 'st-pdf-pick',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="pick" [class.busy]="busy()">
      <input
        class="ah-visually-hidden"
        type="file"
        accept="application/pdf,.pdf"
        [disabled]="busy()"
        (change)="take($event)"
      />
      {{ busy() ? 'Saving…' : label() }}
      <span class="ah-visually-hidden">for {{ title() }}</span>
    </label>
  `,
  styles: `
    :host {
      display: inline-flex;
    }

    .pick {
      display: inline-flex;
      align-items: center;
      min-block-size: var(--control-height-sm);
      padding-inline: var(--space-3);
      border: var(--border-width-hairline) solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
      color: var(--color-text-default);
      font-size: var(--font-size-200);
      font-weight: var(--font-weight-semibold);
      cursor: pointer;

      &:hover {
        border-color: var(--color-text-default);
      }

      &:focus-within {
        outline: var(--focus-ring-width) solid var(--color-focus-ring);
        outline-offset: var(--focus-ring-offset);
      }

      &.busy {
        cursor: progress;
      }
    }
  `,
})
export class PdfPick {
  private readonly files = inject(StudyFiles);
  private readonly store = inject(StudyStore);
  readonly id = input.required<string>();
  /** The material's title, for screen readers. */
  readonly title = input.required<string>();
  readonly label = input('Add PDF');
  readonly saved = output<void>();
  protected readonly busy = signal(false);

  protected async take(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    this.busy.set(true);
    try {
      const result = await this.files.put(this.id(), file);
      if (result === 'saved') {
        this.store.say(`Kept ${this.title()} on this device`);
        this.saved.emit();
      } else {
        this.store.say(SAID[result]);
      }
    } finally {
      this.busy.set(false);
    }
  }
}
