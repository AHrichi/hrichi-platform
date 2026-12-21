import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
} from '@angular/core';
import type { GsChoice } from '../choice-group/choice-group';
import { uniqueId } from '../ids';

/**
 * Any number of choices (which activities), as chips that fill in when
 * picked. Each chip is a toggle button.
 */
@Component({
  selector: 'gs-toggle-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field">
      <span class="label" [class.hidden]="hideLabel()" [id]="ids.label">{{
        label()
      }}</span>
      @if (hint()) {
        <p class="hint" [id]="ids.hint">{{ hint() }}</p>
      }
      <div
        class="chips"
        role="group"
        [attr.aria-labelledby]="ids.label"
        [attr.aria-describedby]="hint() ? ids.hint : null"
      >
        @for (o of options(); track o.value) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="selected().includes(o.value)"
            (click)="toggle(o.value)"
          >
            <svg class="tick" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8.5 6.5 12 13 4.5" />
            </svg>
            <span>{{ o.label }}</span>
          </button>
        }
      </div>
    </div>
  `,
  styleUrl: './toggle-chips.scss',
})
export class GsToggleChips {
  readonly selected = model<readonly string[]>([]);
  readonly options = input.required<readonly GsChoice[]>();
  /** Names the group; hide it when a heading above already says it. */
  readonly label = input.required<string>();
  readonly hideLabel = input(false);
  readonly hint = input('');

  protected readonly ids = {
    label: uniqueId('gs-chips'),
    hint: uniqueId('gs-chips-hint'),
  };

  protected toggle(value: string): void {
    this.selected.update((list) =>
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
    );
  }
}
