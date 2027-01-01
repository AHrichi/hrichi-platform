import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { titleAfter, titleText, trackOf } from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { F } from './format';

/**
 * The job title that finishing a skill brings, and the skills it still
 * waits for. Nothing for a weekly or a parked skill: they lead to no title.
 */
@Component({
  selector: 'st-title-line',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'st-small' },
  template: `
    @if (title(); as t) {
      {{ t.lead }} <b>{{ t.name }}</b
      >{{ t.wait }}
    }
  `,
  styles: `
    :host {
      display: block;

      &:empty {
        display: none;
      }
    }
  `,
})
export class TitleLine {
  private readonly store = inject(StudyStore);
  readonly skill = input.required<number>();

  protected readonly title = computed(() => {
    const state = this.store.state();
    const n = this.skill();
    const after = trackOf(state, n) === 'plan' ? titleAfter(state, n) : null;
    if (!after) return null;
    const { step, waitsFor } = after;
    const name = titleText(step);
    if (step.reached) return { lead: 'You can apply as', name, wait: '.' };
    const names = waitsFor.map((s) => F.short(s.n, state));
    const wait =
      names.length > 3
        ? `, once the ${names.length} skills before it are finished too.`
        : names.length
          ? `, once you finish ${names.join(' and ')} too.`
          : '.';
    return { lead: 'Finish it and you can apply as', name, wait };
  });
}
