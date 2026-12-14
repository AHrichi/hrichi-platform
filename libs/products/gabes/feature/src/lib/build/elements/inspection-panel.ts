import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  type CheckKey,
  type CourseElement,
  type ElementInspectionKind,
  elementChecklist,
  inspectionPassed,
  elementInspectionStatus,
  inspectionsOf,
} from '@ah/products/gabes/domain';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';

/**
 * An element's inspections (ADR-0037): a checklist for its kind, each
 * point OK or a fault. A fault closes it on the plan and here until an
 * inspection passes again.
 */
@Component({
  selector: 'ga-inspection-panel',
  imports: [AhButton, AhSegmentedControl, BuildPhotos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let x = t.inspect;
    @let s = status();
    <div class="insp">
      <p
        class="state"
        [attr.data-tone]="s.closed ? 'bad' : s.dueToday ? 'warn' : 'ok'"
      >
        @if (s.closed) {
          <strong>{{ x.closed }}</strong>
        } @else if (s.dueToday) {
          <strong>{{ x.dueToday }}</strong>
        } @else if (s.last; as l) {
          {{ x.lastOk(x.kinds[l.kind], i18n.day(l.at.slice(0, 10))) }}
        } @else {
          {{ x.never }}
        }
      </p>
      @if (open()) {
        <ah-segmented-control
          [options]="kindOptions()"
          [value]="kind()"
          (valueChange)="kind.set($event)"
          [label]="x.kind"
        />
        <ul class="checklist">
          @for (k of checks(); track k) {
            <li>
              <span>{{ x.points[k] }}</span>
              <span
                class="pair"
                role="radiogroup"
                [attr.aria-label]="x.points[k]"
              >
                <button
                  type="button"
                  role="radio"
                  class="ok"
                  [attr.aria-checked]="answers()[k] === true"
                  (click)="answer(k, true)"
                >
                  {{ x.ok }}
                </button>
                <button
                  type="button"
                  role="radio"
                  class="fault"
                  [attr.aria-checked]="answers()[k] === false"
                  (click)="answer(k, false)"
                >
                  {{ x.fault }}
                </button>
              </span>
            </li>
          }
        </ul>
        <label class="field">
          <span>{{ x.note }}</span>
          <textarea
            rows="2"
            [value]="note()"
            (input)="note.set($any($event.target).value)"
          ></textarea>
        </label>
        <ga-build-photos
          [ids]="photoIds()"
          (added)="photoIds.set([...photoIds(), $event])"
        />
        @if (faults() > 0) {
          <p class="problem" role="alert">{{ x.willClose(faults()) }}</p>
        }
        <div class="actions">
          <button
            ahButton
            size="sm"
            type="button"
            [disabled]="unanswered() > 0"
            (click)="save()"
          >
            {{ unanswered() > 0 ? x.left(unanswered()) : t.common.save }}
          </button>
          <button
            ahButton="ghost"
            size="sm"
            type="button"
            (click)="open.set(false)"
          >
            {{ t.common.cancel }}
          </button>
        </div>
      } @else {
        <div class="actions">
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="start()"
          >
            {{ x.start }}
          </button>
        </div>
      }
      @if (history().length > 0) {
        <details>
          <summary>{{ x.history(history().length) }}</summary>
          <ul class="hist">
            @for (h of history(); track h.id) {
              <li [attr.data-ok]="passed(h)">
                {{ i18n.day(h.at.slice(0, 10)) }} · {{ x.kinds[h.kind] }} ·
                {{ passed(h) ? x.passed : x.faults(faultList(h)) }}
                @if (h.note) {
                  <span class="muted"> · {{ h.note }}</span>
                }
              </li>
            }
          </ul>
        </details>
      }
    </div>
  `,
  styles: `
    .insp {
      display: grid;
      gap: var(--space-2);
      margin-block: var(--space-2);
      padding-block-start: var(--space-2);
      border-block-start: 1px solid var(--color-border-default);
    }
    .state {
      margin: 0;
    }
    .state[data-tone='bad'] {
      color: var(--color-danger-default);
    }
    .state[data-tone='warn'] {
      color: var(--color-warning-default);
    }
    .checklist {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .checklist li {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: space-between;
      align-items: center;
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
      font-weight: var(--font-weight-semibold);
    }
    .pair .fault[aria-checked='true'] {
      border-color: var(--color-danger-default);
      background: var(--color-danger-subtle);
      font-weight: var(--font-weight-semibold);
    }
    .field {
      display: grid;
      gap: var(--space-1);
    }
    textarea {
      font: inherit;
    }
    .problem {
      margin: 0;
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
  `,
})
export class InspectionPanel {
  readonly element = input.required<CourseElement>();

  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);

  protected readonly open = signal(false);
  protected readonly kind = signal<ElementInspectionKind>('daily');
  protected readonly answers = signal<Partial<Record<CheckKey, boolean>>>({});
  protected readonly note = signal('');
  protected readonly photoIds = signal<readonly string[]>([]);

  protected readonly checks = computed(() =>
    elementChecklist(this.element().kind),
  );
  protected readonly status = computed(() =>
    elementInspectionStatus(
      this.element(),
      this.store.inspections(),
      new Date(),
    ),
  );
  protected readonly history = computed(() =>
    inspectionsOf(this.element().id, this.store.inspections()).slice(0, 10),
  );
  protected readonly unanswered = computed(
    () => this.checks().filter((k) => this.answers()[k] === undefined).length,
  );
  protected readonly faults = computed(
    () => this.checks().filter((k) => this.answers()[k] === false).length,
  );

  protected kindOptions() {
    const k = this.i18n.t().inspect.kinds;
    return (['daily', 'periodic'] as const).map((value) => ({
      value,
      label: k[value],
    }));
  }

  protected start(): void {
    this.answers.set({});
    this.note.set('');
    this.photoIds.set([]);
    this.open.set(true);
  }

  protected answer(k: CheckKey, ok: boolean): void {
    this.answers.update((a) => ({ ...a, [k]: ok }));
  }

  protected passed = inspectionPassed;

  protected faultList(h: {
    checks: Partial<Record<CheckKey, boolean>>;
  }): string {
    const p = this.i18n.t().inspect.points;
    return (Object.keys(h.checks) as CheckKey[])
      .filter((k) => h.checks[k] === false)
      .map((k) => p[k])
      .join(', ');
  }

  protected async save(): Promise<void> {
    if (this.unanswered() > 0) return;
    await this.store.record('inspection.saved', {
      id: crypto.randomUUID(),
      elementId: this.element().id,
      kind: this.kind(),
      at: new Date().toISOString(),
      checks: this.answers(),
      note: this.note().trim(),
      photoIds: this.photoIds(),
    });
    this.open.set(false);
  }
}
