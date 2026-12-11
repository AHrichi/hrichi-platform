import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';

let nextId = 0;

/**
 * A labelled number for a field form: type the exact value (a comma works
 * as the decimal mark), or drag the slider with a thumb on a phone. Empty
 * is a real state, `null`: a value nobody has given yet, which a required
 * field marks as still needed. The slider's range is only a guide; a typed
 * value outside it is kept as typed and the slider rests at its end.
 */
@Component({
  selector: 'ah-number-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './number-field.html',
  styleUrl: './number-field.scss',
  host: {
    '[class.is-needed]': 'needed()',
    '[class.is-invalid]': 'invalid() || problemIsError()',
    '[class.is-warned]': '!invalid() && !!problem() && !problemIsError()',
  },
})
export class AhNumberField {
  readonly label = input.required<string>();
  readonly unit = input<string>();
  readonly hint = input<string>();
  /** A short tag after the label, such as where the value comes from. */
  readonly badge = input<string>();
  /** Shown while the typed text is not a number. */
  readonly errorText = input('Enter a number');
  /** Marks the field as needed while it is empty. */
  readonly required = input(false);
  readonly slider = input(false);
  readonly min = input(0);
  readonly max = input(100);
  readonly step = input(1);
  /**
   * The value can be below zero. A phone's decimal keypad has no minus
   * key, so the field then asks for the full keyboard.
   */
  readonly signed = input(false);
  readonly value = model<number | null>(null);
  /**
   * What is wrong with the value given the others (a sag past half the
   * span), from the form's own rules. An `error` marks the field invalid;
   * a `warn` asks for a second look.
   */
  readonly problem = input<string | null>(null);
  readonly problemTone = input<'error' | 'warn'>('error');

  protected readonly id = `ah-number-${nextId++}`;
  /** What the person typed, while it differs from the value's own text. */
  private readonly draft = signal<string | null>(null);
  private readonly field =
    viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected readonly text = computed(() => {
    const draft = this.draft();
    if (draft !== null) return draft;
    const value = this.value();
    return value === null ? '' : String(value);
  });
  protected readonly invalid = computed(() => {
    const draft = this.draft();
    return draft !== null && parse(draft) === undefined;
  });
  protected readonly problemIsError = computed(
    () => !!this.problem() && this.problemTone() === 'error',
  );
  protected readonly needed = computed(
    () => this.required() && this.value() === null && !this.invalid(),
  );
  protected readonly sliderValue = computed(() => {
    const value = this.value();
    return value === null
      ? this.min()
      : Math.min(this.max(), Math.max(this.min(), value));
  });
  protected readonly described = computed(() => {
    const ids = [
      this.hint() ? `${this.id}-hint` : '',
      this.invalid() ? `${this.id}-error` : '',
      !this.invalid() && this.problem() ? `${this.id}-problem` : '',
    ].filter(Boolean);
    return ids.length > 0 ? ids.join(' ') : null;
  });

  /** Puts the cursor in the field, to fill a value that is still needed. */
  focus(): void {
    this.field().nativeElement.focus();
  }

  protected onType(raw: string): void {
    this.draft.set(raw);
    const value = parse(raw);
    if (value !== undefined) this.value.set(value);
  }

  protected onSlide(raw: string): void {
    this.draft.set(null);
    this.value.set(Number(raw));
  }

  /** Tidies "2," into "2" once the person moves on, unless it's unreadable. */
  protected onBlur(): void {
    if (!this.invalid()) this.draft.set(null);
  }
}

/** A number, null for empty, undefined for text that isn't one. */
function parse(raw: string): number | null | undefined {
  const text = raw
    .trim()
    // Arabic-Indic and Persian digits, the Arabic decimal mark, a typeset minus.
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) =>
      String(d.charCodeAt(0) & 0xf),
    )
    .replace(/[\u066b,]/, '.')
    .replace(/[\u2212\u2013]/, '-');
  if (text === '') return null;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(text)) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}
