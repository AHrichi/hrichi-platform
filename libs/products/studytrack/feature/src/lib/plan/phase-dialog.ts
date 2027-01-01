import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  model,
  untracked,
  viewChild,
} from '@angular/core';
import {
  canRemovePhase,
  CHECK_MAX,
  checksToEdit,
  FIRST,
  formatDay,
  formatDayYear,
  formatWeekday,
  gateStanding,
  isIsoDay,
  isoDay,
  oneDecimal,
  ownPhaseNumber,
  parseDay,
  PHASE_NAME_MAX,
  phaseBefore,
  type PhaseEdit,
  phaseGates,
  phaseHours,
  type PhaseId,
  phasesOf,
  phaseTurn,
  planSkills,
  skillLabel,
  trackModel,
  withPhase,
} from '@ah/products/studytrack/domain';
import { AhButton, AhModal } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { keepFocus } from './keep-focus';

/** What the phase form is open for: a phase by its number, or a new one. */
export type PhaseEditing = PhaseId | 'new';

/**
 * One form for a phase of the plan (ADR-0076): its name, its turn, the day
 * of its gate and what the gate asks. A new one can take skills along, and
 * removing one says first where its skills go. Nothing changes before Save.
 */
@Component({
  selector: 'st-phase-dialog',
  imports: [AhButton, AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      [open]="editing() !== null"
      (closed)="editing.set(null)"
      [title]="words().title"
      [eyebrow]="words().eyebrow"
      closeLabel="Close, change nothing"
    >
      @if (removing()) {
        <div class="form">
          <p>
            Its skills move with every hour and tick kept, and so do the checks
            you wrote.
          </p>
          <label class="st-field">
            Move its skills to
            <select #moveTo (change)="into.set(+value($event))">
              @for (p of neighbours(); track p.n) {
                <option [value]="p.n" [selected]="p.n === into()">
                  {{ p.at }} · {{ p.name }}
                </option>
              }
            </select>
          </label>
          @if (extends(); as words) {
            <p class="st-small st-muted">{{ words }}</p>
          }
        </div>
      } @else {
        <div class="form">
          <label class="st-field">
            Name
            <input
              #nameBox
              type="text"
              autocomplete="off"
              [attr.maxlength]="nameMax"
              [value]="name()"
              [attr.aria-invalid]="tried() && !nameOk()"
              [attr.aria-describedby]="
                tried() && !nameOk() ? 'st-pd-name' : null
              "
              (input)="name.set(value($event))"
            />
          </label>
          @if (tried() && !nameOk()) {
            <p class="error" id="st-pd-name" role="alert">
              Give the phase a name.
            </p>
          }
          <label class="st-field">
            When in the plan
            <select (change)="setAfter($event)">
              @for (o of turns(); track o.after) {
                <option [value]="o.after" [selected]="o.after === after()">
                  {{ o.label }}
                </option>
              }
            </select>
          </label>
          <label class="st-field day">
            Gate date, when it should end
            <input
              type="date"
              [value]="day()"
              [attr.aria-invalid]="!!error()"
              [attr.aria-describedby]="error() ? 'st-pd-day' : null"
              (input)="day.set(value($event))"
            />
          </label>
          @if (error(); as words) {
            <p class="error" id="st-pd-day" role="alert">{{ words }}</p>
          }
          @if (!isLast()) {
            <label class="st-check">
              <input
                type="checkbox"
                [checked]="later()"
                (change)="later.set(checked($event))"
              />
              <span>Move the later gates by the same number of days</span>
            </label>
          }

          @if (phase() === null) {
            <fieldset>
              <legend>Skills to move into it</legend>
              <div class="skills">
                @for (s of skills(); track s.n) {
                  <label class="st-check">
                    <input
                      type="checkbox"
                      [checked]="taken().has(s.n)"
                      (change)="take(s.n, checked($event))"
                    />
                    <span
                      >{{ s.label }}
                      <span class="st-muted">· phase {{ s.at }}</span></span
                    >
                  </label>
                }
              </div>
            </fieldset>
          }

          <fieldset>
            <legend>What its gate checks</legend>
            @if (checks().length) {
              <ul class="checks">
                @for (c of checks(); track c.id) {
                  <li>
                    <span [class.out]="c.out">{{ c.text }}</span>
                    <button
                      ahButton="ghost"
                      size="sm"
                      type="button"
                      (click)="toggleCheck(c.id)"
                    >
                      {{ c.out ? 'Put back' : 'Take out'
                      }}<span class="ah-visually-hidden">: {{ c.text }}</span>
                    </button>
                  </li>
                }
              </ul>
            } @else {
              <p class="st-small st-muted">
                Nothing yet. A skill you move here brings its own.
              </p>
            }
            <div class="new-check">
              <label class="st-field">
                A check of your own
                <input
                  #checkBox
                  type="text"
                  autocomplete="off"
                  placeholder="What you can show by then"
                  [attr.maxlength]="checkMax"
                  [value]="draft()"
                  (input)="draft.set(value($event))"
                  (keydown.enter)="addCheck($event)"
                />
              </label>
              <button
                ahButton="secondary"
                type="button"
                [disabled]="!draft().trim()"
                (click)="addCheck()"
              >
                Add check
              </button>
            </div>
          </fieldset>
        </div>

        <div class="effect" aria-live="polite">
          @if (effect(); as e) {
            <p>
              <span class="st-chip" [class]="'st-' + e.standing.tone">{{
                e.standing.label
              }}</span>
              {{ e.text }}
            </p>
            @if (e.end) {
              <p>{{ e.end }}</p>
            }
          }
        </div>
      }
      <div modal-actions class="actions">
        @if (removing()) {
          <button
            ahButton="secondary"
            type="button"
            (click)="showRemoving(false)"
          >
            Keep it
          </button>
          <button ahButton type="button" (click)="remove()">
            Remove the phase
          </button>
        } @else {
          @if (removable()) {
            <button
              class="remove"
              ahButton="ghost"
              type="button"
              (click)="showRemoving(true)"
            >
              Remove this phase
            </button>
          }
          <button
            ahButton="secondary"
            type="button"
            (click)="editing.set(null)"
          >
            Cancel
          </button>
          <button ahButton type="button" (click)="save()">
            {{ words().save }}
          </button>
        }
      </div>
    </ah-modal>
  `,
  styles: `
    .form {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);

      > p {
        margin: 0;
      }
    }

    .day input {
      max-inline-size: 14rem;
    }

    .error {
      color: var(--st-bad);
      font-size: var(--font-size-200);
    }

    fieldset {
      min-inline-size: 0;
      margin: var(--space-2) 0 0;
      padding: 0;
      border: 0;
    }

    legend {
      margin-block-end: var(--space-2);
      padding: 0;
      font-weight: var(--font-weight-semibold);
    }

    .checks {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: flex;
        gap: var(--space-2);
        align-items: center;
        justify-content: space-between;
        overflow-wrap: anywhere;
      }

      button {
        flex: none;
      }

      .out {
        color: var(--color-text-muted);
        text-decoration: line-through;
      }
    }

    .new-check {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: end;
      margin-block-start: var(--space-2);

      .st-field {
        flex: 1 1 14rem;
      }
    }

    .effect {
      display: grid;
      gap: var(--space-1);
      margin-block: var(--space-4) var(--space-2);
      font-variant-numeric: tabular-nums;

      p {
        margin: 0;
      }
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: flex-end;
    }

    .remove {
      margin-inline-end: auto;
    }
  `,
})
export class PhaseDialog {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  protected readonly nameMax = PHASE_NAME_MAX;
  protected readonly checkMax = CHECK_MAX;

  private readonly moveTo = viewChild<ElementRef<HTMLElement>>('moveTo');
  private readonly nameBox = viewChild<ElementRef<HTMLElement>>('nameBox');
  private readonly checkBox = viewChild<ElementRef<HTMLElement>>('checkBox');

  /** What it's open for; null while it's closed. */
  readonly editing = model<PhaseEditing | null>(null);

  /** The phase it changes; null for a new one. */
  protected readonly phase = computed(() => {
    const editing = this.editing();
    return typeof editing === 'number' ? editing : null;
  });
  private readonly phases = computed(() => phasesOf(this.store.state()));
  private readonly now = computed(
    () => this.phases().find((p) => p.n === this.phase()) ?? null,
  );

  /** How the form starts, each time it opens. */
  private readonly start = computed(() => {
    const editing = this.editing();
    return untracked(() => {
      const state = this.store.state();
      const n = this.phase();
      const phases = this.phases();
      const after =
        n === null ? phases[phases.length - 1].n : phaseBefore(state, n);
      return { editing, after, name: this.now()?.name ?? '' };
    });
  });
  protected readonly name = linkedSignal(() => this.start().name);
  protected readonly after = linkedSignal(() => this.start().after);
  /** The day it has, or one that fits its turn. */
  protected readonly day = linkedSignal(() => {
    this.start();
    const after = this.after();
    return untracked(() => isoDay(this.suggested(after)));
  });
  protected readonly later = linkedSignal({
    source: this.start,
    computation: () => false,
  });
  protected readonly tried = linkedSignal({
    source: this.start,
    computation: () => false,
  });
  protected readonly removing = linkedSignal({
    source: this.start,
    computation: () => false,
  });
  /** The skills a new phase takes along. */
  protected readonly taken = linkedSignal<unknown, ReadonlySet<number>>({
    source: this.start,
    computation: () => new Set(),
  });
  /** Checks written in the form, and those to take out or put back. */
  private readonly written = linkedSignal<unknown, readonly string[]>({
    source: this.start,
    computation: () => [],
  });
  private readonly toggled = linkedSignal<unknown, ReadonlySet<string>>({
    source: this.start,
    computation: () => new Set(),
  });
  protected readonly draft = linkedSignal({
    source: this.start,
    computation: () => '',
  });

  private suggested(after: PhaseId): number {
    const { at, gates } = phaseTurn(
      this.store.state(),
      this.phase(),
      after,
      this.store.today(),
    );
    return gates[at - 1];
  }

  protected readonly nameOk = computed(() => !!this.name().trim());

  protected readonly words = computed(() => {
    const now = this.now();
    if (!now) return { title: 'Add a phase', eyebrow: '', save: 'Add it' };
    const eyebrow = `Phase ${now.at} · ${now.name}`;
    return this.removing()
      ? { title: 'Remove this phase?', eyebrow, save: '' }
      : { title: 'Change this phase', eyebrow, save: 'Save' };
  });

  /** The turns to choose from. */
  protected readonly turns = computed(() => [
    { after: FIRST, label: 'First' },
    ...this.phases()
      .filter((p) => p.n !== this.phase())
      .map((p) => ({ after: p.n, label: `After phase ${p.at}, ${p.name}` })),
  ]);
  protected readonly isLast = computed(
    () => this.after() === this.turns()[this.turns().length - 1].after,
  );

  protected setAfter(event: Event): void {
    this.after.set(Number(this.value(event)));
  }

  private readonly gates = computed(() => {
    if (!isIsoDay(this.day())) return null;
    return phaseGates(
      this.store.state(),
      this.phase(),
      {
        after: this.after(),
        day: parseDay(this.day()),
        later: !this.isLast() && this.later(),
      },
      this.store.today(),
    );
  });

  protected readonly error = computed(() => {
    const gates = this.gates();
    if (!gates) return 'Choose a day.';
    const others = this.phases().filter((p) => p.n !== this.phase());
    const near = (i: number) => {
      const p = others[i];
      return `${p.name} has its gate on ${formatDay(this.store.model().targets.gates[p.at - 1])}`;
    };
    switch (gates.problem) {
      case 'past':
        return 'Choose a day after today.';
      case 'before-last':
        return `${near(gates.at - 2)}. Choose that day or a later one.`;
      case 'after-next':
        return `${near(gates.at - 1)}. Choose that day or an earlier one, or move the later gates too.`;
      default:
        return '';
    }
  });

  /** The plan's skills, for a new phase to take. */
  protected readonly skills = computed(() => {
    const state = this.store.state();
    const at = new Map(this.phases().map((p) => [p.n, p.at]));
    return planSkills(state).map((s) => ({
      n: s.n,
      label: skillLabel(state, s.n),
      at: at.get(s.phase),
    }));
  });

  protected take(skill: number, taken: boolean): void {
    const next = new Set(this.taken());
    if (taken) next.add(skill);
    else next.delete(skill);
    this.taken.set(next);
  }

  /** What the gate would ask: as it is, then what was written here. */
  protected readonly checks = computed(() => {
    const now = this.now();
    const toggled = this.toggled();
    return [
      ...(now ? checksToEdit(this.store.state(), now) : []).map((c) => ({
        id: c.id,
        text: c.text,
        out: c.off !== toggled.has(c.id),
      })),
      ...this.written().map((text, i) => ({
        id: `new-${i}`,
        text,
        out: toggled.has(`new-${i}`),
      })),
    ];
  });

  protected toggleCheck(id: string): void {
    const next = new Set(this.toggled());
    if (!next.delete(id)) next.add(id);
    this.toggled.set(next);
  }

  protected addCheck(event?: Event): void {
    event?.preventDefault();
    const text = this.draft().trim();
    if (!text) return;
    this.written.update((written) => [...written, text]);
    this.draft.set('');
    // The button goes out of use, and the next check starts here.
    this.checkBox()?.nativeElement.focus();
  }

  private readonly edit = computed<PhaseEdit>(() => {
    const now = this.now();
    const out = this.checks();
    const was = new Map(
      (now ? checksToEdit(this.store.state(), now) : []).map((c) => [
        c.id,
        c.off,
      ]),
    );
    const draft = this.draft().trim();
    return {
      name: this.name().trim(),
      after: this.after(),
      day: isIsoDay(this.day()) ? parseDay(this.day()) : NaN,
      later: !this.isLast() && this.later(),
      skills: this.skills()
        .map((s) => s.n)
        .filter((n) => this.taken().has(n)),
      ask: [
        ...out.filter((c) => !was.has(c.id) && !c.out).map((c) => c.text),
        // Written and not added yet: Save means it too.
        ...(draft ? [draft] : []),
      ],
      drop: out
        .filter((c) => was.get(c.id) === false && c.out)
        .map((c) => c.id),
      back: out
        .filter((c) => was.get(c.id) === true && !c.out)
        .map((c) => c.id),
    };
  });

  /** What saving would do to its gate, and to the target end. */
  protected readonly effect = computed(() => {
    if (this.editing() === null || this.error()) return null;
    const state = this.store.state();
    const n = this.phase() ?? ownPhaseNumber(state, () => 0);
    const next = withPhase(state, n, this.edit(), this.store.today());
    if (!next) return null;
    const then = trackModel(next, this.store.today());
    const at = phasesOf(next).findIndex((p) => p.n === n);
    const projected = then.gates[at];
    const target = then.targets.gates[at];
    const { total } = phaseHours(next, then, n);
    const end = then.targets.end;
    return {
      standing: gateStanding(projected === null ? null : projected - target),
      text: `Phase ${at + 1} would hold ${oneDecimal(total)} h. Its gate is projected ${projected === null ? 'unknown' : formatWeekday(projected)}, target ${formatWeekday(target)}.`,
      end:
        end === this.store.model().targets.end
          ? ''
          : `The target end moves to ${formatDayYear(end)}.`,
    };
  });

  protected save(): void {
    if (!this.nameOk() || this.error()) {
      this.tried.set(true);
      return;
    }
    if (this.actions.savePhase(this.phase(), this.edit())) this.leave();
  }

  // Removing it

  protected readonly removable = computed(
    () => this.phase() !== null && canRemovePhase(this.store.state()),
  );
  /** The phases beside it: its skills stay in the order they had. */
  protected readonly neighbours = computed(() => {
    const at = this.now()?.at ?? 0;
    return this.phases().filter((p) => Math.abs(p.at - at) === 1);
  });
  protected readonly into = linkedSignal(() => this.neighbours()[0]?.n ?? 0);

  /** The phase before it takes its gate; the one after has its own. */
  protected readonly extends = computed(() => {
    const now = this.now();
    const into = this.neighbours().find((p) => p.n === this.into());
    if (!now || !into || into.at > now.at) return '';
    const day = this.store.model().targets.gates[now.at - 1];
    return `${into.name} then has its gate on ${formatWeekday(day)}, the day of this one.`;
  });

  /** Asks where the skills go, or goes back to the form. */
  protected showRemoving(removing: boolean): void {
    this.removing.set(removing);
    afterNextRender(
      () => (removing ? this.moveTo() : this.nameBox())?.nativeElement.focus(),
      { injector: this.injector },
    );
  }

  protected remove(): void {
    const n = this.phase();
    if (n !== null) this.actions.removePhase(n, this.into());
    this.leave();
  }

  private leave(): void {
    this.editing.set(null);
    keepFocus(this.document, this.injector);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
