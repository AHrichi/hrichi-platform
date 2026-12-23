import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AhButton } from '@ah/ui';
import { BuildStore } from '../build-store';
import { TasksI18n } from './tasks-i18n';

/**
 * The task a guide was opened for (ADR-0054), in the step runner: its name
 * at the top, and at the end a button that marks it done, so following the
 * guide and closing the task are one walk.
 */
@Component({
  selector: 'ga-task-in-runner',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().runner;
    @if (view(); as v) {
      @if (!atEnd()) {
        <p class="for-task" dir="auto">{{ t.forTask(v.task.title) }}</p>
      } @else if (v.status === 'done') {
        <p class="marked" role="status">{{ t.marked }}</p>
        <a ahButton="secondary" routerLink="/today/tasks">{{ t.back }}</a>
      } @else {
        <button ahButton type="button" (click)="markDone()">
          {{ t.markDone }}
        </button>
      }
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    p {
      margin: 0;
    }
    .for-task {
      padding: var(--space-2) var(--space-3);
      border-inline-start: var(--space-1) solid var(--color-accent-default);
      background: var(--color-accent-subtle);
      font-weight: var(--font-weight-medium);
    }
    .marked {
      color: var(--color-success-default);
      font-weight: var(--font-weight-medium);
    }
  `,
})
export class TaskInRunner {
  protected readonly i18n = inject(TasksI18n);
  private readonly store = inject(BuildStore);

  readonly taskId = input.required<string>();
  /** On the done screen: the button, not the name. */
  readonly atEnd = input(false);

  protected readonly view = computed(
    () => this.store.taskViews().get(this.taskId()) ?? null,
  );

  protected async markDone(): Promise<void> {
    await this.store.record('task.progress', {
      id: crypto.randomUUID(),
      taskId: this.taskId(),
      step: 'done',
      note: '',
    });
  }
}
