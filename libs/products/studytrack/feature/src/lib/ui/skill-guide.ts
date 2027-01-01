import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  allMaterials,
  firstDays,
  formatWeekday,
  guideOf,
  parseDay,
  skillMaterials,
  skillOf,
  skillProof,
  stageOf,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { MaterialViews } from '../library/material-views';
import { StudyFiles } from '../library/study-files';
import { PlanEditor } from '../state/plan-editor';
import { StudyStore } from '../state/study-store';
import { FinishLine } from './finish-line';
import { F } from './format';
import { SkillMaterialsBlock } from './materials';
import { SkillTies } from './skill-ties';
import { TitleLine } from './title-line';

/**
 * Everything about one skill (ADR-0059): what it's for, what to learn, what
 * it connects to, the materials, where to practise, and the finish line.
 * `brief` is the version beside the map: the connections first, the lists
 * folded, and a link to the whole.
 */
@Component({
  selector: 'st-skill-guide',
  imports: [
    AhButton,
    FinishLine,
    RouterLink,
    SkillMaterialsBlock,
    SkillTies,
    TitleLine,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = guide();
    @let w = where();
    <p class="where">
      <span class="st-chip" [class]="line()">{{ w.label }}</span>
      <span class="st-small st-muted st-tabular">{{ w.text }}</span>
      @if (w.parked) {
        <button
          ahButton="secondary"
          size="sm"
          type="button"
          aria-haspopup="dialog"
          (click)="editor.edit(skill())"
        >
          Bring back
        </button>
      }
    </p>
    <p class="why">{{ g.why }}</p>

    @if (brief()) {
      <st-title-line [skill]="skill()" />
      <st-skill-ties [skill]="skill()" (go)="go.emit($event)" />
      <div class="folds">
        @if (g.learn.length) {
          <details>
            <summary>
              What to learn
              <span class="st-muted st-num">{{ g.learn.length }}</span>
            </summary>
            <ol>
              @for (topic of g.learn; track topic) {
                <li>{{ topic }}</li>
              }
            </ol>
          </details>
        }
        <details>
          <summary>
            Materials
            <span class="st-muted st-num">{{ block().list.length }}</span>
          </summary>
          <ul>
            @for (m of links(); track m.id) {
              <li>
                <a class="st-link" [routerLink]="m.view">{{ m.title }}</a>
                <span class="st-muted">{{ m.meta }}</span>
              </li>
            } @empty {
              <li>None yet: add your own in Learn.</li>
            }
          </ul>
        </details>
        @if (g.practice) {
          <details>
            <summary>Where to practise</summary>
            <p>{{ g.practice }}</p>
          </details>
        }
        <details>
          <summary>
            What you should be able to do
            <span class="st-muted st-num"
              >{{ proof().ticked }} of {{ proof().total }}</span
            >
          </summary>
          <st-finish-line [skill]="skill()" [titled]="false" />
        </details>
      </div>
      <a
        ahButton="secondary"
        size="sm"
        class="whole"
        routerLink="/learn"
        [queryParams]="{ skill: skill() }"
        fragment="skill"
        >Study it in Learn</a
      >
    } @else {
      <div class="cols">
        <div class="about">
          @if (g.learn.length) {
            <section>
              <h4 class="st-h">What to learn</h4>
              <ol>
                @for (topic of g.learn; track topic) {
                  <li>{{ topic }}</li>
                }
              </ol>
            </section>
          }
          @if (g.practice) {
            <section>
              <h4 class="st-h">Where to practise</h4>
              <p>{{ g.practice }}</p>
            </section>
          }
          <st-skill-ties [skill]="skill()" (go)="go.emit($event)" />
        </div>
        <section class="finish">
          <h4 class="st-h">Finish line</h4>
          <st-finish-line [skill]="skill()" />
        </section>
      </div>
      <section class="materials">
        <h4 class="st-h">Materials, in the order to use them</h4>
        <st-skill-materials [block]="block()" [named]="false" />
        @if (!block().list.length) {
          <p class="st-small st-muted">
            None yet: add your own with "Add your own material", below.
          </p>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }

    .where {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;
      margin: 0 0 var(--space-3);
    }

    .why {
      max-inline-size: 68ch;
      margin: 0 0 var(--space-4);
      text-wrap: pretty;
    }

    st-title-line {
      margin-block-end: var(--space-4);
      text-wrap: pretty;
    }

    .cols,
    .about {
      display: grid;
      gap: var(--space-5);
      align-content: start;
    }

    section p {
      max-inline-size: 68ch;
      margin: 0;
    }

    ol,
    ul {
      display: grid;
      gap: var(--space-1);
      max-inline-size: 68ch;
      margin: 0;
      padding-inline-start: 1.5rem;
    }

    .materials {
      margin-block-start: var(--space-5);
    }

    .folds {
      margin-block: var(--space-4);
      border-block-end: var(--border-width-hairline) solid
        var(--color-border-default);
      font-size: var(--font-size-200);
    }

    details {
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);

      > ol,
      > ul,
      > p,
      > st-finish-line {
        margin: 0 0 var(--space-3);
      }
    }

    summary {
      min-block-size: var(--control-height-md);
      padding-block: var(--space-2);
      font-weight: var(--font-weight-semibold);
      line-height: 1.75rem;
      cursor: pointer;
    }

    .whole {
      margin-block-start: var(--space-4);
    }

    @container (width >= 52rem) {
      .cols {
        grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
        gap: var(--space-6);
      }

      .finish {
        align-self: start;
        padding: var(--space-4);
        border-radius: var(--radius-md);
        background: var(--color-bg-canvas);
      }
    }
  `,
})
export class SkillGuideView {
  private readonly store = inject(StudyStore);
  private readonly files = inject(StudyFiles);
  private readonly views = inject(MaterialViews);
  protected readonly editor = inject(PlanEditor);
  readonly skill = input.required<number>();
  /** The short version, for a narrow panel. */
  readonly brief = input(false);
  /** Another skill, chosen from the connections. */
  readonly go = output<number>();

  protected readonly guide = computed(() => guideOf(this.skill()));
  protected readonly line = computed(() =>
    F.line(this.skill(), this.store.state()),
  );

  /** Where the learner is with it, and when the plan has it. */
  protected readonly where = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    const n = this.skill();
    const logged = model.logged[n] ?? 0;
    const estimate = model.estimate[n];
    const from = firstDays(model)[n];
    const end = model.plan.end[n];
    const until =
      end === undefined ? '' : ` · planned to finish ${formatWeekday(end)}`;
    const parked = false;
    switch (stageOf(state, model, n)) {
      case 'done':
        return {
          label: 'Finished',
          text: `${formatWeekday(parseDay(state.done[n]))} · ${F.h(logged)} h logged`,
          parked,
        };
      case 'current':
        return {
          label: 'You are here',
          text: `${F.h(logged)} of ${F.h(estimate)} h logged${until}`,
          parked,
        };
      case 'started':
        return {
          label: 'Started',
          text: `${F.h(logged)} of ${F.h(estimate)} h logged${until}`,
          parked,
        };
      case 'weekly':
        return {
          label: 'Every week',
          text: `${F.h(skillOf(state, n).hours)} h in a full week · ${F.h(logged)} h logged so far`,
          parked,
        };
      case 'parked':
        return {
          label: 'Parked',
          text: logged
            ? `${F.h(logged)} of ${F.h(estimate)} h logged and kept`
            : `${F.h(estimate)} h, when you bring it back`,
          parked: true,
        };
      default:
        return {
          label: 'Not started',
          text: `${F.h(estimate)} h${from === undefined ? '' : ` · from ${formatWeekday(from)}`}${until}`,
          parked,
        };
    }
  });

  protected readonly proof = computed(() =>
    skillProof(this.store.state(), this.skill()),
  );
  protected readonly block = computed(() => {
    const state = this.store.state();
    const all = allMaterials(state, this.files.ids());
    return skillMaterials(state, this.skill(), all, new Set());
  });
  protected readonly links = computed(() =>
    this.block().list.map((m) => ({
      id: m.id,
      title: m.title,
      view: this.views.link(m),
      meta: [m.by, m.hours ? `${F.h(m.hours)} h` : '']
        .filter(Boolean)
        .join(' · '),
    })),
  );
}
