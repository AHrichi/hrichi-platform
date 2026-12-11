import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { AhNumberField, Dial, type DialMark, Ruler, Stepper } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import type { CalcForm, FieldDef, FieldSource } from './calc-fields';
import { InfoTip } from './info/info-tip';

const ORDER: readonly FieldSource[] = ['site', 'datasheet', 'maker', 'design'];

/** What a field's ⓘ says: what the value is, and how to get it. */
export interface FieldExplain {
  readonly what: string;
  readonly how?: string;
}

/** A rule's message under a field (see `input-rules.ts`). */
export interface FieldIssue {
  readonly text: string;
  readonly tone: 'error' | 'warn';
}

const LOCALES = { en: 'en-GB', fr: 'fr-FR', ar: 'ar-TN' } as const;

let nextId = 0;

/**
 * A calculator's values, grouped by where each comes from: what you measure
 * on site, what a datasheet or the maker's instructions say, and what the
 * design chooses. As in SerraCalc, each measured value has the control that
 * suits it beside the typed number (a tape for a length, a gauge for an
 * angle, a compass for a direction, − and + for a count), and every value
 * has an ⓘ: what it is, how to measure it or where to find it, drawn.
 * A few values offer the usual choices as chips; tapping one is the
 * owner's choice, never a default.
 */
@Component({
  selector: 'ga-calc-fields',
  imports: [AhNumberField, Dial, InfoTip, Ruler, Stepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = i18n.t().calc;
    @let v = form().values();
    @for (group of groups(); track group.source) {
      <fieldset class="group" [attr.data-source]="group.source">
        <legend>{{ c.groups[group.source] }}</legend>
        <p class="note">{{ c.groupNotes[group.source] }}</p>
        <div class="fields">
          @for (f of group.fields; track f.key) {
            @let label = labels()[f.key] ?? f.key;
            @let issue = issues()[f.key];
            @let x = explain()[f.key];
            <div class="field" [attr.data-key]="f.key">
              @if (f.control === 'nudge' && f.slider; as s) {
                <!-- A count: − and + around the number itself. -->
                <div class="top">
                  <label class="lbl" [for]="uid + f.key">{{ label }}</label>
                  @if (x) {
                    <ga-info-tip
                      [title]="label"
                      [what]="x.what"
                      [how]="x.how ?? null"
                      [picture]="f.picture ?? null"
                      [tag]="c.groups[f.source]"
                    />
                  }
                </div>
                <ah-stepper
                  [inputId]="uid + f.key"
                  [min]="s.min"
                  [max]="s.max"
                  [step]="s.step"
                  [unit]="f.unit ?? null"
                  [decreaseLabel]="c.info.less"
                  [increaseLabel]="c.info.more"
                  [value]="v[f.key] ?? s.start"
                  (valueChange)="form().set(f.key, $event)"
                />
                @if (issue) {
                  <small class="issue" [class.warn]="issue.tone === 'warn'">{{
                    issue.text
                  }}</small>
                } @else if (note(f)) {
                  <small class="hint">{{ note(f) }}</small>
                }
              } @else {
                <ah-number-field
                  [label]="label"
                  [unit]="f.unit"
                  [hint]="note(f)"
                  [required]="!!f.required"
                  [slider]="!!f.slider && !f.control"
                  [min]="f.slider?.min ?? 0"
                  [max]="f.slider?.max ?? 100"
                  [step]="f.slider?.step ?? 1"
                  [signed]="(f.slider?.min ?? 0) < 0"
                  [errorText]="c.notANumber"
                  [problem]="issue?.text ?? null"
                  [problemTone]="issue?.tone ?? 'error'"
                  [value]="v[f.key]"
                  (valueChange)="form().set(f.key, $event)"
                >
                  @if (x) {
                    <ga-info-tip
                      ahFieldAside
                      [title]="label"
                      [what]="x.what"
                      [how]="x.how ?? null"
                      [picture]="f.picture ?? null"
                      [tag]="c.groups[f.source]"
                    />
                  }
                </ah-number-field>
                @if (f.slider; as s) {
                  @switch (f.control) {
                    @case ('ruler') {
                      <ah-ruler
                        class="visual"
                        [companion]="true"
                        [showValue]="false"
                        [min]="s.min"
                        [max]="s.max"
                        [step]="s.step"
                        [locale]="locale()"
                        [value]="clamped(v[f.key], s.min, s.max, s.start)"
                        (valueChange)="form().set(f.key, $event)"
                      />
                    }
                    @case ('gauge') {
                      <ah-dial
                        class="visual dial"
                        [companion]="true"
                        [showValue]="false"
                        [min]="s.min"
                        [max]="s.max"
                        [step]="s.step"
                        [locale]="locale()"
                        [value]="clamped(v[f.key], s.min, s.max, s.start)"
                        (valueChange)="form().set(f.key, $event)"
                      />
                    }
                    @case ('compass') {
                      <ah-dial
                        class="visual dial"
                        [companion]="true"
                        [showValue]="false"
                        variant="clock"
                        [zero]="0"
                        [period]="360"
                        [marks]="compass()"
                        [min]="s.min"
                        [max]="s.max"
                        [step]="s.step"
                        [value]="clamped(v[f.key], s.min, s.max, s.start)"
                        (valueChange)="form().set(f.key, $event)"
                      />
                    }
                  }
                }
                @if (f.picks; as picks) {
                  <div
                    class="picks"
                    role="group"
                    [attr.aria-label]="c.info.picks(label)"
                  >
                    @for (p of picks; track p.value) {
                      <button
                        type="button"
                        class="pick"
                        [attr.aria-pressed]="v[f.key] === p.value"
                        (click)="form().set(f.key, p.value)"
                      >
                        <span dir="ltr">{{ p.value }}</span>
                        @if (p.tag) {
                          <small dir="ltr">{{ p.tag }}</small>
                        }
                      </button>
                    }
                  </div>
                }
              }
            </div>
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
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
      gap: var(--space-4) var(--space-3);
    }

    /* A long label or a control must not push a field past its column. */
    .field {
      display: grid;
      gap: var(--space-2);
      align-content: start;
      min-inline-size: 0;
    }
    .field > * {
      min-inline-size: 0;
    }
    .top {
      display: flex;
      gap: var(--space-2);
      align-items: flex-start;
      justify-content: space-between;
    }
    .lbl {
      font-weight: var(--font-weight-medium);
    }
    .visual {
      inline-size: 100%;
    }
    .dial {
      justify-self: center;
      inline-size: min(100%, 9rem);
    }
    .hint {
      color: var(--color-text-muted);
      font-size: var(--font-size-100);
    }
    .issue {
      color: var(--color-danger-default);
      font-size: var(--font-size-100);

      &.warn {
        color: var(--color-warning-default);
      }
    }
    .picks {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
    }
    .pick {
      display: inline-flex;
      gap: var(--space-1);
      align-items: baseline;
      min-block-size: 2rem;
      padding: 0 var(--space-2);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-pill);
      background: var(--color-bg-surface);
      color: var(--color-text-default);
      font: inherit;
      font-size: var(--font-size-100);
      cursor: pointer;

      small {
        color: var(--color-text-muted);
      }
      &[aria-pressed='true'] {
        border-color: var(--color-accent-default);
        background: var(--color-accent-subtle);
      }
    }
  `,
})
export class CalcFieldsPanel {
  readonly form = input.required<CalcForm<string>>();
  readonly labels = input.required<Readonly<Record<string, string>>>();
  readonly hints = input<Readonly<Record<string, string>>>({});
  readonly explain = input<Readonly<Partial<Record<string, FieldExplain>>>>({});
  readonly issues = input<Readonly<Partial<Record<string, FieldIssue>>>>({});
  /** Worked out from what's given, shown under the field ("≈ 48 cm across"). */
  readonly notes = input<Readonly<Partial<Record<string, string>>>>({});

  protected readonly i18n = inject(BuildI18n);
  protected readonly uid = `ga-cf-${nextId++}-`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly locale = computed(() => LOCALES[this.i18n.lang()]);
  protected readonly compass = computed<readonly DialMark[]>(() => {
    const n = this.i18n.t().calc.info.compass;
    return [
      { value: 0, label: n.n },
      { value: 90, label: n.e },
      { value: 180, label: n.s },
      { value: 270, label: n.w },
    ];
  });

  protected readonly groups = computed(() =>
    ORDER.map((source) => ({
      source,
      fields: this.form().group(source),
    })).filter((g) => g.fields.length > 0),
  );

  protected note(f: FieldDef<string>): string | undefined {
    const parts = [this.notes()[f.key], this.hints()[f.key]].filter(Boolean);
    return parts.length > 0 ? parts.join(' ') : undefined;
  }

  protected clamped(
    v: number | null,
    min: number,
    max: number,
    start: number,
  ): number {
    return v === null ? start : Math.min(max, Math.max(min, v));
  }

  /** Puts the cursor in a field, from the "still needed" list. */
  focus(key: string): void {
    this.host.nativeElement
      .querySelector<HTMLInputElement>(
        `.field[data-key="${CSS.escape(key)}"] input`,
      )
      ?.focus();
  }
}
