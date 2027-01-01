import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import {
  parkedSkills,
  phasesOf,
  planSkills,
  weeklySkills,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { F } from './format';

/**
 * A skill picker: the plan's by phase, in study order, then the weekly ones
 * and the parked.
 */
@Component({
  selector: 'st-skill-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <select [id]="selectId()" (change)="pick($event)">
      @for (g of groups(); track g.label) {
        <optgroup [label]="g.label">
          @for (s of g.skills; track s.n) {
            <option [value]="s.n" [selected]="s.n === value()">
              {{ f.skill(s.n, store.state()) }}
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
  protected readonly store = inject(StudyStore);
  protected readonly f = F;
  readonly value = input.required<number>();
  /** The select's id, for its label's \`for\`. */
  readonly selectId = input.required<string>();
  readonly picked = output<number>();

  protected readonly groups = computed(() => {
    const state = this.store.state();
    return [
      ...phasesOf(state).map((p) => ({
        label: `Phase ${p.at} · ${p.name}`,
        skills: planSkills(state, p.n),
      })),
      { label: 'Every week', skills: weeklySkills(state) },
      { label: 'Parked', skills: parkedSkills(state) },
    ].filter((g) => g.skills.length);
  });

  protected pick(event: Event): void {
    this.picked.emit(Number((event.target as HTMLSelectElement).value));
  }
}
