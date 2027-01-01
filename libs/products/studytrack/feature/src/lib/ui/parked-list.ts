import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { guideOf, parkedSkills } from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { PlanEditor } from '../state/plan-editor';
import { StudyStore } from '../state/study-store';
import { F } from './format';

/**
 * The skills set aside: why each one waits, what is kept for it, and the
 * button that takes it back into the plan.
 */
@Component({
  selector: 'st-parked-list',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="st-small st-muted">
      Out of the totals and the end date, with every hour and tick kept. When
      you bring one back, you choose its phase and its hours.
    </p>
    <ul>
      @for (s of rows(); track s.n) {
        <li>
          <div class="st-grow">
            <a
              class="st-link name"
              routerLink="/learn"
              [queryParams]="{ skill: s.n }"
              fragment="skill"
              >{{ f.skill(s.n, store.state()) }}</a
            >
            <span class="st-small st-muted st-num"> {{ s.hours }}</span>
            <div class="st-small">{{ s.why }}</div>
          </div>
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            aria-haspopup="dialog"
            (click)="editor.edit(s.n)"
          >
            Bring back<span class="ah-visually-hidden">
              {{ f.skill(s.n, store.state()) }}</span
            >
          </button>
        </li>
      } @empty {
        <li class="st-empty">Nothing is parked.</li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }

    p {
      margin: 0 0 var(--space-3);
    }

    ul {
      display: grid;
      gap: 0 var(--space-6);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      gap: var(--space-3);
      align-items: center;
      min-inline-size: 0;
      padding-block: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }

    .name {
      font-weight: var(--font-weight-semibold);
    }

    button {
      flex: none;
    }

    @container (width >= 52rem) {
      ul {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class ParkedList {
  protected readonly store = inject(StudyStore);
  protected readonly editor = inject(PlanEditor);
  protected readonly f = F;

  protected readonly rows = computed(() => {
    const { logged, estimate } = this.store.model();
    return parkedSkills(this.store.state()).map((s) => {
      const done = logged[s.n] ?? 0;
      return {
        n: s.n,
        why: guideOf(s.n).why,
        hours: done
          ? `${F.h(done)} of ${F.h(estimate[s.n])} h kept`
          : `${F.h(estimate[s.n])} h`,
      };
    });
  });
}
