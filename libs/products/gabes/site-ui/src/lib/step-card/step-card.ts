import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * One numbered step of a form: a card with "3  When?" at the top and the
 * step's fields inside. A step with a problem gets a red ring.
 */
@Component({
  selector: 'gs-step-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="step" [class.problem]="problem()">
      <legend>
        <!-- &ngsp; keeps a space, so it reads "3 When?", not "3When?". -->
        <span class="n">{{ n() }}</span
        >&ngsp;<span>{{ title() }}</span>
      </legend>
      <div class="body"><ng-content /></div>
    </fieldset>
  `,
  styleUrl: './step-card.scss',
})
export class GsStepCard {
  /** The step's number, shown in a round badge. */
  readonly n = input.required<number>();
  readonly title = input.required<string>();
  /** Something in the step needs fixing. */
  readonly problem = input(false);
}
