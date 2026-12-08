import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { PHASES, SKILLS } from '@ah/products/studytrack/domain';

/** A skill picker, grouped by phase. */
@Component({
  selector: 'st-skill-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <select [id]="selectId()" (change)="pick($event)">
      @for (p of phases; track p.n) {
        <optgroup [label]="'Phase ' + p.n + ' · ' + p.name">
          @for (s of skillsOf(p.n); track s.n) {
            <option [value]="s.n" [selected]="s.n === value()">
              #{{ s.n }} {{ s.name }}
            </option>
          }
        </optgroup>
      }
    </select>
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class SkillSelect {
  protected readonly phases = PHASES;
  readonly value = input.required<number>();
  /** The select's id, for its label's \`for\`. */
  readonly selectId = input.required<string>();
  readonly picked = output<number>();

  protected skillsOf(phase: number) {
    return SKILLS.filter((s) => s.phase === phase);
  }

  protected pick(event: Event): void {
    this.picked.emit(Number((event.target as HTMLSelectElement).value));
  }
}
