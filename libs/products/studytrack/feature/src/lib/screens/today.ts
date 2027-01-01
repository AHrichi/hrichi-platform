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
  currentTitle,
  dayHours,
  dueCards,
  formatWeekday,
  jobTasks,
  nextDue,
  parseDay,
  phaseOf,
  PLAN_START,
  plural,
  searching,
  skillMaterials,
  skillProof,
  startSkill,
  titleText,
  trackOf,
  weeklyBlocks,
  weekOf,
} from '@ah/products/studytrack/domain';
import { RouterLink } from '@angular/router';
import { AhButton } from '@ah/ui';
import { JobTaskList, tasksSummary } from '../jobs/job-tasks';
import { StudyFiles } from '../library/study-files';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { Check } from '../ui/check';
import { FinishLine } from '../ui/finish-line';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { SkillMaterialsBlock } from '../ui/materials';
import { SkillSelect } from '../ui/skill-select';
import { WeeklyBlocks } from '../ui/weekly-blocks';

export const TODAY_CARDS = [
  ['today:todays-plan', false],
  ['today:every-week', false],
  ['today:review', false],
  ['today:jobs', false],
  ['today:study-from', false],
  ['today:log-a-study-session', false],
  ['today:to-do-today', false],
  ['today:milestones', false],
] as const;

/**
 * Today: the plan's hours for today with one-tap logging, the week's work
 * beside them, what to study from, a session form, the day's to-dos, and
 * what finishes the skill.
 */
@Component({
  selector: 'st-today',
  imports: [
    AhButton,
    Check,
    FinishLine,
    JobTaskList,
    RouterLink,
    FoldAll,
    FoldCard,
    SkillMaterialsBlock,
    SkillSelect,
    WeeklyBlocks,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today.html',
  styles: `
    // Three columns on a wide screen; on a phone one, in the order the
    // day is used: the plan, what to study from, the log, what finishes the
    // skill, to-dos.
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1fr);
      gap: var(--space-4);
      align-items: start;

      @media (width <= 1180px) {
        grid-template-rows: auto 1fr;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);

        .col-a {
          grid-row: 1 / span 2;
        }

        .col-c {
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

    .whole {
      margin: var(--space-3) 0 0;
    }

    .beside {
      margin: var(--space-3) 0 0;
    }

    .finish + .finish {
      margin-block-start: var(--space-5);
      padding-block-start: var(--space-4);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
    }
  `,
})
export class TodayScreen {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  private readonly files = inject(StudyFiles);
  protected readonly f = F;
  protected readonly cards = TODAY_CARDS;

  protected readonly model = this.store.model;
  protected readonly current = computed(() => currentSkill(this.model()));

  protected readonly title = computed(
    () => `Today, ${formatWeekday(this.model().today)}`,
  );
  protected readonly sub = computed(() => {
    const t = this.model().today;
    if (t < PLAN_START) {
      return `The plan counts from ${formatWeekday(PLAN_START)}. What you log before then is a head start.`;
    }
    const week = weekOf(t);
    const { weeks } = this.model().targets;
    const cur = this.current();
    const when =
      week <= weeks
        ? `Week ${week} of ${weeks}`
        : `Week ${week}, after the planned end`;
    if (cur === null) return `${when} · every skill is done`;
    const state = this.store.state();
    const phase = phaseOf(state, cur);
    return `${when} · Phase ${phase.at}, ${phase.name} · now on ${F.skill(cur, state)}`;
  });

  protected readonly capacity = computed(() =>
    this.model().capacity(this.model().today),
  );
  /** Today's share of the weekly skills' hours. */
  protected readonly beside = computed(
    () =>
      dayHours(this.store.state(), this.model().today, this.model().today)
        .search,
  );
  protected readonly week = computed(() => weekOf(this.model().today));
  protected readonly items = computed(
    () => this.model().plan.alloc[this.model().today] ?? [],
  );
  protected readonly meter = computed(() => {
    // Nothing is planned once every skill is finished.
    const cap = this.current() === null ? 0 : this.capacity();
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
    const all = allMaterials(state, this.files.ids());
    const seen = new Set<string>();
    return this.skills().map((n) => skillMaterials(state, n, all, seen, 3));
  });

  /** Applications to act on today, while the search is on. */
  protected readonly jobs = computed(() => {
    const state = this.store.state();
    const count = searching(state)
      ? jobTasks(state, this.store.today()).now.length
      : 0;
    return count ? { summary: tasksSummary(count) } : null;
  });
  /** What finishes today's skills, and the title that comes next. */
  protected readonly finishing = computed(() => {
    const state = this.store.state();
    const proofs = this.skills().map((n) => skillProof(state, n));
    const ticked = proofs.reduce((sum, p) => sum + p.ticked, 0);
    const total = proofs.reduce((sum, p) => sum + p.total, 0);
    const { title, plus } = currentTitle(state);
    return {
      heading:
        proofs.length === 1
          ? `What finishes ${F.short(this.skills()[0], state)}`
          : proofs.length
            ? 'What finishes these skills'
            : 'Every skill is finished',
      skills: this.skills(),
      summary: total ? `${ticked} of ${total} ticked` : 'All done',
      title: titleText({ title, plus }),
    };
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
    const blocks = weeklyBlocks(this.store.state(), this.week(), this.week());
    const sum = (key: 'logged' | 'planned') =>
      F.h(blocks.reduce((total, b) => total + b[key], 0));
    const open = this.tasks().filter((t) => !t.x).length;
    return {
      plan:
        this.current() === null
          ? 'Every skill is done'
          : `${F.h(model.loggedToday)} of ${F.h(this.capacity())} h done today`,
      log: sessions
        ? `${plural(sessions, 'session')} logged today`
        : 'Nothing logged today',
      todo: this.tasks().length
        ? `${open} open of ${this.tasks().length}`
        : 'None yet',
      weekly: blocks.length
        ? `${sum('logged')} of ${sum('planned')} h this week`
        : 'Parked',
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
    () => this.formSkill() ?? this.items()[0]?.[0] ?? startSkill(this.model()),
  );
  /** A weekly skill goes on every week: no session finishes it. */
  protected readonly canFinish = computed(() => {
    const state = this.store.state();
    const n = this.skillValue();
    return !state.done[n] && trackOf(state, n) !== 'weekly';
  });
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
      finishes: this.formFinishes() && this.canFinish(),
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
