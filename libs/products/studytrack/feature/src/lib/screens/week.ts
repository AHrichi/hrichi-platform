import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  allMaterials,
  formatDay,
  type Habit,
  isoDay,
  MILESTONES,
  parseDay,
  plural,
  skillMaterials,
  START,
  studyRank,
  weekOf,
  weekStart,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { Check } from '../ui/check';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { SkillMaterialsBlock } from '../ui/materials';

export const WEEK_CARDS = [
  ['week:materials', false],
  ['week:study-hours-this-week', true],
  ['week:weekly-habits', false],
  ['week:milestones', false],
] as const;

const HABIT_TEXT: readonly [Habit, string][] = [
  ['noai', '90-minute no-AI session: blank file, one small feature, timed'],
  ['bug', 'Bug log updated with what AI got wrong'],
  ['talk', 'Explained one project aloud in English for 5 minutes'],
];

interface Pill {
  readonly skill: number;
  readonly hours: number;
  readonly planned: boolean;
}

/** One plan week: its days, hours, materials, habits and milestones. */
@Component({
  selector: 'st-week',
  imports: [AhButton, Check, FoldAll, FoldCard, SkillMaterialsBlock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './week.html',
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
      justify-content: space-between;
    }

    .days {
      margin-block-start: var(--space-2);
    }

    .day {
      display: grid;
      grid-template-columns: 7.5rem minmax(0, 1fr);
      gap: var(--space-3);
      align-items: center;
      padding-block: var(--space-2);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);

      @media (width <= 520px) {
        grid-template-columns: 6.75rem minmax(0, 1fr);
      }
    }

    .now {
      border-radius: var(--radius-md);
      background: color-mix(
        in srgb,
        var(--color-accent-default) 8%,
        transparent
      );
    }

    .when {
      padding-inline-start: var(--space-2);
      font-weight: var(--font-weight-semibold);
      // "Wed 10 Dec" reads as one label; never break it across lines.
      white-space: nowrap;
    }

    .pills {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .pill {
      padding: var(--space-1) var(--space-3);
      border: 2px solid var(--c);
      border-radius: var(--radius-pill);
      font-size: var(--font-size-200);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .done {
      background: color-mix(in srgb, var(--c) 18%, transparent);
      font-weight: var(--font-weight-semibold);
    }

    .planned {
      border-style: dashed;
    }

    .hours {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
    }

    .apps {
      margin: var(--space-2) 0 0;
    }
  `,
})
export class WeekScreen {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly f = F;
  protected readonly cards = WEEK_CARDS;
  protected readonly habits = HABIT_TEXT;
  private readonly chosen = signal<number | null>(null);

  protected readonly thisWeek = computed(() => {
    const t = this.store.model().today;
    return t < START ? 1 : weekOf(t);
  });
  protected readonly week = computed(() =>
    Math.max(1, this.chosen() ?? this.thisWeek()),
  );

  protected readonly view = computed(() => {
    const model = this.store.model();
    const state = this.store.state();
    const week = this.week();
    const start = weekStart(week);
    const today = model.today;
    const { weeks } = model.targets;
    let logged = 0;
    let planned = 0;
    let capacity = 0;
    const used = new Set<number>();
    const hours: Record<number, number> = {};
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = start + i;
      const iso = isoDay(d);
      const byskill: Record<number, number> = {};
      for (const log of state.logs) {
        if (log.d !== iso) continue;
        byskill[log.s] = (byskill[log.s] ?? 0) + log.h;
        logged += log.h;
        used.add(log.s);
        hours[log.s] = (hours[log.s] ?? 0) + log.h;
      }
      const plan = d >= today ? (model.plan.alloc[d] ?? []) : [];
      for (const [s, h] of plan) {
        planned += h;
        used.add(s);
        hours[s] = (hours[s] ?? 0) + h;
      }
      capacity += model.capacity(d);
      const pills: Pill[] = [
        ...Object.entries(byskill).map(([s, h]) => ({
          skill: Number(s),
          hours: h,
          planned: false,
        })),
        ...plan.map(([s, h]) => ({ skill: s, hours: h, planned: true })),
      ];
      return {
        day: d,
        today: d === today,
        pills,
        empty: model.capacity(d) > 0 && d < today ? 'Nothing logged' : 'Rest',
      };
    });
    const skills = [...used].sort((a, b) => studyRank(a) - studyRank(b));
    const all = allMaterials(state);
    const seen = new Set<string>();
    const applications = state.apps.filter((a) => {
      const d = parseDay(a.d);
      return d >= start && d < start + 7;
    }).length;
    return {
      title:
        week <= weeks
          ? `Week ${week} of ${weeks}`
          : `Week ${week}, after the planned end`,
      sub:
        `${formatDay(start)} to ${formatDay(start + 6)}` +
        (skills.length
          ? ` · skills ${skills.map((n) => `#${n}`).join(', ')}`
          : ''),
      logged,
      planned,
      capacity,
      pct: capacity ? Math.min(100, (logged / capacity) * 100) : 0,
      days,
      materials: skills.map((n) => ({
        block: skillMaterials(state, n, all, seen, 4),
        meta: `${F.h(hours[n] ?? 0)} h this week`,
      })),
      override: (week in state.set.ov ? state.set.ov[week] : null) as
        number | null,
      hours: state.set.ov[week] ?? state.set.wh,
      habits: state.hab[week] ?? {},
      applications,
      target: week <= 8 ? '1 to 2' : '3 to 4',
      milestones: MILESTONES.map((m, i) => ({ ...m, i })).filter((m) =>
        used.has(m.skill),
      ),
    };
  });

  protected readonly summaries = computed(() => {
    const v = this.view();
    const ms = this.store.state().ms;
    const habits = Object.values(v.habits).filter(Boolean).length;
    return {
      materials: plural(v.materials.length, 'skill'),
      hours: `${F.h(v.hours)} h planned this week`,
      habits: `${habits} of 3 ticked`,
      ms: `${v.milestones.filter((m) => ms[m.i]).length} of ${v.milestones.length} ticked`,
    };
  });

  protected go(step: -1 | 0 | 1): void {
    this.chosen.set(step === 0 ? null : Math.max(1, this.week() + step));
  }

  protected setHours(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.actions.setWeekHours(
      this.week(),
      raw === '' ? null : Number(raw) || 0,
    );
  }
}
