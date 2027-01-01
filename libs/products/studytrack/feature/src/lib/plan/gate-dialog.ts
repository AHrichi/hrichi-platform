import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  model,
  untracked,
} from '@angular/core';
import {
  formatDay,
  formatWeekday,
  isIsoDay,
  isoDay,
  lateness,
  moveGate,
  parseDay,
  type PhaseId,
  phasesOf,
} from '@ah/products/studytrack/domain';
import { AhButton, AhModal } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';

/**
 * Puts a phase's gate on another day (ADR-0075), and with it the later
 * ones, if the learner wants. Only targets move: the work and the hours
 * stay as they are.
 */
@Component({
  selector: 'st-gate-dialog',
  imports: [AhButton, AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      [open]="phase() !== null"
      (closed)="phase.set(null)"
      [title]="'Move Gate ' + gate().at"
      [eyebrow]="gate().name"
      closeLabel="Close, keep the date"
    >
      <label class="st-field day">
        New target date
        <input
          type="date"
          [min]="tomorrow()"
          [value]="day()"
          [attr.aria-invalid]="!!error()"
          [attr.aria-describedby]="error() ? 'st-gd-error' : null"
          (input)="day.set(text($event))"
        />
      </label>
      @if (gate().at < phases().length) {
        <label class="st-check">
          <input
            type="checkbox"
            [checked]="later()"
            (change)="later.set(checked($event))"
          />
          <span>Move the later gates by the same number of days</span>
        </label>
      }
      <div class="effect" aria-live="polite">
        @if (error(); as words) {
          <p class="error" id="st-gd-error">{{ words }}</p>
        } @else {
          <ul aria-label="The gates' dates">
            @for (g of gates(); track g.n) {
              <li [class]="'st-p' + g.tone">
                <span class="st-dot" aria-hidden="true"></span>
                <span>{{ g.text }}</span>
              </li>
            }
          </ul>
        }
      </div>
      <div modal-actions class="actions">
        <button ahButton="secondary" type="button" (click)="phase.set(null)">
          Cancel
        </button>
        <button ahButton type="button" [disabled]="!!error()" (click)="save()">
          Use this date
        </button>
      </div>
    </ah-modal>
  `,
  styles: `
    .day {
      margin-block-end: var(--space-3);

      input {
        max-inline-size: 14rem;
      }
    }

    .effect {
      margin-block-start: var(--space-3);
      font-variant-numeric: tabular-nums;
    }

    ul {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      gap: var(--space-2);
      align-items: baseline;
    }

    .error {
      margin: 0;
      color: var(--st-bad);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: flex-end;
    }
  `,
})
export class GateDialog {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  protected readonly phases = computed(() => phasesOf(this.store.state()));
  /** The phase whose gate moves; null while it's closed. */
  readonly phase = model<PhaseId | null>(null);

  protected readonly gate = computed(
    () => this.phases().find((p) => p.n === this.phase()) ?? this.phases()[0],
  );
  private readonly now = computed(() => this.store.model().targets.gates);
  protected readonly tomorrow = computed(() => isoDay(this.store.today() + 1));

  /** Each opening starts from the date in force. */
  protected readonly day = linkedSignal<PhaseId | null, string>({
    source: this.phase,
    computation: () => untracked(() => isoDay(this.now()[this.gate().at - 1])),
  });
  protected readonly later = linkedSignal<PhaseId | null, boolean>({
    source: this.phase,
    computation: () => false,
  });

  private readonly move = computed(() =>
    isIsoDay(this.day())
      ? moveGate(
          this.now(),
          this.gate().at,
          parseDay(this.day()),
          this.later(),
          this.store.today(),
        )
      : null,
  );

  protected readonly error = computed(() => {
    const move = this.move();
    if (!move) return 'Choose a day.';
    const { at } = this.gate();
    const near = (gate: number) =>
      `Gate ${gate} is on ${formatDay(this.now()[gate - 1])}`;
    switch (move.problem) {
      case 'past':
        return 'Choose a day after today.';
      case 'before-last':
        return `${near(at - 1)}. Choose that day or a later one.`;
      case 'after-next':
        return `${near(at + 1)}. Choose that day or an earlier one, or move the later gates too.`;
      default:
        return '';
    }
  });

  /** The gates that would move, with where the learner would stand. */
  protected readonly gates = computed(() => {
    const days = this.move()?.days ?? this.now();
    const { gates } = this.store.model();
    return this.phases()
      .filter(
        (p) => p.n === this.gate().n || days[p.at - 1] !== this.now()[p.at - 1],
      )
      .map((p) => {
        const day = days[p.at - 1];
        const projected = gates[p.at - 1];
        return {
          n: p.n,
          tone: p.tone,
          text: `Gate ${p.at}: ${formatWeekday(day)}. Projected: ${lateness(projected === null ? null : projected - day)}.`,
        };
      });
  });

  protected save(): void {
    const days = this.move()?.days;
    if (!days || this.phase() === null) return;
    const changed = days.some((day, i) => day !== this.now()[i]);
    if (changed) this.actions.setGates(this.gate().at, days);
    this.phase.set(null);
  }

  protected text(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
