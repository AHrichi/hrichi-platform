import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
} from '@angular/core';
import { ScrollHint } from '../scroll-hint/scroll-hint';

export type FilterChipTone =
  'accent' | 'info' | 'success' | 'warning' | 'danger' | 'special' | 'neutral';

export interface FilterChip<T extends string = string> {
  readonly value: T;
  readonly label: string;
  /** Its colour on the page, so the chips are the key too. */
  readonly tone?: FilterChipTone;
}

/**
 * What a page shows, one chip per kind: on by default, a tap leaves it out.
 * With a `tone` each chip carries the colour its kind has on the page, so
 * the same row filters and explains.
 *
 * Every chip is a toggle button (`aria-pressed`) with a tick when on, so it
 * doesn't rely on colour. The row scrolls sideways on a phone and says so.
 */
@Component({
  selector: 'ah-filter-chips',
  imports: [ScrollHint],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row" ahScrollHint role="group" [attr.aria-label]="label()">
      @for (chip of chips(); track chip.value) {
        <button
          type="button"
          class="chip"
          [attr.data-tone]="chip.tone ?? null"
          [attr.aria-pressed]="on().has(chip.value)"
          (click)="toggle(chip.value)"
        >
          <span class="mark" aria-hidden="true">
            <svg viewBox="0 0 16 16"><path d="M3.5 8.5 7 12l6-7.5" /></svg>
          </span>
          {{ chip.label }}
        </button>
      }
    </div>
  `,
  styleUrl: './filter-chips.scss',
})
export class FilterChips<T extends string = string> {
  readonly chips = input.required<readonly FilterChip<T>[]>();
  /** The kinds shown. */
  readonly value = model.required<readonly T[]>();
  /** The group's name: "Show". */
  readonly label = input.required<string>();
  /** The chip that was tapped, for a page that keeps its own state. */
  readonly toggled = output<T>();

  protected readonly on = computed(() => new Set<T>(this.value()));

  protected toggle(value: T): void {
    const next = this.on().has(value)
      ? this.value().filter((v) => v !== value)
      : [...this.value(), value];
    this.value.set(next);
    this.toggled.emit(value);
  }
}
