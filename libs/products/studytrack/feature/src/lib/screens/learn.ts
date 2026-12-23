import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  allMaterials,
  chaptersRead,
  currentSkill,
  dayNumber,
  FLUENT_CHAPTERS,
  FLUENT_CORE,
  FLUENT_SKILLS,
  formatMonth,
  formatWeekday,
  isoDay,
  mainMaterials,
  MATERIAL_TYPES,
  type MaterialType,
  MATERIALS,
  MILESTONES,
  parseDay,
  PHASE_MAIN,
  PHASES,
  plural,
  SKILLS,
  skillMaterials,
  START,
  STUDY_ORDER,
  studyRank,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { Check } from '../ui/check';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { Chapters, MaterialRow, SkillMaterialsBlock } from '../ui/materials';
import { SkillSelect } from '../ui/skill-select';

export const LEARN_CARDS = [
  ['learn:by-month', false],
  ['learn:fluent-python', false],
  ['learn:by-phase', false],
  ['learn:add-your-own', true],
] as const;

const monthKey = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;

/**
 * Materials for every skill: what this month holds, the Fluent Python
 * chapter plan, everything by phase, and a form to add your own.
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
  protected readonly f = F;
  protected readonly cards = LEARN_CARDS;
  protected readonly types = Object.entries(MATERIAL_TYPES) as [
    MaterialType,
    string,
  ][];
  private readonly monthsBar = viewChild<ElementRef<HTMLElement>>('monthsBar');

  protected readonly kpis = computed(() => {
    const state = this.store.state();
    const all = allMaterials(state);
    let doing = 0;
    let done = 0;
    for (const m of all) {
      if (state.res[m.id] === 'doing') doing++;
      if (state.res[m.id] === 'done') done++;
    }
    return [
      [done, `done, of ${all.length} materials`],
      [doing, 'in progress'],
      [
        MATERIALS.filter((m) => m.cost === 'Free').length,
        `of the ${MATERIALS.length} picked for you are free`,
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
    const skills = Object.keys(hours)
      .map(Number)
      .sort((p, q) => studyRank(p) - studyRank(q));
    const total = skills.reduce(
      (s, n) => s + hours[n].logged + hours[n].planned,
      0,
    );
    const finishing = STUDY_ORDER.map((s) => s.n).filter((n) => {
      const e = state.done[n] ? model.doneDay[n] : model.plan.end[n];
      return e !== undefined && e >= a && e < b;
    });
    const gates = PHASES.filter((p) => {
      const g = model.targets.gates[p.n - 1];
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
    const all = allMaterials(state);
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
          ? ` Finish ${finishing.map((n) => `#${n}`).join(', ')}.`
          : '') +
        gates
          .map(
            (p) =>
              ` Gate ${p.n}, ${p.name}, is on ${formatWeekday(model.targets.gates[p.n - 1])}.`,
          )
          .join(''),
      milestones: MILESTONES.map((ms, i) => ({ ...ms, i })).filter((ms) =>
        finishing.includes(ms.skill),
      ),
      blocks: skills.map((n) => ({
        block: skillMaterials(state, n, all, seen),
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
    const firstDay: Record<number, number> = {};
    for (const d of Object.keys(model.plan.alloc)
      .map(Number)
      .sort((p, q) => p - q)) {
      for (const [n] of model.plan.alloc[d]) firstDay[n] ??= d;
    }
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

  // By phase

  protected readonly openPhase = computed(() => {
    const cur = currentSkill(this.store.model());
    return cur === null ? 4 : SKILLS[cur - 1].phase;
  });
  protected readonly phases = computed(() => {
    const state = this.store.state();
    const all = allMaterials(state);
    return PHASES.map((p) => {
      const ids = new Set(
        all
          .filter((m) => m.skills.some((n) => SKILLS[n - 1].phase === p.n))
          .map((m) => m.id),
      );
      const seen = new Set<string>(PHASE_MAIN[p.n]);
      return {
        phase: p,
        done: [...ids].filter((id) => state.res[id] === 'done').length,
        size: ids.size,
        main: mainMaterials(p.n),
        blocks: SKILLS.filter((s) => s.phase === p.n).map((s) =>
          skillMaterials(state, s.n, all, seen),
        ),
      };
    });
  });

  // Add your own

  protected readonly formSkill = signal<number | null>(null);
  protected readonly skillValue = computed(
    () => this.formSkill() ?? currentSkill(this.store.model()) ?? 1,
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
      phase: `${this.phases().reduce((s, p) => s + p.done, 0)} done`,
      own: own ? `${plural(own, 'material')} added` : 'None added',
    };
  });
}
