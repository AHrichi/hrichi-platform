import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  allMaterials,
  currentSkill,
  dueCards,
  formatWeekday,
  MILESTONES,
  nextDue,
  parseDay,
  phaseOf,
  plural,
  skill,
  skillMaterials,
  START,
  weekOf,
} from '@ah/products/studytrack/domain';
import { RouterLink } from '@angular/router';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { Check } from '../ui/check';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { SkillMaterialsBlock } from '../ui/materials';
import { SkillSelect } from '../ui/skill-select';

export const TODAY_CARDS = [
  ['today:todays-plan', false],
  ['today:review', false],
  ['today:study-from', false],
  ['today:log-a-study-session', false],
  ['today:to-do-today', false],
  ['today:milestones', false],
] as const;

/**
 * Today: the plan's hours for today with one-tap logging, what to study
 * from, a session form, the day's to-dos and the milestones in reach.
 */
@Component({
  selector: 'st-today',
  imports: [
    AhButton,
    Check,
    RouterLink,
    FoldAll,
    FoldCard,
    SkillMaterialsBlock,
    SkillSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today.html',
  styles: `
    // Three columns on a wide screen; on a phone one, in the order the
    // day is used: the plan, what to study from, the log, to-dos, milestones.
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1fr);
      gap: var(--space-4);
      align-items: start;

      @media (width <= 1180px) {
        grid-template-rows: auto 1fr;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);

        .col-b {
          grid-row: 1 / span 2;
          grid-column: 2;
        }
      }

      @media (width <= 760px) {
        grid-template-columns: minmax(0, 1fr);

        .col {
          display: contents;
        }
      }
    }

    .col {
      display: grid;
      gap: var(--space-4);
      align-content: start;
      min-inline-size: 0;
    }

    .o2 {
      order: 2;
    }

    .o3 {
      order: 3;
    }

    .o4 {
      order: 4;
    }

    .o5 {
      order: 5;
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
      justify-content: space-between;
    }

    .task {
      display: flex;
      gap: var(--space-1);
      align-items: center;

      st-check {
        flex: 1;
      }
    }

    .add {
      display: flex;
      gap: var(--space-2);

      input {
        flex: 1;
      }
    }

    .next {
      margin: var(--space-3) 0 0;
    }

    .logged {
      margin-block-start: var(--space-4);
    }

    .review-line {
      margin: 0 0 var(--space-3);
    }
  `,
})
export class TodayScreen {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly f = F;
  protected readonly cards = TODAY_CARDS;

  protected readonly model = this.store.model;
  protected readonly current = computed(() => currentSkill(this.model()));

  protected readonly title = computed(
    () => `Today, ${formatWeekday(this.model().today)}`,
  );
  protected readonly sub = computed(() => {
    const t = this.model().today;
    if (t < START) return 'The plan starts on Mon 7 Dec 2026.';
    const week = weekOf(t);
    const { weeks } = this.model().targets;
    const cur = this.current();
    const when =
      week <= weeks
        ? `Week ${week} of ${weeks}`
        : `Week ${week}, after the planned end`;
    if (cur === null) return `${when} · every skill is done`;
    const s = skill(cur);
    return `${when} · Phase ${s.phase}, ${phaseOf(cur).name} · now on #${s.n} ${s.name}`;
  });

  protected readonly capacity = computed(() =>
    this.model().capacity(this.model().today),
  );
  protected readonly items = computed(
    () => this.model().plan.alloc[this.model().today] ?? [],
  );
  protected readonly meter = computed(() => {
    const cap = this.capacity();
    const logged = this.model().loggedToday;
    if (!(cap > 0 || logged > 0)) return null;
    return {
      logged,
      cap,
      pct: cap ? Math.min(100, (logged / cap) * 100) : 100,
    };
  });
  /** With nothing left today: the next day with study, and its plan. */
  protected readonly next = computed(() => {
    const model = this.model();
    for (let d = model.today + 1; d < model.today + 60; d++) {
      const items = model.plan.alloc[d];
      if (items) return { day: d, items };
    }
    return null;
  });

  /** Today's skills, or the current one on a rest day. */
  private readonly skills = computed(() => {
    const list = [...new Set(this.items().map(([n]) => n))];
    const cur = this.current();
    if (!list.length && cur !== null) list.push(cur);
    return list;
  });
  protected readonly materials = computed(() => {
    const state = this.store.state();
    const all = allMaterials(state);
    const seen = new Set<string>();
    return this.skills().map((n) => skillMaterials(state, n, all, seen, 3));
  });

  protected readonly milestones = computed(() => {
    const on = new Set(this.skills());
    return MILESTONES.map((m, i) => ({ ...m, i })).filter((m) =>
      on.has(m.skill),
    );
  });

  /** Cards due today (ADR-0038), at about 20 seconds a card. */
  protected readonly review = computed(() => {
    const cards = this.store.state().cards;
    const today = this.model().todayIso;
    const due = dueCards(cards, today).length;
    return {
      due,
      cards: cards.length,
      minutes: Math.max(1, Math.round((due * 20) / 60)),
      next: nextDue(cards, today),
      summary: due
        ? `${plural(due, 'card')} due`
        : cards.length
          ? 'Nothing due'
          : 'No cards yet',
    };
  });

  protected readonly loggedToday = computed(() =>
    this.store.state().logs.filter((l) => l.d === this.model().todayIso),
  );
  protected readonly tasks = computed(
    () => this.store.state().tasks[this.model().todayIso] ?? [],
  );
  /** The latest earlier day with open to-dos. */
  protected readonly carry = computed(() => {
    const today = this.model().todayIso;
    const tasks = this.store.state().tasks;
    const day = Object.keys(tasks)
      .filter((d) => d < today && tasks[d].some((t) => !t.x))
      .sort()
      .pop();
    if (!day) return null;
    const open = tasks[day].filter((t) => !t.x).length;
    return {
      day,
      text: `Bring over ${plural(open, 'open task')} from ${formatWeekday(parseDay(day))}`,
    };
  });

  protected readonly summaries = computed(() => {
    const model = this.model();
    const sessions = this.loggedToday().length;
    const ticked = this.milestones().filter(
      (m) => this.store.state().ms[m.i],
    ).length;
    const open = this.tasks().filter((t) => !t.x).length;
    return {
      plan: `${F.h(model.loggedToday)} of ${F.h(this.capacity())} h done today`,
      log: sessions
        ? `${plural(sessions, 'session')} logged today`
        : 'Nothing logged today',
      todo: this.tasks().length
        ? `${open} open of ${this.tasks().length}`
        : 'None yet',
      ms: `${ticked} of ${this.milestones().length} ticked`,
      from: `${plural(
        this.materials().reduce((n, b) => n + b.list.length, 0),
        'material',
      )}`,
    };
  });

  // The session form: the learner's choices, else today's defaults.
  protected readonly formSkill = signal<number | null>(null);
  protected readonly formDay = signal<string | null>(null);
  protected readonly formHours = signal('1');
  protected readonly formNote = signal('');
  protected readonly formFinishes = signal(false);
  protected readonly skillValue = computed(
    () => this.formSkill() ?? this.items()[0]?.[0] ?? this.current() ?? 34,
  );
  protected readonly dayValue = computed(
    () => this.formDay() ?? this.model().todayIso,
  );
  protected readonly taskText = signal('');

  protected logSession(): void {
    const logged = this.actions.logSession({
      skill: this.skillValue(),
      hours: Number(this.formHours()),
      day: this.dayValue(),
      note: this.formNote(),
      finishes: this.formFinishes(),
    });
    if (!logged) return;
    this.formSkill.set(null);
    this.formDay.set(null);
    this.formHours.set('1');
    this.formNote.set('');
    this.formFinishes.set(false);
  }

  protected addTask(): void {
    this.actions.addTask(this.taskText());
    this.taskText.set('');
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected roundHours(hours: number): number {
    return Math.round(hours * 100) / 100;
  }
}
