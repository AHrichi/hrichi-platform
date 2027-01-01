import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { weeklyBlocks, weekOf } from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { F } from './format';

/** One tap logs a short session: half an hour. */
const QUICK_HOURS = 0.5;

/**
 * What a week holds beside the plan's skills (ADR-0059): French and English,
 * interview practice and applications, each with its hours so far. The plan
 * fills one skill at a time; these run next to it, in no order.
 */
@Component({
  selector: 'st-weekly-blocks',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (b of blocks(); track b.skill) {
      <div class="st-item">
        <span class="st-dot st-weekly"></span>
        <div class="st-grow">
          <a
            class="st-link"
            routerLink="/learn"
            [queryParams]="{ skill: b.skill }"
            fragment="skill"
            >{{ f.skill(b.skill, store.state()) }}</a
          >
          <div class="st-small st-muted st-tabular">
            {{ f.h2(b.logged) }} of {{ f.h2(b.planned) }} h this week
          </div>
          <div class="st-bar st-weekly" aria-hidden="true">
            <i [style.inline-size.%]="b.pct"></i>
          </div>
        </div>
        @if (now()) {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="actions.logPlanned(b.skill, quick)"
          >
            Log {{ f.h(quick) }} h<span class="ah-visually-hidden">
              of {{ f.skill(b.skill, store.state()) }}</span
            >
          </button>
        }
      </div>
    } @empty {
      <p class="st-empty">
        Nothing runs beside the plan: the weekly skills are parked.
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .st-bar {
      margin-block-end: 0;
    }
  `,
})
export class WeeklyBlocks {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly f = F;
  protected readonly quick = QUICK_HOURS;
  readonly week = input.required<number>();

  private readonly thisWeek = computed(() => weekOf(this.store.today()));
  protected readonly now = computed(() => this.week() === this.thisWeek());
  protected readonly blocks = computed(() =>
    weeklyBlocks(this.store.state(), this.week(), this.thisWeek()).map((b) => ({
      skill: b.skill.n,
      planned: b.planned,
      logged: b.logged,
      pct: b.planned ? Math.min(100, (b.logged / b.planned) * 100) : 100,
    })),
  );
}
