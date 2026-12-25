import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  dayAfter,
  isFor,
  nextSteps,
  openTasks,
  parkDay,
  taskEnd,
  type TaskStatus,
  type TaskStep,
  type TaskView,
  tasksOn,
  type TaskConflict,
  type WorkTask,
} from '@ah/products/gabes/domain';
import {
  AhBadge,
  AhButton,
  AhEmptyState,
  AhModal,
  AhSegmentedControl,
  type BadgeVariant,
  type SegmentedOption,
} from '@ah/ui';
import { BuildStore } from '../build-store';
import { PageLead } from '../help/page-lead';
import { BuildIcon } from '../shared/build-icon';
import { PlanChecks } from './plan-checks';
import { TaskConflicts } from './task-conflicts';
import { TaskForm } from './task-form';
import { TasksI18n } from './tasks-i18n';

type Who = 'mine' | 'all';

const TONE: Readonly<Record<TaskStatus, BadgeVariant>> = {
  planned: 'neutral',
  waiting: 'info',
  started: 'accent',
  stuck: 'danger',
  done: 'success',
  late: 'warning',
};

/** How many other days with a clash are named. */
const DAYS_SHOWN = 6;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Tasks (ADR-0054): a day's work, who does it, where, and with which
 * guide. Anyone starts a task, follows its guide and marks it done; the
 * owner plans them. What clashes says so on the task's card and counts for
 * its day (ADR-0057). The day and "for me" live in the address, so Back and
 * a shared link land on the same list.
 */
@Component({
  selector: 'ga-tasks-screen',
  imports: [
    AhBadge,
    AhButton,
    AhEmptyState,
    AhModal,
    AhSegmentedControl,
    BuildIcon,
    NgTemplateOutlet,
    PageLead,
    RouterLink,
    TaskConflicts,
    TaskForm,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tasks-screen.html',
  styleUrls: ['../build.scss', './tasks-screen.scss'],
})
export class TasksScreen {
  protected readonly i18n = inject(TasksI18n);
  protected readonly store = inject(BuildStore);
  protected readonly plan = inject(PlanChecks);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  protected readonly today = parkDay(new Date());

  protected readonly day = computed(() => {
    const d = this.query().get('day') ?? '';
    return DAY.test(d) ? d : this.today;
  });
  /** The owner plans for everyone, so sees everyone's first; the crew theirs. */
  private readonly usual = computed<Who>(() =>
    this.store.canManage() ? 'all' : 'mine',
  );
  protected readonly who = computed<Who>(() => {
    const w = this.query().get('who');
    return w === 'all' || w === 'mine' ? w : this.usual();
  });
  protected readonly whoOptions = computed<readonly SegmentedOption<Who>[]>(
    () => [
      { value: 'mine', label: this.i18n.t().mine },
      { value: 'all', label: this.i18n.t().everyone },
    ],
  );

  private readonly shown = computed(() => {
    const me = this.i18n.me();
    const all = [...this.store.taskViews().values()];
    return this.who() === 'mine' ? all.filter((v) => isFor(v.task, me)) : all;
  });
  protected readonly list = computed(() => tasksOn(this.shown(), this.day()));
  /** Late or stuck from before the day shown, when it is today. */
  protected readonly earlier = computed(() =>
    this.day() === this.today
      ? openTasks(this.shown(), this.today).filter(
          (v) => v.task.day < this.today,
        )
      : [],
  );

  /** Clashes left in what is shown, by day. */
  private readonly clashes = computed(() =>
    this.plan.days(this.shown().map((v) => v.task)),
  );
  protected readonly clashesToday = computed(
    () => this.clashes().find((c) => c.day === this.day())?.count ?? 0,
  );
  protected readonly clashesElsewhere = computed(() =>
    this.clashes()
      .filter((c) => c.day !== this.day())
      .slice(0, DAYS_SHOWN),
  );
  /** The clash just called fine, to undo. */
  protected readonly agreed = signal<TaskConflict | null>(null);

  /** The form: a task to change, a new one, or closed. */
  protected readonly editing = signal<WorkTask | 'new' | null>(null);
  protected readonly stuckOn = signal<TaskView | null>(null);
  protected readonly stuckNote = signal('');

  constructor() {
    void this.i18n.loadStaff();
  }

  protected async agree(task: WorkTask, c: TaskConflict): Promise<void> {
    await this.plan.agree(task.id, c.key);
    this.agreed.set(c);
  }

  protected async undoAgree(c: TaskConflict): Promise<void> {
    this.agreed.set(null);
    await this.plan.disagree(c.key);
  }

  protected setDay(day: string): void {
    if (!DAY.test(day)) return;
    this.agreed.set(null);
    this.go({ day: day === this.today ? null : day });
  }

  protected move(days: number): void {
    this.setDay(dayAfter(this.day(), days));
  }

  protected setWho(who: Who): void {
    this.go({ who: who === this.usual() ? null : who });
  }

  private go(params: Record<string, string | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected toneOf(status: TaskStatus): BadgeVariant {
    return TONE[status];
  }

  protected statusText(status: TaskStatus): string {
    return this.i18n.t().status[status];
  }

  /** With a guide, starting is "Start with the guide", not a second button. */
  protected steps(v: TaskView): readonly TaskStep[] {
    const all = nextSteps(v.status);
    return v.task.guideId ? all.filter((s) => s !== 'started') : all;
  }

  protected end(t: WorkTask): string | null {
    return taskEnd(t);
  }

  protected waiting(v: TaskView): string {
    return this.i18n.build.app.list(v.waitingFor.map((t) => t.title));
  }

  protected async take(v: TaskView, step: TaskStep): Promise<void> {
    if (step === 'stuck') {
      this.stuckNote.set('');
      this.stuckOn.set(v);
      return;
    }
    await this.record(v.task.id, step, '');
  }

  /** Starts it (unless already started) and opens its guide. */
  protected async follow(v: TaskView): Promise<void> {
    const id = v.task.guideId;
    if (!id) return;
    if (v.status !== 'started' && v.status !== 'done') {
      await this.record(v.task.id, 'started', '');
    }
    void this.router.navigate(['/guides/do', id], {
      queryParams: { task: v.task.id },
    });
  }

  protected async sendStuck(event: Event): Promise<void> {
    event.preventDefault();
    const v = this.stuckOn();
    if (!v) return;
    await this.record(v.task.id, 'stuck', this.stuckNote().trim());
    this.stuckOn.set(null);
  }

  private record(taskId: string, step: TaskStep, note: string): Promise<void> {
    return this.store.record('task.progress', {
      id: crypto.randomUUID(),
      taskId,
      step,
      note,
    });
  }

  /** Shows the task just saved: its day, and everyone's if it isn't mine. */
  protected saved(task: WorkTask): void {
    this.editing.set(null);
    const hidden = this.who() === 'mine' && !isFor(task, this.i18n.me());
    this.go({
      ...(task.day !== this.day()
        ? { day: task.day === this.today ? null : task.day }
        : {}),
      ...(hidden ? { who: this.usual() === 'all' ? null : 'all' } : {}),
    });
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
