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
  TITLE_MAX,
  type TaskProblem,
  taskProblems,
  type WorkTask,
} from '@ah/products/gabes/domain';
import { PROCEDURES } from '@ah/products/gabes/domain/howto';
import { AhButton, AhCheckItem } from '@ah/ui';
import { BuildStore } from '../build-store';
import { focusFirstProblem } from '../calendar/focus-problem';
import { GuidesI18n } from '../guides-hub/guides-i18n';
import { TASK_LENGTHS, TasksI18n } from './tasks-i18n';

/**
 * A task, new or changed (ADR-0054): what, when, how long, where, who, the
 * guide to follow and what must be done first. Only the owner sees it; the
 * server refuses a plan from anyone else too.
 */
@Component({
  selector: 'ga-task-form',
  imports: [AhButton, AhCheckItem],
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
    const task: WorkTask = {
      ...d,
      title: d.title.trim(),
      note: d.note.trim(),
      where: d.where.trim(),
      start: d.start || null,
    };
    await this.store.record('task.saved', task);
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
