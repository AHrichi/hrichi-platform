import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { Lang, Localized } from '@ah/products/gabes/domain';
import { WebsiteI18n } from './website-i18n';
import { inject } from '@angular/core';

let next = 0;

/**
 * One text in the three languages the site speaks, each in its own box
 * and direction. A language left empty is marked: a visitor in Arabic
 * should never meet French (ADR-0041).
 */
@Component({
  selector: 'ga-loc-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset
      class="loc"
      [attr.aria-describedby]="hint() ? id + '-hint' : null"
    >
      <legend>{{ label() }}</legend>
      @if (hint()) {
        <p class="hint" [id]="id + '-hint'">{{ hint() }}</p>
      }
      @for (lang of langs; track lang) {
        <div
          class="row"
          [attr.data-missing]="required() && !value()[lang].trim()"
        >
          <label [for]="id + '-' + lang" class="tag" [attr.lang]="lang">
            {{ names()[lang] }}
            @if (required() && !value()[lang].trim()) {
              <span class="missing">{{ copy.t().missing }}</span>
            }
          </label>
          @if (multiline()) {
            <textarea
              [id]="id + '-' + lang"
              [attr.lang]="lang"
              [attr.dir]="lang === 'ar' ? 'rtl' : 'ltr'"
              [attr.maxlength]="max()"
              [rows]="rows()"
              [value]="value()[lang]"
              (input)="set(lang, $event)"
            ></textarea>
          } @else {
            <input
              [id]="id + '-' + lang"
              [attr.lang]="lang"
              [attr.dir]="lang === 'ar' ? 'rtl' : 'ltr'"
              [attr.maxlength]="max()"
              [value]="value()[lang]"
              (input)="set(lang, $event)"
            />
          }
        </div>
      }
    </fieldset>
  `,
  styles: `
    :host {
      display: block;
    }
    .loc {
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }
    legend {
      padding: 0;
      margin-block-end: var(--space-1);
      font-weight: var(--font-weight-semibold);
    }
    .hint {
      margin: 0 0 var(--space-2);
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }
    .row {
      display: grid;
      grid-template-columns: 6.5rem minmax(0, 1fr);
      gap: var(--space-2);
      align-items: start;
      margin-block-end: var(--space-2);
    }
    .tag {
      display: flex;
      flex-direction: column;
      padding-block-start: var(--space-2);
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
      font-weight: var(--font-weight-medium);
    }
    .missing {
      color: var(--color-danger-default);
      font-weight: var(--font-weight-semibold);
    }
    .row[data-missing='true'] input,
    .row[data-missing='true'] textarea {
      border-color: var(--color-danger-default);
    }
    input,
    textarea {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: var(--space-8);
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border-control);
      border-radius: var(--radius-sm);
      background: var(--color-bg-canvas);
      color: var(--color-text-default);
      font: inherit;
    }
    textarea {
      resize: vertical;
    }
    @media (max-width: 30rem) {
      .row {
        grid-template-columns: 1fr;
        gap: 0;
      }
      .tag {
        flex-direction: row;
        gap: var(--space-2);
        padding-block-start: 0;
      }
    }
  `,
})
export class LocField {
  protected readonly copy = inject(WebsiteI18n);
  readonly label = input.required<string>();
  readonly value = input.required<Localized>();
  readonly hint = input('');
  readonly multiline = input(false);
  readonly rows = input(3);
  readonly max = input(4000);
  /** Marks an empty language. */
  readonly required = input(true);
  readonly changed = output<Localized>();

  protected readonly id = `loc-${++next}`;
  protected readonly langs: readonly Lang[] = ['ar', 'fr', 'en'];
  protected readonly names = computed(() => this.copy.t().langs);

  protected set(lang: Lang, event: Event): void {
    const v = (event.target as HTMLInputElement).value;
    this.changed.emit({ ...this.value(), [lang]: v });
  }
}
