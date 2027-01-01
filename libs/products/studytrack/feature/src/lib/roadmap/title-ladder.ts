import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
} from '@angular/core';
import {
  currentTitle,
  phaseOf,
  titleLadder,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';

/**
 * How the job title grows with every skill finished (ADR-0059): a staircase
 * on a wide screen, a ladder from top to bottom on a narrow one. Each step
 * wears the colour of its phase, and lists the skills that lead to the title
 * and what each adds to it.
 */
@Component({
  selector: 'st-title-ladder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="stairs" [style.--steps]="rungs().length">
      @for (r of rungs(); track r.title; let i = $index) {
        <li
          class="stair"
          [class]="r.line"
          [class.is-reached]="r.reached"
          [style.--i]="i"
          [attr.aria-current]="r.now ? 'step' : null"
        >
          <p class="title">
            @if (r.now) {
              <span class="now">You are here</span>
            }
            {{ r.title }}
          </p>
          <ul>
            @for (s of r.steps; track s.skill) {
              <li>
                <button type="button" (click)="go.emit(s.skill)">
                  <span
                    class="dot"
                    [class]="s.line"
                    [class.is-done]="s.done"
                  ></span>
                  <span
                    ><b class="st-num">#{{ s.skill }}</b> {{ s.plus }}
                    @if (s.done) {
                      <span class="ah-visually-hidden">, finished</span>
                    }
                  </span>
                </button>
              </li>
            }
          </ul>
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }

    ol,
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    // From top to bottom, on one line that fills as titles are reached.
    .stair {
      position: relative;
      padding-block: 0 var(--space-4);
      padding-inline-start: 1.75rem;

      &::before {
        content: '';
        position: absolute;
        inset-block: 0.375rem -0.375rem;
        inset-inline-start: 0.4375rem;
        border-inline-start: 0.25rem solid
          color-mix(in srgb, var(--c) 34%, var(--color-bg-surface));
      }

      &::after {
        content: '';
        position: absolute;
        inset-block-start: 0.1875rem;
        inset-inline-start: 0;
        box-sizing: border-box;
        inline-size: 1.125rem;
        block-size: 1.125rem;
        border: 0.25rem solid var(--c);
        border-radius: 50%;
        background: var(--color-bg-surface);
      }

      &:last-child {
        padding-block-end: 0;

        &::before {
          display: none;
        }
      }

      &.is-reached::before {
        border-color: var(--c);
      }

      &.is-reached::after {
        background: var(--c);
      }
    }

    .title {
      margin: 0 0 var(--space-1);
      font-weight: var(--font-weight-bold);
      line-height: 1.3;
      text-wrap: balance;
    }

    .now {
      display: block;
      inline-size: fit-content;
      margin-block-end: var(--space-1);
      padding-inline: var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--color-text-default);
      color: var(--color-bg-canvas);
      font-size: var(--font-size-100);
      font-weight: var(--font-weight-semibold);
      line-height: 1.6;
    }

    button {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--space-2);
      align-items: baseline;
      inline-size: 100%;
      min-block-size: 1.75rem;
      padding: 0.1875rem 0;
      border: 0;
      background: none;
      color: var(--color-text-default);
      font: inherit;
      font-size: var(--font-size-100);
      line-height: 1.35;
      text-align: start;
      cursor: pointer;

      &:hover {
        text-decoration: underline;
        text-underline-offset: 0.2em;
      }
    }

    // A ring until the skill is finished, then a full dot.
    .dot {
      box-sizing: border-box;
      inline-size: 0.625rem;
      block-size: 0.625rem;
      border: 2px solid var(--c);
      border-radius: 50%;

      &.is-done {
        background: var(--c);
      }
    }

    // Side by side, every step higher than the one before.
    @container (width >= 68rem) {
      .stairs {
        display: grid;
        grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
        gap: 0.1875rem;
        align-items: end;
      }

      .stair {
        box-sizing: border-box;
        min-block-size: calc(11rem + var(--i) * 1.625rem);
        padding: var(--space-3) var(--space-2);
        border-block-start: 0.375rem solid
          color-mix(in srgb, var(--c) 45%, var(--color-bg-surface));
        background: color-mix(in srgb, var(--c) 7%, var(--color-bg-surface));

        &::before,
        &::after {
          display: none;
        }

        &.is-reached {
          border-block-start-color: var(--c);
          background: color-mix(in srgb, var(--c) 18%, var(--color-bg-surface));
        }

        &:first-child {
          border-end-start-radius: var(--radius-md);
        }

        &:last-child {
          padding-block-end: var(--space-3);
          border-end-end-radius: var(--radius-md);
        }
      }

      .title {
        font-size: var(--font-size-200);
        overflow-wrap: break-word;
      }
    }
  `,
})
export class TitleLadder {
  private readonly store = inject(StudyStore);
  /** The skill chosen. */
  readonly go = output<number>();

  protected readonly rungs = computed(() => {
    const state = this.store.state();
    const ladder = titleLadder(state);
    // The titles are reached one after the other. Before the first, the
    // learner already has the name it goes by.
    const reached = ladder.filter((r) => r.reached).length;
    const now =
      reached || ladder[0]?.title !== currentTitle(state).title
        ? reached - 1
        : 0;
    return ladder.map((r, i) => ({
      title: r.title,
      reached: r.reached,
      now: i === now,
      line: `st-p${phaseOf(state, r.steps[0].skill.n).tone}`,
      steps: r.steps.map((s) => ({
        skill: s.skill.n,
        plus: s.plus,
        done: s.done,
        line: `st-p${phaseOf(state, s.skill.n).tone}`,
      })),
    }));
  });
}
