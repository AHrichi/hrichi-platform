import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  isFor,
  openTasks,
  parkDay,
  taskEnd,
  type TaskStatus,
  type TaskView,
} from '@ah/products/gabes/domain';
import { AhBadge, type BadgeVariant } from '@ah/ui';
import { BuildStore } from '../build-store';
import { BuildIcon } from '../shared/build-icon';
import { TasksI18n } from './tasks-i18n';

const TONE: Readonly<Record<TaskStatus, BadgeVariant>> = {
  planned: 'neutral',
  waiting: 'info',
  started: 'accent',
  stuck: 'danger',
  done: 'success',
  late: 'warning',
};

/** How many of this person's open tasks Today lists before "All tasks". */
const SHOWN = 3;

/**
 * Today's "Your tasks" (ADR-0054): what is open for this person now, late
 * and stuck first, each a tap from its card on the Tasks page.
 */
@Component({
  selector: 'ga-tasks-today',
  imports: [AhBadge, BuildIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tasks-today.html',
  styleUrls: ['./tasks-today.scss'],
})
export class TasksToday {
  protected readonly i18n = inject(TasksI18n);
  private readonly store = inject(BuildStore);
  protected readonly tone = TONE;

  private readonly mine = computed(() => {
    const me = this.i18n.me();
    return openTasks(
      this.store.taskViews().values(),
      parkDay(new Date()),
    ).filter((v) => isFor(v.task, me));
  });
  protected readonly count = computed(() => this.mine().length);
  protected readonly shown = computed(() => this.mine().slice(0, SHOWN));

  constructor() {
    void this.i18n.loadStaff();
  }

  protected when(v: TaskView): string {
    return this.i18n.when(v.task, taskEnd(v.task));
  }
}
