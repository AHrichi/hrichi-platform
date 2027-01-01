import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { skillProof, trackOf } from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { Check } from './check';
import { F } from './format';
import { TitleLine } from './title-line';

/**
 * What confirms that a skill is finished (ADR-0059): what the learner should
 * be able to do and what they should have built, ticked one by one, then the
 * button that marks it finished and the job title that comes with it.
 */
@Component({
  selector: 'st-finish-line',
  imports: [AhButton, Check, TitleLine],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = proof();
    @if (p.total) {
      <div class="count st-small">
        <b class="st-num">{{ p.ticked }} of {{ p.total }}</b> ticked
        <div class="st-bar" [class]="line()" aria-hidden="true">
          <i [style.inline-size.%]="(p.ticked / p.total) * 100"></i>
        </div>
      </div>
    } @else {
      <p class="st-small st-muted">
        You added this skill, so you decide when it's finished.
      </p>
    }

    @if (p.can.length) {
      <h4 class="st-h">You should be able to</h4>
    }
    @for (c of p.can; track c.id; let i = $index) {
      <st-check
        [checked]="c.done"
        (toggled)="actions.setCan(skill(), i, $event)"
        >{{ c.text }}</st-check
      >
    }

    @if (p.milestones.length) {
      <h4 class="st-h">And have built or done</h4>
      @for (m of p.milestones; track m.id) {
        <st-check
          [checked]="m.done"
          (toggled)="actions.setMilestone(+m.id, $event)"
        >
          {{ m.text }}
          @if (m.by) {
            <span class="st-muted st-num">· by {{ f.isoDay(m.by) }}</span>
          }
          @if (m.retired) {
            <span class="st-tag">from the earlier plan</span>
          }
        </st-check>
      }
    }

    @if (ends()) {
      <div class="end">
        @if (done(); as day) {
          <span class="st-small"
            ><b>Finished</b>
            <span class="st-num">{{ f.isoWeekday(day) }}</span></span
          >
          <button
            ahButton="ghost"
            size="sm"
            type="button"
            (click)="actions.toggleDone(skill())"
          >
            Not finished after all
          </button>
        } @else {
          <button
            [ahButton]="p.ready ? 'primary' : 'secondary'"
            size="sm"
            type="button"
            (click)="actions.toggleDone(skill())"
          >
            {{ p.ready || !p.total ? 'Mark it finished' : 'Finish it anyway' }}
          </button>
          @if (p.total) {
            <span class="st-small st-muted">{{
              p.ready ? 'Everything is ticked.' : p.total - p.ticked + ' to go'
            }}</span>
          }
        }
      </div>
    }
    @if (titled()) {
      <st-title-line [skill]="skill()" />
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .count {
      margin-block-end: var(--space-3);
    }

    st-check + .st-h {
      margin-block-start: var(--space-4);
    }

    .end {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;
      margin-block-start: var(--space-3);
    }

    st-title-line {
      margin-block-start: var(--space-3);
    }
  `,
})
export class FinishLine {
  private readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly f = F;
  readonly skill = input.required<number>();
  /** Off where the title it brings is already said. */
  readonly titled = input(true);

  protected readonly proof = computed(() =>
    skillProof(this.store.state(), this.skill()),
  );
  protected readonly line = computed(() =>
    F.line(this.skill(), this.store.state()),
  );
  /** A weekly skill goes on every week, and a parked one waits. */
  protected readonly ends = computed(
    () => trackOf(this.store.state(), this.skill()) === 'plan',
  );
  protected readonly done = computed(
    () => this.store.state().done[this.skill()] ?? '',
  );
}
