import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  allMaterials,
  allSkills,
  chaptersRead,
  currentSkill,
  dayNumber,
  firstDays,
  FLUENT_CHAPTERS,
  FLUENT_CORE,
  FLUENT_SKILLS,
  formatMonth,
  formatWeekday,
  isoDay,
  mainMaterials,
  MATERIAL_TYPES,
  type Material,
  type MaterialType,
  materialsFor,
  milestonesOf,
  parkedSkills,
  parseDay,
  phasesOf,
  phaseOf,
  planSkills,
  plural,
  searching,
  type Skill,
  skillMaterials,
  START,
  startSkill,
  studyOrder,
  weeklySkills,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyFiles } from '../library/study-files';
import { StudyActions } from '../state/study-actions';
import { StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';
import { Check } from '../ui/check';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { Chapters, MaterialRow, SkillMaterialsBlock } from '../ui/materials';
import { SkillGuideView } from '../ui/skill-guide';
import { SkillSelect } from '../ui/skill-select';

const monthKey = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;

/**
 * Everything to learn: one skill at a time with its topics, materials and
 * finish line (ADR-0059), what this month holds, the Fluent Python chapter
 * plan, every material by phase, and a form to add your own.
 */
@Component({
  selector: 'st-learn',
  imports: [
    AhButton,
    Chapters,
    Check,
    FoldAll,
    FoldCard,
    MaterialRow,
    SkillGuideView,
    SkillMaterialsBlock,
    SkillSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './learn.html',
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
      justify-content: space-between;
    }

    .pick {
      max-inline-size: 28rem;
      margin-block-end: var(--space-4);
    }

    .guide-title {
      margin: 0 0 var(--space-2);
      font-size: var(--font-size-500);
      font-weight: 800;
      letter-spacing: -0.01em;
      line-height: 1.2;
      // Clear of the tabs, which stay at the top.
      scroll-margin-block-start: 6rem;

      &:focus {
        outline: none;
      }
    }

    .months {
      display: flex;
      gap: var(--space-2);
      margin-block-end: var(--space-4);
      padding-block-end: var(--space-2);
      overflow-x: auto;
      scrollbar-width: thin;

      button {
        flex: none;
        min-block-size: var(--control-height-md);
        padding-inline: var(--space-3);
        border: var(--border-width-hairline) solid var(--color-border-strong);
        border-radius: var(--radius-pill);
        background: var(--color-bg-canvas);
        color: var(--color-text-default);
        font: inherit;
        font-size: var(--font-size-200);
        font-weight: var(--font-weight-semibold);
        cursor: pointer;

        &.now {
          border-color: var(--color-accent-default);
        }

        &[aria-pressed='true'] {
          border-color: var(--color-text-default);
          background: var(--color-text-default);
          color: var(--color-bg-canvas);
        }
      }
    }

    .month {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
      gap: var(--space-5);
      align-items: start;

      @media (width <= 860px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    .goal {
      padding: var(--space-3) var(--space-4);
      border-inline-start: 4px solid var(--color-accent-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);

      p {
        margin: var(--space-1) 0 var(--space-2);
      }
    }

    .fp {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
      gap: var(--space-4);
      margin-block-start: var(--space-3);
    }

    .group-head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      align-items: center;
    }

    details {
      margin-block-start: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }

    summary {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      align-items: center;
      min-block-size: var(--control-height-md);
      padding-block: var(--space-2);
      cursor: pointer;

      b::before {
        content: '';
        display: inline-block;
        inline-size: 0.75rem;
        block-size: 0.75rem;
        margin-inline-end: var(--space-2);
        border-radius: 50%;
        background: var(--c, var(--color-border-strong));
      }
    }

    .later p {
      margin: var(--space-2) 0;
    }
  `,
})
export class LearnScreen {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  private readonly files = inject(StudyFiles);
  protected readonly prefs = inject(StudyPrefs);
  private readonly injector = inject(Injector);
  protected readonly f = F;
  protected readonly cards = computed(
    () =>
      [
        ['learn:skill', false],
        ['learn:by-month', false],
        ['learn:fluent-python', !this.reading()],
        ['learn:by-phase', true],
        ['learn:add-your-own', true],
      ] as const,
  );
  protected readonly types = Object.entries(MATERIAL_TYPES) as [
    MaterialType,
    string,
  ][];
  private readonly monthsBar = viewChild<ElementRef<HTMLElement>>('monthsBar');
  private readonly all = computed(() =>
    allMaterials(this.store.state(), this.files.ids()),
  );

  // Skill by skill

  /** The skill a link asks for, from the address: `?skill=14`. */
  readonly skill = input<string>();
  private readonly chosen = linkedSignal<number | null>(() => {
    const n = Number(this.skill());
    // Only the address chooses: a change to the tracker keeps the choice.
    const skills = untracked(() => allSkills(this.store.state()));
    return skills.some((s) => s.n === n) ? n : null;
  });
  /** The one chosen, or the one to study now. */
  protected readonly shown = computed(
    () => this.chosen() ?? startSkill(this.store.model()),
  );
  private readonly guideTitle =
    viewChild<ElementRef<HTMLElement>>('guideTitle');

  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);

  constructor() {
    // A link that asks for a skill, or for the chapters, opens its card.
    effect(() => {
      if (this.skill()) {
        untracked(() => this.prefs.setFolded('learn:skill', false));
      }
    });
    effect(() => {
      if (this.fragment() === 'fluent-python') {
        untracked(() => this.prefs.setFolded('learn:fluent-python', false));
      }
    });
  }

  protected choose(skill: number): void {
    this.chosen.set(skill);
  }

  /** Goes to a skill from a link on this page: a connection, a month's. */
  protected follow(skill: number): void {
    this.choose(skill);
    this.prefs.setFolded('learn:skill', false);
    afterNextRender(() => this.guideTitle()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected readonly kpis = computed(() => {
    const state = this.store.state();
    const all = this.all();
    let doing = 0;
    let done = 0;
    for (const m of all) {
      if (state.res[m.id] === 'doing') doing++;
      if (state.res[m.id] === 'done') done++;
    }
    const now = startSkill(this.store.model());
    return [
      [done, `done, of ${all.length} materials`],
      [doing, 'in progress'],
      [
        materialsFor(now, all).filter((m) => state.res[m.id] !== 'done').length,
        `left for ${F.short(now, state)}`,
      ],
      [state.myres.length, 'added by you'],
    ] as const;
  });

  // By month

  private readonly picked = signal<string | null>(null);
  protected readonly months = computed(() => {
    const model = this.store.model();
    const { end } = model.targets;
    const last = Math.max(end, model.end ?? end, model.today);
    const months: { key: string; label: string; first: number }[] = [];
    for (let y = 2026, m = 12; months.length < 24; m++) {
      if (m > 12) {
        m = 1;
        y++;
      }
      const first = dayNumber(y, m, 1);
      if (first > last) break;
      months.push({
        key: monthKey(y, m),
        label: `${formatMonth(first)}${months.length === 0 || m === 1 ? ` ${y}` : ''}`,
        first,
      });
    }
    return months;
  });
  protected readonly nowMonth = computed(() =>
    isoDay(Math.max(this.store.model().today, START)).slice(0, 7),
  );
  protected readonly month = computed(() => {
    const keys = this.months().map((m) => m.key);
    const picked = this.picked();
    if (picked && keys.includes(picked)) return picked;
    return keys.includes(this.nowMonth())
      ? this.nowMonth()
      : keys[keys.length - 1];
  });

  protected readonly monthView = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    const [y, m] = this.month().split('-').map(Number);
    const a = dayNumber(y, m, 1);
    const b = m === 12 ? dayNumber(y + 1, 1, 1) : dayNumber(y, m + 1, 1);
    const name = formatMonth(a, true);
    const hours: Record<number, { logged: number; planned: number }> = {};
    const add = (n: number, k: 'logged' | 'planned', h: number) => {
      (hours[n] ??= { logged: 0, planned: 0 })[k] += h;
    };
    for (const log of state.logs) {
      const d = parseDay(log.d);
      if (d >= a && d < b) add(log.s, 'logged', log.h);
    }
    for (let d = Math.max(a, model.today); d < b; d++) {
      for (const [n, h] of model.plan.alloc[d] ?? []) add(n, 'planned', h);
    }
    const order = studyOrder(state).map((s) => s.n);
    const skills = Object.keys(hours)
      .map(Number)
      .sort((p, q) => order.indexOf(p) - order.indexOf(q));
    const total = skills.reduce(
      (s, n) => s + hours[n].logged + hours[n].planned,
      0,
    );
    const finishing = order.filter((n) => {
      const e = state.done[n] ? model.doneDay[n] : model.plan.end[n];
      return e !== undefined && e >= a && e < b;
    });
    const gates = phasesOf(state).filter((p) => {
      const g = model.targets.gates[p.at - 1];
      return g >= a && g < b;
    });
    if (!skills.length && !finishing.length) {
      return {
        empty:
          b <= model.today
            ? `Nothing was logged in ${name}.`
            : `No study falls in ${name} at your current plan.`,
        name,
      } as const;
    }
    const all = this.all();
    const seen = new Set<string>();
    const text = (n: number) => {
      const x = hours[n] ?? { logged: 0, planned: 0 };
      if (x.logged && x.planned)
        return `${F.h(x.logged)} h logged, ${F.h(x.planned)} h planned`;
      return x.logged
        ? `${F.h(x.logged)} h logged`
        : `${F.h(x.planned)} h planned`;
    };
    return {
      empty: null,
      name,
      goal:
        `${F.h(total)} h of study across ${plural(skills.length, 'skill')}` +
        (b > model.today && a <= model.today ? ', logged and planned' : '') +
        '.' +
        (finishing.length
          ? ` Finish ${finishing.map((n) => F.tag(n, state)).join(', ')}.`
          : '') +
        gates
          .map(
            (p) =>
              ` Gate ${p.at}, ${p.name}, is on ${formatWeekday(model.targets.gates[p.at - 1])}.`,
          )
          .join('') +
        (b > model.today && searching(state)
          ? ' French, interview practice and applications go on beside it.'
          : ''),
      milestones: finishing.flatMap((n) =>
        milestonesOf(state, n).map((ms) => ({ ...ms, n })),
      ),
      blocks: skills.map((n) => ({
        block: skillMaterials(state, n, all, seen, 3),
        meta: text(n),
        finishing: finishing.includes(n),
      })),
    } as const;
  });

  protected pickMonth(key: string, button: HTMLElement): void {
    this.picked.set(key);
    const bar = this.monthsBar()?.nativeElement;
    if (bar?.clientWidth) {
      bar.scrollLeft =
        button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2;
    }
  }

  // Fluent Python

  protected readonly fluent = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    const firstDay = firstDays(model);
    const read = chaptersRead(state);
    const hours = FLUENT_CORE.reduce((s, c) => s + c.hours, 0);
    const left = FLUENT_CORE.filter((c) => !state.fp[c.n]).reduce(
      (s, c) => s + c.hours,
      0,
    );
    return {
      read,
      core: FLUENT_CORE.length,
      hours,
      left,
      pct: (read / FLUENT_CORE.length) * 100,
      groups: FLUENT_SKILLS.map((n) => ({
        skill: n,
        when: state.done[n]
          ? `done ${formatWeekday(model.doneDay[n])}`
          : firstDay[n] === undefined
            ? ''
            : firstDay[n] <= model.today
              ? 'you are on it now'
              : `starts ${formatWeekday(firstDay[n])}`,
      })),
      later: FLUENT_CHAPTERS.filter((c) => !c.skill).sort((p, q) => p.n - q.n),
    };
  });

  /** Whether the skill studied now has chapters of it to read. */
  protected readonly reading = computed(() =>
    FLUENT_SKILLS.includes(startSkill(this.store.model())),
  );

  // By phase

  /** The plan's skills by phase, then the weekly ones and the parked. */
  protected readonly groups = computed(() => {
    const state = this.store.state();
    const all = this.all();
    const current = currentSkill(this.store.model());
    const open = current === null ? 0 : phaseOf(this.store.state(), current).n;
    const group = (
      name: string,
      line: string,
      skills: readonly Skill[],
      main: readonly Material[] = [],
      isOpen = false,
    ) => {
      const mine = new Set(skills.map((s) => s.n));
      const list = all.filter((m) => m.skills.some((n) => mine.has(n)));
      const seen = new Set(main.map((m) => m.id));
      return {
        name,
        line,
        main,
        open: isOpen,
        done: list.filter((m) => state.res[m.id] === 'done').length,
        size: list.length,
        blocks: skills.map((s) => skillMaterials(state, s.n, all, seen)),
      };
    };
    return [
      ...phasesOf(state).map((p) =>
        group(
          `Phase ${p.at} · ${p.name}`,
          `st-p${p.tone}`,
          planSkills(state, p.n),
          mainMaterials(state, p.n),
          p.n === open,
        ),
      ),
      group('Every week', 'st-weekly', weeklySkills(state)),
      group('Parked', 'st-parked', parkedSkills(state)),
    ].filter((g) => g.blocks.length);
  });

  // Add your own

  protected readonly formSkill = signal<number | null>(null);
  protected readonly skillValue = computed(
    () => this.formSkill() ?? this.shown(),
  );
  protected readonly title = signal('');
  protected readonly url = signal('');
  protected readonly type = signal<MaterialType>('yt');

  protected add(): void {
    const added = this.actions.addMaterial({
      skill: this.skillValue(),
      title: this.title(),
      url: this.url(),
      type: this.type(),
    });
    if (added) {
      this.title.set('');
      this.url.set('');
    }
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected setType(event: Event): void {
    const value = this.value(event);
    if (value in MATERIAL_TYPES) this.type.set(value as MaterialType);
  }

  protected summaries = computed(() => {
    const f = this.fluent();
    const own = this.store.state().myres.length;
    return {
      month: this.months().find((m) => m.key === this.month())?.label ?? '',
      fluent: `${f.read} of ${f.core} chapters read`,
      phase: `${this.kpis()[0][0]} done`,
      own: own ? `${plural(own, 'material')} added` : 'None added',
    };
  });
}
