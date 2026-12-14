import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  type CourseElement,
  localDay,
  UPKEEP_KINDS,
  type UpkeepKind,
  type UpkeepTask,
  type UpkeepView,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';

interface TaskDraft {
  readonly id: string | null;
  readonly kind: UpkeepKind;
  readonly label: string;
  readonly firstAfterDays: number | null;
  readonly everyDays: number | null;
  readonly source: string;
}

/**
 * An element's upkeep after its first load (ADR-0037): re-torque the clips,
 * re-tension the cables, check the bolts, each at the days the maker's
 * instructions give. The owner types the intervals; the crew records each
 * check. An overdue check closes the element until it is done.
 */
@Component({
  selector: 'ga-upkeep-panel',
  imports: [AhButton, AhNumberField, BuildPhotos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let u = t.upkeep;
    @let el = element();
    <div class="upkeep">
      <h3>{{ u.title }}</h3>
      @if (el.firstLoadOn) {
        <p class="muted small">{{ u.loadedOn(i18n.day(el.firstLoadOn)) }}</p>
      } @else if (store.canManage()) {
        <div class="row">
          <label class="field">
            <span>{{ u.firstLoad }}</span>
            <input
              type="date"
              [value]="loadDay()"
              (input)="loadDay.set($any($event.target).value)"
            />
          </label>
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            [disabled]="!loadDay()"
            (click)="saveLoad()"
          >
            {{ t.common.save }}
          </button>
        </div>
        <p class="muted small">{{ u.firstLoadHint }}</p>
      } @else {
        <p class="muted small">{{ u.notLoaded }}</p>
      }

      @if (views().length === 0) {
        <p class="muted small">{{ u.none }}</p>
      }
      <ul class="tasks">
        @for (v of views(); track v.task.id) {
          <li [attr.data-status]="v.status">
            <div class="task-head">
              <strong>{{ v.task.label || u.kinds[v.task.kind] }}</strong>
              <span class="status">{{ statusText(v) }}</span>
            </div>
            <p class="muted small">
              {{ intervalText(v.task) }}
              @if (v.task.source) {
                · {{ u.from(v.task.source) }}
              }
            </p>
            @if (doing() === v.task.id) {
              <div class="done-form">
                <label class="field">
                  <span>{{ u.doneOn }}</span>
                  <input
                    type="date"
                    [value]="doneDay()"
                    (input)="doneDay.set($any($event.target).value)"
                  />
                </label>
                <span
                  class="pair"
                  role="radiogroup"
                  [attr.aria-label]="u.result"
                >
                  <button
                    type="button"
                    role="radio"
                    class="ok"
                    [attr.aria-checked]="doneOk() === true"
                    (click)="doneOk.set(true)"
                  >
                    {{ u.ok }}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    class="fault"
                    [attr.aria-checked]="doneOk() === false"
                    (click)="doneOk.set(false)"
                  >
                    {{ u.fault }}
                  </button>
                </span>
                <label class="field">
                  <span>{{ u.note }}</span>
                  <textarea
                    rows="2"
                    [value]="doneNote()"
                    (input)="doneNote.set($any($event.target).value)"
                  ></textarea>
                </label>
                <ga-build-photos
                  [ids]="donePhotos()"
                  (added)="donePhotos.set([...donePhotos(), $event])"
                />
                @if (doneOk() === false) {
                  <p class="problem" role="alert">{{ u.faultStays }}</p>
                }
                <div class="actions">
                  <button
                    ahButton
                    size="sm"
                    type="button"
                    [disabled]="doneOk() === null || !doneDay()"
                    (click)="saveDone(v.task)"
                  >
                    {{ t.common.save }}
                  </button>
                  <button
                    ahButton="ghost"
                    size="sm"
                    type="button"
                    (click)="doing.set(null)"
                  >
                    {{ t.common.cancel }}
                  </button>
                </div>
              </div>
            } @else {
              <div class="actions">
                @if (el.firstLoadOn && v.status !== 'finished') {
                  <button
                    ahButton="secondary"
                    size="sm"
                    type="button"
                    (click)="startDone(v.task.id)"
                  >
                    {{ u.record }}
                  </button>
                }
                @if (store.canManage()) {
                  <button
                    ahButton="ghost"
                    size="sm"
                    type="button"
                    (click)="edit(v.task)"
                  >
                    {{ t.common.edit }}
                  </button>
                }
              </div>
            }
            @if (v.history.length > 0) {
              <details>
                <summary>{{ u.history(v.history.length) }}</summary>
                <ul class="hist">
                  @for (h of v.history; track h.id) {
                    <li [attr.data-ok]="h.ok">
                      {{ i18n.day(h.on) }} · {{ h.ok ? u.ok : u.fault }}
                      @if (h.note) {
                        <span class="muted"> · {{ h.note }}</span>
                      }
                    </li>
                  }
                </ul>
              </details>
            }
          </li>
        }
      </ul>

      @if (store.canManage()) {
        @if (draft(); as d) {
          <div class="task-form">
            <label class="field">
              <span>{{ u.kind }}</span>
              <select
                [value]="d.kind"
                (change)="patch({ kind: $any($event.target).value })"
              >
                @for (k of kinds; track k) {
                  <option [value]="k">{{ u.kinds[k] }}</option>
                }
              </select>
            </label>
            <label class="field">
              <span>{{ u.label }}</span>
              <input
                type="text"
                [value]="d.label"
                [placeholder]="u.labelHint"
                (input)="patch({ label: $any($event.target).value })"
              />
            </label>
            <ah-number-field
              [label]="u.firstAfter"
              [unit]="u.days"
              [hint]="u.firstAfterHint"
              [errorText]="t.calc.notANumber"
              [value]="d.firstAfterDays"
              (valueChange)="patch({ firstAfterDays: $event })"
            />
            <ah-number-field
              [label]="u.every"
              [unit]="u.days"
              [hint]="u.everyHint"
              [errorText]="t.calc.notANumber"
              [value]="d.everyDays"
              (valueChange)="patch({ everyDays: $event })"
            />
            <label class="field">
              <span>{{ u.source }}</span>
              <input
                type="text"
                [value]="d.source"
                [placeholder]="u.sourceHint"
                (input)="patch({ source: $any($event.target).value })"
              />
            </label>
            @if (d.firstAfterDays === null && d.everyDays === null) {
              <p class="muted small">{{ u.noIntervalYet }}</p>
            }
            <div class="actions">
              <button ahButton size="sm" type="button" (click)="saveTask()">
                {{ t.common.save }}
              </button>
              <button
                ahButton="ghost"
                size="sm"
                type="button"
                (click)="draft.set(null)"
              >
                {{ t.common.cancel }}
              </button>
              @if (d.id) {
                <button
                  ahButton="ghost"
                  size="sm"
                  type="button"
                  (click)="removeTask()"
                >
                  {{ u.remove }}
                </button>
              }
            </div>
          </div>
        } @else {
          <div class="actions">
            <button
              ahButton="ghost"
              size="sm"
              type="button"
              (click)="newTask()"
            >
              {{ u.add }}
            </button>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .upkeep {
      display: grid;
      gap: var(--space-2);
      margin-block: var(--space-2);
      padding-block-start: var(--space-2);
      border-block-start: 1px solid var(--color-border-default);
    }
    h3 {
      margin: 0;
      font-size: var(--font-size-300);
    }
    p {
      margin: 0;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: end;
    }
    .tasks {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .tasks > li {
      display: grid;
      gap: var(--space-1);
      padding: var(--space-2);
      border: 1px solid var(--color-border-default);
      border-inline-start-width: 4px;
      border-radius: var(--radius-md);
    }
    .tasks > li[data-status='overdue'] {
      border-inline-start-color: var(--color-danger-default);
    }
    .tasks > li[data-status='soon'],
    .tasks > li[data-status='no-interval'] {
      border-inline-start-color: var(--color-warning-default);
    }
    .tasks > li[data-status='ok'],
    .tasks > li[data-status='finished'] {
      border-inline-start-color: var(--color-success-default);
    }
    .task-head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: space-between;
    }
    li[data-status='overdue'] .status {
      color: var(--color-danger-default);
      font-weight: var(--font-weight-semibold);
    }
    .done-form,
    .task-form {
      display: grid;
      gap: var(--space-2);
    }
    .field {
      display: grid;
      gap: var(--space-1);
    }
    input,
    select,
    textarea {
      font: inherit;
      min-block-size: 2.75rem;
    }
    .pair {
      display: inline-flex;
      gap: var(--space-1);
    }
    .pair button {
      min-inline-size: 4.5rem;
      min-block-size: 2.75rem;
      border: 1px solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--color-text-default);
      font: inherit;
      cursor: pointer;
    }
    .pair .ok[aria-checked='true'] {
      border-color: var(--color-success-default);
      background: var(--color-success-subtle);
    }
    .pair .fault[aria-checked='true'] {
      border-color: var(--color-danger-default);
      background: var(--color-danger-subtle);
    }
    .problem {
      color: var(--color-danger-default);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .hist {
      margin: var(--space-1) 0 0;
      padding-inline-start: var(--space-4);
    }
    .hist li[data-ok='false'] {
      color: var(--color-danger-default);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .small {
      font-size: var(--font-size-100);
    }
  `,
})
export class UpkeepPanel {
  readonly element = input.required<CourseElement>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly kinds = UPKEEP_KINDS;

  protected readonly views = computed(
    () => this.store.upkeepViews().get(this.element().id) ?? [],
  );

  protected readonly loadDay = signal(localDay(new Date()));
  protected readonly draft = signal<TaskDraft | null>(null);
  protected readonly doing = signal<string | null>(null);
  protected readonly doneDay = signal(localDay(new Date()));
  protected readonly doneOk = signal<boolean | null>(null);
  protected readonly doneNote = signal('');
  protected readonly donePhotos = signal<readonly string[]>([]);

  protected statusText(v: UpkeepView): string {
    const u = this.i18n.t().upkeep;
    const day = (d: string | null) => (d ? this.i18n.day(d) : '');
    switch (v.status) {
      case 'not-loaded':
        return u.status['not-loaded'];
      case 'no-interval':
        return u.status['no-interval'];
      case 'finished':
        return u.status.finished;
      case 'overdue':
        return u.overdueSince(day(v.due));
      case 'soon':
        return u.dueOn(day(v.due));
      case 'ok':
        return u.nextOn(day(v.due));
    }
  }

  protected intervalText(task: UpkeepTask): string {
    const u = this.i18n.t().upkeep;
    const n = (v: number) => this.i18n.n(v, 0);
    const parts: string[] = [];
    if (task.firstAfterDays !== null)
      parts.push(u.firstAfterText(n(task.firstAfterDays)));
    if (task.everyDays !== null) parts.push(u.everyText(n(task.everyDays)));
    return parts.length ? parts.join(', ') : u.status['no-interval'];
  }

  protected async saveLoad(): Promise<void> {
    const day = this.loadDay();
    if (!day) return;
    await this.store.record('element.saved', {
      ...this.element(),
      firstLoadOn: day,
    });
  }

  protected newTask(): void {
    this.draft.set({
      id: null,
      kind: 'clips-torque',
      label: '',
      firstAfterDays: null,
      everyDays: null,
      source: '',
    });
  }

  protected edit(task: UpkeepTask): void {
    this.draft.set({ ...task });
  }

  protected patch(p: Partial<TaskDraft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...p });
  }

  protected async saveTask(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    await this.store.record('upkeep.saved', {
      id: d.id ?? crypto.randomUUID(),
      elementId: this.element().id,
      kind: d.kind,
      label: d.label.trim(),
      firstAfterDays: d.firstAfterDays,
      everyDays: d.everyDays,
      source: d.source.trim(),
    });
    this.draft.set(null);
  }

  protected async removeTask(): Promise<void> {
    const d = this.draft();
    if (!d?.id) return;
    await this.store.record('upkeep.saved', {
      id: d.id,
      elementId: this.element().id,
      kind: d.kind,
      label: d.label,
      firstAfterDays: d.firstAfterDays,
      everyDays: d.everyDays,
      source: d.source,
      deletedAt: new Date().toISOString(),
    });
    this.draft.set(null);
  }

  protected startDone(taskId: string): void {
    this.doneDay.set(localDay(new Date()));
    this.doneOk.set(null);
    this.doneNote.set('');
    this.donePhotos.set([]);
    this.doing.set(taskId);
  }

  protected async saveDone(task: UpkeepTask): Promise<void> {
    const ok = this.doneOk();
    if (ok === null || !this.doneDay()) return;
    await this.store.record('upkeep.done', {
      id: crypto.randomUUID(),
      taskId: task.id,
      elementId: this.element().id,
      on: this.doneDay(),
      ok,
      note: this.doneNote().trim(),
      photoIds: this.donePhotos(),
    });
    this.doing.set(null);
  }
}
