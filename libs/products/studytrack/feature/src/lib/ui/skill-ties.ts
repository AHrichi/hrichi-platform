import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import {
  type Link,
  needsOf,
  trackOf,
  unlocks,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { F } from './format';

/**
 * How a skill connects to the others: what it builds on and what it opens,
 * each with the reason. Choosing one goes to it.
 */
@Component({
  selector: 'st-skill-ties',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (side of sides(); track side.title) {
      <div>
        <h4 class="st-h">{{ side.title }}</h4>
        <ul>
          @for (l of side.links; track l.skill) {
            <li>
              <button type="button" (click)="go.emit(l.skill)">
                <span class="st-dot" [class]="l.line"></span>
                <span
                  ><span class="name">{{
                    f.short(l.skill, store.state())
                  }}</span>
                  @if (l.state) {
                    <span class="st-tag">{{ l.state }}</span>
                  }
                  <span class="why">{{ l.why }}</span></span
                >
              </button>
            </li>
          } @empty {
            <li class="st-small st-muted">{{ side.none }}</li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
      gap: var(--space-4);
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    button {
      display: flex;
      gap: var(--space-2);
      align-items: baseline;
      inline-size: 100%;
      min-block-size: var(--control-height-md);
      padding: var(--space-1) 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: var(--font-size-200);
      line-height: 1.35;
      text-align: start;
      cursor: pointer;
    }

    .st-tag {
      margin-inline-start: var(--space-1);
    }

    .why {
      display: block;
      color: var(--color-text-muted);
    }

    .name {
      font-weight: var(--font-weight-semibold);
      text-decoration: underline;
      text-decoration-color: var(--color-border-strong);
      text-underline-offset: 0.2em;
    }

    button:hover .name {
      text-decoration-color: currentcolor;
    }
  `,
})
export class SkillTies {
  protected readonly store = inject(StudyStore);
  protected readonly f = F;
  readonly skill = input.required<number>();
  /** The skill chosen. */
  readonly go = output<number>();

  protected readonly sides = computed(() => {
    const state = this.store.state();
    const n = this.skill();
    const show = (links: readonly Link[]) =>
      links.map((l) => ({
        ...l,
        line: F.line(l.skill, state),
        state: l.parked ? 'parked' : state.done[l.skill] ? 'finished' : '',
      }));
    const opens = show(unlocks(state, n));
    return [
      {
        title: 'Builds on',
        links: show(needsOf(state, n)),
        none:
          trackOf(state, n) === 'plan'
            ? 'Nothing: you can start here.'
            : 'Nothing in the plan.',
      },
      ...(opens.length ? [{ title: 'Opens', links: opens, none: '' }] : []),
    ];
  });
}
