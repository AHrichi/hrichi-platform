import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import {
  blankTask,
  BUILD_TASKS,
  type BuildTask,
  busyPeople,
  conflictsOf,
  freeStart,
  GUIDE_WORK,
  MATERIAL_CATEGORIES,
  type PlanLine,
  TITLE_MAX,
  type TaskConflict,
  type TaskProblem,
  taskProblems,
  weatherGap,
  type WorkTask,
  workOf,
} from '@ah/products/gabes/domain';
import { PROCEDURES } from '@ah/products/gabes/domain/howto';
import {
  AhButton,
  AhCheckItem,
  AhFilterChips,
  AhNumberField,
  type FilterChip,
} from '@ah/ui';
import { BuildStore } from '../build-store';
import { focusFirstProblem } from '../calendar/focus-problem';
import { GuidesI18n } from '../guides-hub/guides-i18n';
import { BuildIcon } from '../shared/build-icon';
import { PlanChecks } from './plan-checks';
import { TaskConflicts } from './task-conflicts';
import { TASK_LENGTHS, TasksI18n } from './tasks-i18n';

/**
 * A task, new or changed (ADR-0054): what, when, how long, where, who, the
 * guide to follow, what it needs and what must be done first. What clashes
 * with the rest of the plan shows as it is typed (ADR-0057), with who is
 * busy and the nearest free hour; saving is never refused for it. Only the
 * owner sees the form; the server refuses a plan from anyone else too.
 */
@Component({
  selector: 'ga-task-form',
  imports: [
    AhButton,
    AhCheckItem,
    AhFilterChips,
    AhNumberField,
    BuildIcon,
    TaskConflicts,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './task-form.html',
  styleUrls: [
    '../build.scss',
    '../calendar/calendar-forms.scss',
    './task-form.scss',
  ],
})
export class TaskForm {
  protected readonly i18n = inject(TasksI18n);
  protected readonly guidesI18n = inject(GuidesI18n);
  private readonly store = inject(BuildStore);
  private readonly plan = inject(PlanChecks);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** The task to change; null plans a new one on `day`. */
  readonly task = input<WorkTask | null>(null);
  readonly day = input.required<string>();
  readonly saved = output<WorkTask>();
  readonly closed = output<void>();

  protected readonly titleMax = TITLE_MAX;
  protected readonly lengths = TASK_LENGTHS;
  private readonly tried = signal(false);
  protected readonly sure = signal(false);
  protected readonly draft = linkedSignal<WorkTask>(
    () => this.task() ?? blankTask(crypto.randomUUID(), this.day()),
  );

  protected readonly problems = computed<readonly TaskProblem[]>(() =>
    this.tried() ? taskProblems(this.draft(), this.store.state().tasks) : [],
  );

  protected readonly elements = computed(() =>
    [...this.store.elements()].sort((a, b) => a.code.localeCompare(b.code)),
  );
  protected readonly palms = computed(() =>
    [...this.store.state().palms.values()].sort((a, b) =>
      a.code.localeCompare(b.code),
    ),
  );

  /** The guides, by kind, each under its title in the reader's language. */
  protected readonly guides = computed(() => {
    const lang = this.i18n.lang();
    const by = (kind: string) =>
      PROCEDURES.filter((p) => p.kind === kind)
        .map((p) => ({ id: p.id, title: p.title[lang] || p.title.en }))
        .sort((a, b) => a.title.localeCompare(b.title, lang));
    return [
      { kind: 'safety' as const, list: by('safety') },
      { kind: 'knot' as const, list: by('knot') },
      { kind: 'gear' as const, list: by('gear') },
    ].filter((g) => g.list.length > 0);
  });

  /** Open tasks it could wait for: on its day or before, not itself. */
  protected readonly others = computed(() => {
    const d = this.draft();
    const views = this.store.taskViews();
    return [...views.values()]
      .filter(
        (v) =>
          v.task.id !== d.id &&
          v.task.day <= d.day &&
          (v.status !== 'done' || d.after.includes(v.task.id)),
      )
      .sort(
        (a, b) =>
          b.task.day.localeCompare(a.task.day) ||
          a.task.title.localeCompare(b.task.title),
      )
      .slice(0, 12);
  });

  // ------------------------------------------------- the plan's conflicts --

  /** Clashes agreed on another task, to check again once this is saved. */
  private readonly reopened = signal<ReadonlySet<string>>(new Set());
  protected readonly conflicts = computed<readonly TaskConflict[]>(() =>
    conflictsOf(this.draft(), this.plan.checks()).map((c) =>
      c.agreed && this.reopened().has(c.key) ? { ...c, agreed: false } : c,
    ),
  );
  protected readonly toLookAt = computed(
    () => this.conflicts().filter((c) => !c.agreed).length,
  );
  /** The nearest start with no clash, when it has one now. */
  protected readonly free = computed(() =>
    this.conflicts().some((c) => c.level === 'clash' && !c.agreed)
      ? freeStart(this.draft(), this.plan.checks())
      : null,
  );
  private readonly busy = computed(() =>
    busyPeople(this.draft(), this.plan.checks()),
  );
  protected readonly gap = computed(() => {
    const gap = weatherGap(this.draft(), this.plan.checks());
    const t = this.i18n.t().checks;
    if (!gap) return null;
    return gap.why === 'no-forecast'
      ? t.noForecast
      : t.noLimits(this.i18n.works(gap.work));
  });

  /** The kinds of work the guide already stands for. */
  protected readonly guideWork = computed<readonly BuildTask[]>(() => {
    const id = this.draft().guideId;
    return (id && GUIDE_WORK[id]?.work) || [];
  });
  protected readonly workChips = computed<readonly FilterChip<BuildTask>[]>(
    () => {
      const names = this.i18n.build.t().weather.tasks;
      return BUILD_TASKS.filter((w) => !this.guideWork().includes(w)).map(
        (value) => ({ value, label: names[value] }),
      );
    },
  );

  protected readonly categories = computed(() => {
    const names = this.i18n.build.t().library.categories;
    const lang = this.i18n.lang();
    const items = [...this.store.state().items.values()].filter(
      (i) => !i.archived,
    );
    // Tools first: what two tasks fight over the most.
    return [...MATERIAL_CATEGORIES]
      .sort((a, b) => Number(b === 'tool') - Number(a === 'tool'))
      .map((c) => ({
        name: names[c],
        items: items
          .filter((i) => i.category === c)
          .map((i) => ({ id: i.id, name: this.i18n.build.local(i.name) }))
          .sort((a, b) => a.name.localeCompare(b.name, lang)),
      }))
      .filter((c) => c.items.length > 0);
  });

  protected busyHint(staffId: string): string | undefined {
    const other = this.busy().get(staffId);
    return other ? this.i18n.busy(other, this.draft()) : undefined;
  }

  protected unitOf(itemId: string): string {
    const item = this.store.state().items.get(itemId);
    return item ? this.i18n.build.t().library.units[item.unit] : '';
  }

  /** How many the park has, or that nobody ever counted them. */
  protected stockOf(itemId: string): string {
    const f = this.i18n.t().form;
    if (!itemId) return '';
    const owned = this.plan.checks().owned.get(itemId);
    return owned === undefined
      ? f.uncounted
      : f.has(this.i18n.build.n(owned, 2));
  }

  protected setNeed(index: number, change: Partial<PlanLine>): void {
    this.patch({
      needs: (this.draft().needs ?? []).map((n, i) =>
        i === index ? { ...n, ...change } : n,
      ),
    });
  }

  protected addNeed(): void {
    this.patch({
      needs: [...(this.draft().needs ?? []), { itemId: '', quantity: 1 }],
    });
    const index = (this.draft().needs?.length ?? 1) - 1;
    setTimeout(() =>
      this.host.nativeElement
        .querySelector<HTMLElement>(`#task-need-${index}`)
        ?.focus(),
    );
  }

  protected removeNeed(index: number): void {
    this.patch({
      needs: (this.draft().needs ?? []).filter((_, i) => i !== index),
    });
    this.host.nativeElement
      .querySelector<HTMLElement>('#task-add-need')
      ?.focus();
  }

  protected setWork(work: readonly BuildTask[]): void {
    this.patch({ work });
    if (workOf(this.draft()).length > 0) this.plan.lookAtWeather();
  }

  protected agree(c: TaskConflict): void {
    this.reopened.update((keys) => {
      const next = new Set(keys);
      next.delete(c.key);
      return next;
    });
    this.patch({ agreed: [...(this.draft().agreed ?? []), c.key] });
  }

  protected checkAgain(c: TaskConflict): void {
    this.reopened.update((keys) => new Set([...keys, c.key]));
    this.patch({
      agreed: (this.draft().agreed ?? []).filter((k) => k !== c.key),
    });
  }

  protected patch(change: Partial<WorkTask>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected has(p: TaskProblem): boolean {
    return this.problems().includes(p);
  }

  protected toggle(list: 'people' | 'after', id: string, on: boolean): void {
    const now = this.draft()[list];
    this.patch({
      [list]: on ? [...new Set([...now, id])] : now.filter((x) => x !== id),
    });
  }

  protected setMinutes(v: string): void {
    this.patch({ minutes: v === '' ? null : Number(v) });
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    if (this.problems().length) {
      focusFirstProblem(this.host.nativeElement);
      return;
    }
    const d = this.draft();
    const now = new Set(this.conflicts().map((c) => c.key));
    const task: WorkTask = {
      ...d,
      title: d.title.trim(),
      note: d.note.trim(),
      where: d.where.trim(),
      start: d.start || null,
      // A clash that is gone is not agreed for the next time.
      agreed: (d.agreed ?? []).filter((k) => now.has(k)),
    };
    await this.store.record('task.saved', task);
    for (const key of this.reopened()) await this.plan.disagree(key);
    this.saved.emit(task);
  }

  protected async remove(): Promise<void> {
    const old = this.task();
    if (!old) return;
    await this.store.record('task.saved', {
      ...old,
      deletedAt: new Date().toISOString(),
    });
    this.closed.emit();
  }
}
