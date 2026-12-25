import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  formatWeekday,
  jobTasks,
  type JobTask,
  plural,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { type JobAction, jobName, LATER, taskWords } from './job-copy';

/** Notes what a task's button says, for its application. */
export function noteTask(
  actions: StudyActions,
  id: string,
  kind: JobAction,
): void {
  if (kind === 'wrote') actions.wroteTo(id);
  else
    actions.setApplicationStatus(id, kind === 'sent' ? 'applied' : 'noreply');
}

/**
 * What the applications ask for now, the most pressing first, each with the
 * button that notes it as done; then what comes next. On Jobs, and on Today.
 */
@Component({
  selector: 'st-job-tasks',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (now().length) {
      <ul class="tasks">
        @for (t of now(); track t.id) {
          <li class="st-item">
            <span class="st-dot" [class]="'st-' + t.words.tone"></span>
            <div class="st-grow">
              <a class="name" [routerLink]="['/jobs', t.id]">{{ t.name }}</a>
              <div class="st-small">{{ t.words.text }}</div>
            </div>
            @if (t.words.action; as action) {
              <button
                ahButton="secondary"
                size="sm"
                type="button"
                (click)="note(t.id, action.kind)"
              >
                {{ action.label
                }}<span class="ah-visually-hidden">: {{ t.name }}</span>
              </button>
            }
          </li>
        }
      </ul>
    }
    @if (hidden(); as more) {
      <p class="st-small more">
        <a class="st-link" routerLink="/jobs">{{ more }} more in Jobs</a>
      </p>
    }
    @if (later().length) {
      <p class="st-small st-muted next">Coming up</p>
      <ul class="later st-small">
        @for (t of later(); track t.id) {
          <li>
            <span class="st-num st-muted">{{ t.day }}</span>
            <span>
              {{ t.step }}:
              <a class="st-link" [routerLink]="['/jobs', t.id]">{{ t.name }}</a>
            </span>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .name {
      color: inherit;
      font-weight: var(--font-weight-bold);
      text-underline-offset: 0.15em;
      overflow-wrap: anywhere;
    }

    .more,
    .next {
      margin: var(--space-3) 0 0;
    }

    .later li {
      display: grid;
      grid-template-columns: 5.5rem minmax(0, 1fr);
      gap: var(--space-2);
      padding-block: var(--space-1);
      overflow-wrap: anywhere;
    }

    // A phone: the button goes under the words, not beside them.
    @media (width <= 520px) {
      .tasks .st-item {
        flex-wrap: wrap;

        > button {
          margin-inline-start: calc(0.75rem + var(--space-3));
        }

        > .st-grow {
          flex-basis: calc(100% - 0.75rem - var(--space-3));
        }
      }
    }
  `,
})
export class JobTaskList {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  /** The most to show now; the rest is a link to Jobs. */
  readonly most = input(Infinity);
  /** How many of the next ones to name. */
  readonly ahead = input(0);

  private readonly tasks = computed(() =>
    jobTasks(this.store.state(), this.store.today()),
  );
  protected readonly now = computed(() =>
    this.tasks()
      .now.slice(0, this.most())
      .map((task: JobTask) => ({
        id: task.app.id,
        name: jobName(task.app),
        words: taskWords(task, this.store.today()),
      })),
  );
  protected readonly hidden = computed(
    () => this.tasks().now.length - this.now().length,
  );
  protected readonly later = computed(() =>
    this.tasks()
      .later.slice(0, this.ahead())
      .map((task) => ({
        id: task.app.id,
        name: jobName(task.app),
        day: formatWeekday(task.due),
        step: LATER[task.step],
      })),
  );

  protected note(id: string, kind: JobAction): void {
    noteTask(this.actions, id, kind);
  }
}

/** `3 to do`, `Nothing to do`: how much the applications ask for now. */
export function tasksSummary(count: number): string {
  return count ? `${plural(count, 'application')} to act on` : 'Nothing to do';
}
