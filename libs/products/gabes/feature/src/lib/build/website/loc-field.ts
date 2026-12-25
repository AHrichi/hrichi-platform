import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { Lang, Localized } from '@ah/products/gabes/domain';
import type { AhRevealDetail } from '@ah/ui';
import { WebsiteI18n } from './website-i18n';

let next = 0;

/**
 * One text in the three languages the site speaks, each in its own box
 * and direction. A language left empty is marked: a visitor in Arabic
 * should never meet French (ADR-0041).
 *
 * 2026-12-22: only the language the owner writes in (the page's "Write
 * in" switch) has a box; the others are chips saying whether they are
 * written, and a tap on one opens its box here.
 */
@Component({
  selector: 'ga-loc-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // "Show me the fix" (ADR-0047): the language it needs opens here.
    '(ah-reveal)': 'revealFor($event)',
  },
  template: `
    <fieldset
      class="loc"
      [attr.aria-describedby]="hint() ? id + '-hint' : null"
    >
      <legend>{{ label() }}</legend>
      @if (hint()) {
        <p class="hint" [id]="id + '-hint'">{{ hint() }}</p>
      }
      @if (others().length) {
        <div class="others">
          @for (lang of others(); track lang) {
            <button
              type="button"
              class="chip"
              [attr.lang]="lang"
              [attr.data-state]="
                value()[lang].trim()
                  ? 'written'
                  : required()
                    ? 'missing'
                    : 'empty'
              "
              [attr.aria-label]="names()[lang] + ': ' + stateOf(lang)"
              (click)="reveal(lang)"
            >
              <span>{{ names()[lang] }}</span>
              <span class="state" aria-hidden="true">{{
                value()[lang].trim() ? '✓' : required() ? '!' : '+'
              }}</span>
            </button>
          }
        </div>
      }
      @for (lang of shown(); track lang) {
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
              [attr.aria-invalid]="required() && !value()[lang].trim()"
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
              [attr.aria-invalid]="required() && !value()[lang].trim()"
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
    .others {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
      margin-block-end: var(--space-2);
    }
    .chip {
      display: inline-flex;
      gap: var(--space-1);
      align-items: center;
      min-block-size: 2rem;
      padding-inline: var(--space-2);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-pill);
      background: var(--color-bg-canvas);
      color: var(--color-text-muted);
      font: inherit;
      font-size: var(--font-size-200);
      cursor: pointer;
    }
    .chip:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .chip[data-state='written'] .state {
      color: var(--color-success-default);
    }
    .chip[data-state='missing'] {
      border-color: var(--color-danger-default);
      color: var(--color-danger-default);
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
      min-block-size: var(--control-height-md);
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
  private readonly langs: readonly Lang[] = ['ar', 'fr', 'en'];
  protected readonly names = computed(() => this.copy.t().langs);
  /** Languages opened here by a tap on their chip. */
  private readonly revealed = signal<readonly Lang[]>([]);
  /** The boxes: the language written in, and any opened here. */
  protected readonly shown = computed(() => {
    const lang = this.copy.editLang();
    if (lang === 'all') return this.langs;
    const open = new Set<Lang>([lang, ...this.revealed()]);
    return this.langs.filter((l) => open.has(l));
  });
  protected readonly others = computed(() =>
    this.langs.filter((l) => !this.shown().includes(l)),
  );

  protected stateOf(lang: Lang): string {
    const t = this.copy.t();
    if (this.value()[lang].trim()) return t.written;
    return this.required() ? t.missing : t.notWritten;
  }

  /** Opens the language a problem is in, or every one still missing. */
  protected revealFor(event: Event): void {
    const path = (event as CustomEvent<AhRevealDetail>).detail?.path ?? '';
    const last = path.split('.').pop() as Lang;
    const wanted = this.langs.includes(last)
      ? [last]
      : this.langs.filter((l) => this.required() && !this.value()[l].trim());
    const add = wanted.filter((l) => !this.shown().includes(l));
    if (add.length) this.revealed.update((open) => [...open, ...add]);
  }

  protected reveal(lang: Lang): void {
    this.revealed.update((open) => [...open, lang]);
    // The new box takes the focus, so the tap leads straight to typing.
    queueMicrotask(() =>
      globalThis.document?.getElementById(`${this.id}-${lang}`)?.focus(),
    );
  }

  protected set(lang: Lang, event: Event): void {
    const v = (event.target as HTMLInputElement).value;
    this.changed.emit({ ...this.value(), [lang]: v });
  }
}
