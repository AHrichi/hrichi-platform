import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { StudyPrefs } from '../state/study-prefs';

/**
 * A tick box with its words. Ticked, the words are crossed out; ticking
 * gives a short flash when things may move.
 */
@Component({
  selector: 'st-check',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label
      class="st-check"
      [class.st-checked]="checked()"
      [class.st-pop]="popping()"
    >
      <input type="checkbox" [checked]="checked()" (change)="change($event)" />
      <span><ng-content /></span>
    </label>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class Check {
  private readonly prefs = inject(StudyPrefs);
  readonly checked = input(false);
  readonly toggled = output<boolean>();
  protected readonly popping = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected change(event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    if (on && this.prefs.moving()) {
      this.popping.set(true);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.popping.set(false), 1100);
    }
    this.toggled.emit(on);
  }
}
