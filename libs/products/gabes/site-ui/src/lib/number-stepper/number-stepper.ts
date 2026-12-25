import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
} from '@angular/core';
import { uniqueId } from '../ids';

/**
 * A number with − and + buttons: how many people, how many places. The
 * buttons keep it between `min` and `max`; typing is free, and the form
 * checks what was typed. An emptied box is 0, and shows empty.
 */
@Component({
  selector: 'gs-number-stepper',
  // Lines up with the fields beside it (`.ah-field-row`).
  host: { class: 'ah-field-host' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field">
      <span class="label" [id]="ids.label">{{ label() }}</span>
      <div class="stepper" role="group" [attr.aria-labelledby]="ids.label">
        <button
          type="button"
          class="round"
          [attr.aria-label]="decreaseLabel()"
          [disabled]="value() <= min()"
          (click)="bump(-1)"
        >
          <span aria-hidden="true">−</span>
        </button>
        <input
          class="input"
          inputmode="numeric"
          autocomplete="off"
          [name]="name()"
          [attr.aria-labelledby]="ids.label"
          [attr.aria-describedby]="described()"
          [attr.aria-invalid]="error() ? true : null"
          [value]="shown()"
          (input)="typed($any($event.target).value)"
        />
        <button
          type="button"
          class="round"
          [attr.aria-label]="increaseLabel()"
          [disabled]="value() >= max()"
          (click)="bump(1)"
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
      @if (hint()) {
        <small class="hint" [id]="ids.hint">{{ hint() }}</small>
      }
      @if (error()) {
        <small class="error-text" [id]="ids.error">{{ error() }}</small>
      }
    </div>
  `,
  styleUrl: './number-stepper.scss',
})
export class GsNumberStepper {
  readonly value = model.required<number>();
  readonly label = input.required<string>();
  /** Read out for the − button, e.g. "One person fewer". */
  readonly decreaseLabel = input.required<string>();
  /** Read out for the + button, e.g. "One more person". */
  readonly increaseLabel = input.required<string>();
  readonly min = input(1);
  readonly max = input(99);
  readonly name = input('');
  readonly hint = input('');
  /** What is wrong with the number, shown under it in red. */
  readonly error = input('');

  protected readonly ids = {
    label: uniqueId('gs-stepper'),
    hint: uniqueId('gs-stepper-hint'),
    error: uniqueId('gs-stepper-error'),
  };

  /** Empty while there is no answer yet; none at all (0 children) is one. */
  protected readonly shown = computed(() =>
    this.value() > 0 || this.min() === 0 ? String(this.value()) : '',
  );

  protected readonly described = computed(
    () =>
      [this.hint() && this.ids.hint, this.error() && this.ids.error]
        .filter(Boolean)
        .join(' ') || null,
  );

  protected bump(by: number): void {
    const n = Number.isFinite(this.value()) ? this.value() : this.min();
    this.value.set(Math.min(this.max(), Math.max(this.min(), n + by)));
  }

  protected typed(text: string): void {
    const n = Number.parseInt(text.replace(/\D/g, ''), 10);
    this.value.set(Number.isNaN(n) ? 0 : n);
  }
}
