import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  viewChildren,
} from '@angular/core';
import { AhNumberField } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import type { CalcForm, FieldSource } from './calc-fields';

const ORDER: readonly FieldSource[] = ['site', 'datasheet', 'maker', 'design'];

/**
 * A calculator's values, grouped by where each comes from: what you measure
 * on site (with a slider), what a datasheet or the maker's instructions
 * say, and what the design chooses. The last groups start empty.
 */
@Component({
  selector: 'ga-calc-fields',
  imports: [AhNumberField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = i18n.t().calc;
    @for (group of groups(); track group.source) {
      <fieldset class="group" [attr.data-source]="group.source">
        <legend>{{ c.groups[group.source] }}</legend>
        <p class="note">{{ c.groupNotes[group.source] }}</p>
        <div class="fields">
          @for (f of group.fields; track f.key) {
            <ah-number-field
              [label]="labels()[f.key] ?? f.key"
              [unit]="f.unit"
              [hint]="hints()[f.key]"
              [required]="!!f.required"
              [slider]="!!f.slider"
              [min]="f.slider?.min ?? 0"
              [max]="f.slider?.max ?? 100"
              [step]="f.slider?.step ?? 1"
              [errorText]="c.notANumber"
              [value]="form().values()[f.key]"
              (valueChange)="form().set(f.key, $event)"
            />
          }
        </div>
      </fieldset>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-4);
    }
    .group {
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }
    legend {
      padding: 0;
      font-weight: var(--font-weight-semibold);
    }
    .note {
      margin: 0 0 var(--space-2);
      color: var(--color-text-muted);
      font-size: var(--font-size-100);
    }
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
      gap: var(--space-3);
    }

    /* A long label or a slider must not push a field past its column. */
    .fields > * {
      min-inline-size: 0;
    }
  `,
})
export class CalcFieldsPanel {
  readonly form = input.required<CalcForm<string>>();
  readonly labels = input.required<Readonly<Record<string, string>>>();
  readonly hints = input<Readonly<Record<string, string>>>({});

  protected readonly i18n = inject(BuildI18n);
  private readonly inputs = viewChildren(AhNumberField);

  protected readonly groups = computed(() =>
    ORDER.map((source) => ({
      source,
      fields: this.form().group(source),
    })).filter((g) => g.fields.length > 0),
  );

  /** Puts the cursor in a field, from the "still needed" list. */
  focus(key: string): void {
    const order = this.groups().flatMap((g) => g.fields.map((f) => f.key));
    this.inputs()[order.indexOf(key)]?.focus();
  }
}
