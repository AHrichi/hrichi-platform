import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { gateChecks, type Phase } from '@ah/products/studytrack/domain';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { Check } from './check';
import { F } from './format';

/** What a phase's gate asks for, ticked one by one. */
@Component({
  selector: 'st-gate-checks',
  imports: [Check],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (c of checks(); track c.id) {
      <st-check
        [checked]="c.done"
        (toggled)="actions.setGateCheck(c.id, $event)"
      >
        {{ c.text }}
        @if (c.by) {
          <span class="st-muted st-num">· by {{ f.isoDay(c.by) }}</span>
        }
        @if (c.retired) {
          <span class="st-tag">from the earlier plan</span>
        } @else if (c.parked) {
          <span class="st-tag">its skill is parked</span>
        }
      </st-check>
    } @empty {
      <p class="st-empty">Nothing to check: its skills are parked or moved.</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class GateChecks {
  private readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly f = F;
  readonly phase = input.required<Phase>();
  protected readonly checks = computed(() =>
    gateChecks(this.store.state(), this.phase()),
  );
}
