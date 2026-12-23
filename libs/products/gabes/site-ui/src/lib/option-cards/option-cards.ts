import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
} from '@angular/core';
import { uniqueId } from '../ids';

/** One option: what the form keeps, and what its card says. */
export interface GsOptionCard<T extends string = string> {
  readonly value: T;
  readonly title: string;
  /** A second, quieter line. */
  readonly detail?: string;
  /** A short word at the end: "3 places", "Complet". */
  readonly badge?: string;
  /** The badge stands out: few are left. */
  readonly strong?: boolean;
  /** Shown, but it can't be chosen. */
  readonly disabled?: boolean;
}

/**
 * One choice among options that need a line or two each (a date with its
 * hours and the places left): a card for each, one under the other. For
 * short words, `gs-choice-group`.
 */
@Component({
  selector: 'gs-option-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field">
      <span class="label" [class.sr-only]="hideLabel()" [id]="ids.label">{{
        label()
      }}</span>
      <div
        class="options"
        role="radiogroup"
        [attr.aria-labelledby]="ids.label"
        [attr.aria-describedby]="error() ? ids.error : null"
        [attr.aria-invalid]="error() ? true : null"
      >
        @for (o of options(); track o.value) {
          <label
            class="option"
            [class.on]="value() === o.value"
            [class.off]="o.disabled"
          >
            <input
              type="radio"
              [name]="name() || ids.label"
              [value]="o.value"
              [checked]="value() === o.value"
              [disabled]="!!o.disabled"
              (change)="value.set(o.value)"
            />
            <span class="mark" aria-hidden="true"></span>
            <!-- &ngsp; keeps the lines apart for a screen reader. -->
            <span class="words">
              <span class="title">{{ o.title }}</span
              >&ngsp;
              @if (o.detail) {
                <span class="detail">{{ o.detail }}</span
                >&ngsp;
              }
            </span>
            @if (o.badge) {
              <span class="badge" [class.strong]="o.strong">{{ o.badge }}</span>
            }
          </label>
        }
      </div>
      @if (error()) {
        <small class="error-text" [id]="ids.error">{{ error() }}</small>
      }
    </div>
  `,
  styleUrl: './option-cards.scss',
})
export class GsOptionCards<T extends string = string> {
  /** Null: nothing chosen yet. */
  readonly value = model.required<T | null>();
  readonly options = input.required<readonly GsOptionCard<T>[]>();
  readonly label = input.required<string>();
  /** The label is read out only: a title above says it already. */
  readonly hideLabel = input(false);
  /** The radios' name; one is made up when none is given. */
  readonly name = input('');
  readonly error = input('');

  protected readonly ids = {
    label: uniqueId('gs-options'),
    error: uniqueId('gs-options-error'),
  };
}
