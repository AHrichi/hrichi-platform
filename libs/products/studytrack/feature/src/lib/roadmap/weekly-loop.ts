import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  parseDay,
  plural,
  searching,
  sentApplications,
  shortName,
  weeklyApplications,
  weeklyBlocks,
  weekOf,
  weekStart,
} from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';

/** What each weekly skill hands to the next one round. */
const HANDS_ON: Readonly<Record<number, string>> = {
  40: 'You can say what you did',
  41: 'You can show it while someone watches',
  42: 'They hear of you',
};

/**
 * What runs every week beside the plan, drawn as the loop it is: practice
 * feeds the applications, they bring interviews, and what an interview shows
 * is missing goes back into the week and the plan.
 */
@Component({
  selector: 'st-weekly-loop',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="loop st-weekly">
      <ol>
        @for (s of stations(); track s.name) {
          <li>
            <span class="mark" aria-hidden="true">{{ s.mark }}</span>
            <div class="words">
              <a
                class="st-link name"
                [routerLink]="s.view"
                [queryParams]="s.params"
                [fragment]="s.fragment"
                >{{ s.name }}</a
              >
              <span class="st-small st-muted st-tabular">{{ s.note }}</span>
              <span class="st-small">{{ s.gives }}</span>
            </div>
          </li>
        }
      </ol>
      <p class="back">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M20 6v5a4 4 0 0 1-4 4H5M9 10l-5 5 5 5" />
        </svg>
        {{
          looking()
            ? "What you couldn't answer is what you practise next week"
            : 'And again next week'
        }}
      </p>
    </div>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }

    // One closed line: down the side on a narrow screen, across the top on a
    // wide one, and the way back along the bottom.
    .loop {
      --line: 0.375rem;
      --mark: 2.5rem;

      position: relative;
      margin-inline-start: calc((var(--mark) - var(--line)) / 2);
      margin-block-end: 1.75rem;
      padding-block: 1.75rem 3rem;
      border: var(--line) solid
        color-mix(in srgb, var(--c) 40%, var(--color-bg-surface));
      border-radius: 2.5rem;
    }

    ol {
      display: grid;
      gap: var(--space-5);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: grid;
      grid-template-columns: var(--mark) minmax(0, 1fr);
      gap: var(--space-3);
      align-items: start;
      margin-inline-start: calc((var(--mark) + var(--line)) / -2);
      padding-inline-end: var(--space-3);
    }

    .mark {
      display: grid;
      box-sizing: border-box;
      place-items: center;
      inline-size: var(--mark);
      block-size: var(--mark);
      border: 0.25rem solid var(--c);
      border-radius: 50%;
      background: var(--color-bg-surface);
      font-size: 0.8125rem;
      font-weight: var(--font-weight-bold);
    }

    .words {
      display: grid;
      gap: 0.125rem;
      justify-items: start;
      padding-block-start: var(--space-2);
    }

    .name {
      font-weight: var(--font-weight-semibold);
    }

    // On the bottom line, with a gap in it for the words.
    .back {
      position: absolute;
      inset-block-end: 0;
      inset-inline: 2.5rem;
      display: flex;
      gap: var(--space-2);
      align-items: center;
      inline-size: fit-content;
      margin: 0 auto;
      padding-inline: var(--space-3);
      background: var(--color-bg-surface);
      font-size: var(--font-size-200);
      font-weight: var(--font-weight-semibold);
      line-height: 1.3;
      text-wrap: balance;
      transform: translateY(calc(50% + var(--line) / 2));
    }

    svg {
      flex: none;
      inline-size: 1.5rem;
      block-size: 1.5rem;
      fill: none;
      stroke: var(--c);
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2.5;
    }

    :host-context([dir='rtl']) svg {
      transform: scaleX(-1);
    }

    @container (width >= 42rem) {
      .loop {
        margin-inline-start: 0;
        margin-block-start: calc((var(--mark) - var(--line)) / 2);
        padding: 0 clamp(2.25rem, 5cqi, 3.5rem) 2.75rem;
        border-radius: 4rem;
      }

      ol {
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        gap: var(--space-4);
      }

      li {
        display: block;
        margin-inline-start: 0;
        margin-block-start: calc((var(--mark) + var(--line)) / -2);
        padding-inline-end: 0;
      }
    }
  `,
})
export class WeeklyLoop {
  private readonly store = inject(StudyStore);
  protected readonly looking = computed(() => searching(this.store.state()));

  protected readonly stations = computed(() => {
    const state = this.store.state();
    const week = weekOf(this.store.today());
    const from = weekStart(week);
    const sent = sentApplications(state).filter((a) => {
      const day = parseDay(a.d);
      return day >= from && day < from + 7;
    }).length;
    const interviews = state.apps.filter((a) => a.iv).length;
    const aim = weeklyApplications(week);
    const blocks = weeklyBlocks(state, week, week).map((b) => ({
      mark: String(b.skill.n),
      name: shortName(this.store.state(), b.skill.n),
      note:
        b.skill.n === 42
          ? `${sent}${aim ? ` of ${aim}` : ''} sent this week`
          : `${F.h2(b.logged)} of ${F.h2(b.planned)} h this week`,
      gives: HANDS_ON[b.skill.n] ?? '',
      view: '/learn',
      params: { skill: b.skill.n } as Record<string, number>,
      fragment: 'skill' as string | undefined,
    }));
    if (!this.looking()) return blocks;
    return [
      ...blocks,
      {
        mark: '?',
        name: 'Interviews',
        note: interviews
          ? `${plural(interviews, 'interview')} so far`
          : 'None yet',
        gives: 'You learn what is missing',
        view: '/jobs',
        params: {},
        fragment: undefined,
      },
    ];
  });
}
