import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

let next = 0;

/**
 * An on/off switch (WAI-ARIA switch pattern): a button with
 * `role="switch"`. Its name is the label; the hint describes it. The whole
 * row is the target, so a finger can't miss it. It is controlled: a flip
 * only asks, through `changed`, and the switch shows what `checked` says.
 * So the page can ask first, or refuse, and the switch never shows a state
 * that wasn't kept.
 */
@Component({
  selector: 'ah-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './switch.html',
  styleUrl: './switch.scss',
})
export class Switch {
  readonly checked = input(false);
  readonly label = input.required<string>();
  /** One line under the label: what turning it on means. */
  readonly hint = input<string>();
  readonly disabled = input(false);
  readonly changed = output<boolean>();

  protected readonly labelId = `ah-switch-label-${++next}`;
  protected readonly hintId = `ah-switch-hint-${next}`;

  protected toggle(): void {
    if (this.disabled()) return;
    this.changed.emit(!this.checked());
  }
}
