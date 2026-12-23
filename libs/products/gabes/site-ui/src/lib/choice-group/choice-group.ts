import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
} from '@angular/core';
import { uniqueId } from '../ids';

/** One option of a choice: what the form keeps, and what it shows. */
export interface GsChoice<T extends string = string> {
  readonly value: T;
  readonly label: string;
}

/**
 * One choice among a few (morning, afternoon, evening, any time), as
 * segments of one bar. On a phone the segments wrap into even rows, two by
 * two, instead of leaving one alone on a second line.
 */
@Component({
  selector: 'gs-choice-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field">
      <span class="label" [class.sr-only]="hideLabel()" [id]="labelId">{{
        label()
      }}</span>
      <div
        class="segments"
        role="radiogroup"
        [attr.aria-labelledby]="labelId"
        [attr.data-count]="options().length"
      >
        @for (o of options(); track o.value) {
          <label class="seg" [class.on]="value() === o.value">
            <input
              type="radio"
              [name]="name() || labelId"
              [value]="o.value"
              [checked]="value() === o.value"
              (change)="value.set(o.value)"
            />
            <span>{{ o.label }}</span>
          </label>
        }
      </div>
    </div>
  `,
  styleUrl: './choice-group.scss',
})
export class GsChoiceGroup<T extends string = string> {
  readonly value = model.required<T>();
  readonly options = input.required<readonly GsChoice<T>[]>();
  readonly label = input.required<string>();
  /** The label is read out only: a title above says it already. */
  readonly hideLabel = input(false);
  /** The radios' name; one is made up when none is given. */
  readonly name = input('');

  protected readonly labelId = uniqueId('gs-choice');
}
