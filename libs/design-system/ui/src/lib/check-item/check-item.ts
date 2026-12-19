import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

let next = 0;

/**
 * One thing to tick off: a native checkbox in a row the size of a finger,
 * with a label and an optional hint. For check lists done standing up, in
 * gloves or at height, where a small box is easy to miss.
 *
 * It is controlled, like `ah-switch`: a tap only asks, through `changed`,
 * and the box shows what `checked` says, so a page can refuse.
 */
@Component({
  selector: 'ah-check-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './check-item.html',
  styleUrl: './check-item.scss',
})
export class CheckItem {
  readonly checked = input(false);
  readonly label = input.required<string>();
  /** One line under the label. */
  readonly hint = input<string>();
  readonly disabled = input(false);
  readonly changed = output<boolean>();

  protected readonly inputId = `ah-check-item-${++next}`;
  protected readonly hintId = `ah-check-item-hint-${next}`;

  protected flip(box: HTMLInputElement): void {
    const wanted = box.checked;
    // Show what the page keeps: put the box back until `checked` says so.
    box.checked = this.checked();
    this.changed.emit(wanted);
  }
}
