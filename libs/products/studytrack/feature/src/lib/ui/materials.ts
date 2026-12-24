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
  canAttachPdf,
  chaptersRead,
  FLUENT_CORE,
  hasChapters,
  isSafeUrl,
  MAIN_MATERIALS,
  type Material,
  MATERIAL_TYPES,
  type SkillMaterials,
  youtubeEmbed,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyLmLinks } from '../library/study-lm';
import { PdfPick } from '../library/pdf-pick';
import { StudyFiles } from '../library/study-files';
import { StudySession } from '../library/study-session';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { Check } from './check';
import { F } from './format';
import { StatusSelect } from './status-select';

/** Where a material opens in the app: the player, the reader, its own view. */
export function materialView(m: Material, hasPdf: boolean): string[] {
  if (youtubeEmbed(m.url) !== null) return ['/watch', m.id];
  return [hasPdf ? '/read' : '/study', m.id];
}

/** Fluent Python's chapters for one skill, in reading order, to tick. */
@Component({
  selector: 'st-chapters',
  imports: [Check],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (c of chapters(); track c.n) {
      <st-check
        [checked]="!!store.state().fp[c.n]"
        (toggled)="actions.setChapter(c.n, $event)"
      >
        Ch {{ c.n }} {{ c.title }}
        <span class="st-muted st-tabular"
          >· {{ c.skim ? 'skim ' : '' }}pp. {{ c.from }}–{{ c.to }} ·
          {{ f.h(c.hours) }} h</span
        >
        @if (c.why) {
          <span class="why st-small st-muted">{{ c.why }}</span>
        }
      </st-check>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .why {
      display: block;
    }
  `,
})
export class Chapters {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly f = F;
  readonly skill = input.required<number>();
  protected readonly chapters = computed(() =>
    FLUENT_CORE.filter((c) => c.skill === this.skill()),
  );
}

/**
 * One material: what it is, where to study it in the app, its status, and
 * its chapters for a book.
 */
@Component({
  selector: 'st-material',
  imports: [AhButton, Chapters, PdfPick, RouterLink, StatusSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.st-done]': "status() === 'done'" },
  template: `
    @let m = material();
    <div class="st-grow">
      <span class="tags">
        <span class="st-tag">{{ types[m.type] }}</span>
        @if (main()) {
          <span class="st-tag st-tag--main">Main</span>
        }
      </span>
      <a class="st-link name" [routerLink]="view()">{{ m.title }}</a>
      @if (timing()) {
        <span class="st-tag">Timing now</span>
      }
      @if (meta()) {
        <div class="st-small st-muted">{{ meta() }}</div>
      }
      @if (m.note) {
        <div class="st-small">{{ m.note }}</div>
      }
      @if (watch() || pdf() || safe()) {
        <div class="study">
          @if (!watch() && !hasPdf() && safe()) {
            <a ahButton size="sm" [routerLink]="['/study', m.id]"
              >Study<span class="ah-visually-hidden">{{ m.title }}</span></a
            >
          }
          @if (watch()) {
            <a ahButton size="sm" [routerLink]="['/watch', m.id]"
              >Watch<span class="ah-visually-hidden">{{ m.title }}</span></a
            >
          }
          @if (pdf()) {
            @if (hasPdf()) {
              <a ahButton size="sm" [routerLink]="['/read', m.id]"
                >Read<span class="ah-visually-hidden">{{ m.title }}</span>
                @if (page()) {
                  <span class="st-tabular"> · p. {{ page() }}</span>
                }
              </a>
              <button class="drop st-small" type="button" (click)="dropPdf()">
                Remove PDF<span class="ah-visually-hidden"
                  >of {{ m.title }}</span
                >
              </button>
            } @else if (files.ready()) {
              <st-pdf-pick [id]="m.id" [title]="m.title" />
            }
          }
        </div>
      }
      @if (m.id === 'fluent') {
        @if (skill() && withChapters()) {
          <p class="lead st-small st-muted">
            Chapters for #{{ skill() }}, in this order:
          </p>
          <st-chapters [skill]="skill()" />
        } @else if (!skill()) {
          <p class="lead st-small st-muted">
            {{ read() }} of {{ core }} chapters in your plan read. The
            <a class="st-link" routerLink="/learn" fragment="fluent-python"
              >chapter plan</a
            >
            is on Learn.
          </p>
        }
      }
    </div>
    <div class="actions">
      <st-status-select [material]="m" />
      @if (m.mine) {
        <button
          class="st-x"
          type="button"
          [attr.aria-label]="'Remove ' + m.title"
          (click)="remove()"
        >
          ×
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      gap: var(--space-3);
      align-items: flex-start;
      padding-block: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }

    :host(:first-child) {
      border-block-start: 0;
    }

    :host(.st-done) .name {
      color: var(--color-text-muted);
      text-decoration: line-through;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
      margin-block-end: var(--space-1);
    }

    .name {
      display: block;
      font-weight: var(--font-weight-semibold);
      overflow-wrap: anywhere;
    }

    .lead {
      margin: var(--space-2) 0 0;
    }

    .study {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
      margin-block-start: var(--space-2);
    }

    .drop {
      min-block-size: var(--control-height-sm);
      padding-inline: var(--space-2);
      border: 0;
      background: none;
      color: var(--color-text-muted);
      font: inherit;
      font-size: var(--font-size-200);
      text-decoration: underline;
      cursor: pointer;

      &:hover {
        color: var(--color-text-default);
      }
    }

    .actions {
      display: flex;
      flex: none;
      gap: var(--space-1);
      align-items: center;
    }

    // On a phone the status shares the first row with the kind, so the
    // words get the full width.
    @media (width <= 520px) {
      :host {
        position: relative;
      }

      .tags {
        align-items: center;
        min-block-size: var(--control-height-md);
        padding-inline-end: 11rem;
      }

      .actions {
        position: absolute;
        inset-block-start: var(--space-3);
        inset-inline-end: 0;
      }
    }
  `,
})
export class MaterialRow {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly files = inject(StudyFiles);
  private readonly session = inject(StudySession);
  protected readonly types = MATERIAL_TYPES;
  protected readonly core = FLUENT_CORE.length;
  readonly material = input.required<Material>();
  /** The skill it's listed under; 0 in a phase's main list. */
  readonly skill = input(0);

  protected readonly status = computed(
    () => this.store.state().res[this.material().id] ?? '',
  );
  protected readonly main = computed(() =>
    MAIN_MATERIALS.has(this.material().id),
  );
  protected readonly safe = computed(() => isSafeUrl(this.material().url));
  /** Plays in the Watch view: a YouTube video or playlist. */
  protected readonly watch = computed(
    () => youtubeEmbed(this.material().url) !== null,
  );
  /** Takes a PDF: anything read rather than watched. */
  protected readonly pdf = computed(() => canAttachPdf(this.material()));
  protected readonly hasPdf = computed(() =>
    this.files.ids().has(this.material().id),
  );
  protected readonly page = computed(
    () => this.store.state().pl[this.material().id] ?? 0,
  );
  protected readonly view = computed(() =>
    materialView(this.material(), this.hasPdf()),
  );
  protected readonly timing = computed(
    () => this.session.current()?.id === this.material().id,
  );
  protected readonly withChapters = computed(() => hasChapters(this.skill()));
  protected readonly read = computed(() => chaptersRead(this.store.state()));
  protected readonly meta = computed(() => {
    const m = this.material();
    return [m.by, m.hours ? `${F.h(m.hours)} h` : '', m.cost]
      .filter(Boolean)
      .join(' · ');
  });

  /** Removes the learner's own material, and its PDF on this device. */
  protected remove(): void {
    const id = this.material().id;
    this.actions.removeMaterial(id);
    void this.files.remove(id);
  }

  protected async dropPdf(): Promise<void> {
    const m = this.material();
    await this.files.remove(m.id);
    this.store.say(`Removed the PDF of ${m.title} from this device`);
  }
}

/** A skill's materials under its name, with what else it uses. */
@Component({
  selector: 'st-skill-materials',
  imports: [MaterialRow, Chapters, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let b = block();
    <div class="head">
      @if (named()) {
        <span class="st-dot" [class]="line()"></span>
        <b>{{ f.skill(b.skill) }}</b>
      }
      @if (meta()) {
        <span class="st-small st-muted st-num">{{ meta() }}</span>
      }
      @if (finishing()) {
        <span class="st-tag">finish this month</span>
      }
      @if (studyLm(); as url) {
        <a
          class="st-link st-small studylm"
          [href]="url"
          target="_blank"
          rel="noopener"
          >Study in StudyLM<span class="ah-visually-hidden">
            for {{ f.skill(b.skill) }} (opens in a new tab)</span
          ></a
        >
      }
    </div>
    <div class="list">
      @for (m of b.list; track m.id) {
        <st-material [material]="m" [skill]="b.skill" />
      }
      @if (b.chaptersAgain) {
        <div class="again">
          <span class="st-tag">Book</span>
          <b class="again-title">Fluent Python</b>
          <p class="st-small st-muted lead">
            Chapters for #{{ b.skill }}, in this order:
          </p>
          <st-chapters [skill]="b.skill" />
        </div>
      }
    </div>
    @if (b.empty === 'all-done') {
      <p class="more">
        Every material for this skill is done. Put the time into the milestone.
      </p>
    } @else if (b.empty === 'none') {
      <p class="more">
        Nothing listed yet. Add your own in
        <a class="st-link" routerLink="/learn">Learn</a>.
      </p>
    }
    @if (b.alsoAbove.length || b.doneCount || b.hidden) {
      <p class="more">
        @if (b.alsoAbove.length) {
          <span>Also uses, listed above: {{ b.alsoAbove.join('; ') }}</span>
        }
        @if (b.doneCount) {
          <span>{{ b.doneCount }} done</span>
        }
        @if (b.hidden) {
          @if (inLearn()) {
            <button class="st-link" type="button" (click)="more.emit(b.skill)">
              {{ b.hidden }} more for #{{ b.skill }}
            </button>
          } @else {
            <a
              class="st-link"
              routerLink="/learn"
              [queryParams]="{ skill: b.skill }"
              fragment="skill"
              >{{ b.hidden }} more for #{{ b.skill }}</a
            >
          }
        }
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-block: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }

    :host(:first-child) {
      border-block-start: 0;
      padding-block-start: 0;
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      align-items: center;
    }

    .studylm {
      margin-inline-start: auto;
    }

    .list {
      padding-inline-start: var(--space-5);
    }

    .again {
      padding-block: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }

    .again-title {
      display: block;
      margin-block-start: var(--space-1);
    }

    .lead {
      margin: var(--space-2) 0 0;
    }

    .more {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      margin: var(--space-1) 0 0;
      padding-inline-start: var(--space-5);
      color: var(--color-text-muted);
      font-size: var(--font-size-200);
    }

    @media (width <= 520px) {
      .list,
      .more {
        padding-inline-start: 0;
      }
    }
  `,
})
export class SkillMaterialsBlock {
  protected readonly f = F;
  private readonly store = inject(StudyStore);
  private readonly links = inject(StudyLmLinks);
  readonly block = input.required<SkillMaterials>();
  /** Hours beside the name: this week's, this month's. */
  readonly meta = input('');
  readonly finishing = input(false);
  /** Off where the skill's name is already above the list. */
  readonly named = input(true);
  /** On Learn, the rest of the list is on the same page. */
  readonly inLearn = input(false);
  /** The skill whose whole list is asked for, from `inLearn`. */
  readonly more = output<number>();
  protected readonly line = computed(() =>
    F.line(this.block().skill, this.store.state()),
  );
  /** Hands the skill and its materials to StudyLM (ADR-0036). */
  protected readonly studyLm = computed(() =>
    this.links.forSkill(this.block().skill),
  );
}
