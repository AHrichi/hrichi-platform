import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  Injector,
  linkedSignal,
  untracked,
} from '@angular/core';
import {
  estimateOf,
  FIRST,
  formatDayYear,
  formatWeekday,
  gateStanding,
  hasRecords,
  isHours,
  isOwnSkill,
  lastIn,
  oneDecimal,
  OWN_NAME_MAX,
  OWN_FIRST,
  ownNumber,
  phaseHours,
  phaseOf,
  type PhaseId,
  phasesOf,
  planSkills,
  SKILL_HOURS_MAX,
  type SkillEdit,
  skillLabel,
  skillOf,
  span,
  trackModel,
  trackOf,
  turnOf,
  withOwnSkill,
  withSkill,
} from '@ah/products/studytrack/domain';
import { AhButton, AhModal } from '@ah/ui';
import { PlanEditor } from '../state/plan-editor';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { keepFocus } from './keep-focus';

/** What a new skill starts with: small, and last, where it delays no gate. */
const NEW_HOURS = 10;

/**
 * One form for a skill's place in the plan (ADR-0075): add one, move one,
 * or bring one back. It asks only what the case needs, and says what the
 * change does to the phase's gate and the end before it's saved. The place
 * is a list to choose from, so it works alike by touch, keys and ear.
 */
@Component({
  selector: 'st-skill-dialog',
  imports: [AhButton, AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      [open]="editor.editing() !== null"
      (closed)="editor.close()"
      [title]="words().title"
      [eyebrow]="words().eyebrow"
      closeLabel="Close, change nothing"
    >
      <div class="form">
        @if (named()) {
          <label class="st-field">
            Name
            <input
              type="text"
              autocomplete="off"
              [attr.maxlength]="nameMax"
              [value]="name()"
              [attr.aria-invalid]="tried() && !nameOk()"
              [attr.aria-describedby]="
                tried() && !nameOk() ? 'st-sd-name' : null
              "
              (input)="name.set(value($event))"
            />
          </label>
          @if (tried() && !nameOk()) {
            <p class="error" id="st-sd-name" role="alert">
              Give the skill a name.
            </p>
          }
        }
        <label class="st-field">
          Phase
          <select (change)="setPhase($event)">
            @for (p of phases(); track p.n) {
              <option [value]="p.n" [selected]="p.n === phase()">
                {{ p.at }} · {{ p.name }}
              </option>
            }
          </select>
        </label>
        <label class="st-field">
          When in the phase
          <select (change)="after.set(+value($event))">
            @for (o of turns(); track o.after) {
              <option [value]="o.after" [selected]="o.after === after()">
                {{ o.label }}
              </option>
            }
          </select>
        </label>
        @if (timed()) {
          <label class="st-field hours">
            Hours it should take
            <input
              type="number"
              min="1"
              [max]="hoursMax"
              step="1"
              inputmode="decimal"
              [value]="hours()"
              [attr.aria-invalid]="tried() && !hoursOk()"
              [attr.aria-describedby]="
                tried() && !hoursOk() ? 'st-sd-hours' : null
              "
              (input)="hours.set(value($event))"
            />
          </label>
          @if (tried() && !hoursOk()) {
            <p class="error" id="st-sd-hours" role="alert">
              Enter between 1 and {{ hoursMax }} hours.
            </p>
          }
        }
      </div>

      <div class="effect" aria-live="polite">
        @if (effect(); as e) {
          <p>
            <span class="st-chip" [class]="'st-' + e.standing.tone">{{
              e.standing.label
            }}</span>
            {{ e.gate }}
          </p>
          <p>{{ e.end }}</p>
        }
      </div>
      @if (studied()) {
        <p class="st-small st-muted">
          You have studied this skill, so it can be parked but not removed.
        </p>
      }

      <div modal-actions class="actions">
        @if (removable()) {
          <button
            class="remove"
            ahButton="ghost"
            type="button"
            (click)="remove()"
          >
            Remove this skill
          </button>
        }
        <button ahButton="secondary" type="button" (click)="editor.close()">
          Cancel
        </button>
        <button ahButton type="button" (click)="save()">
          {{ words().save }}
        </button>
      </div>
    </ah-modal>
  `,
  styles: `
    .form {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
    }

    .hours input {
      max-inline-size: 8rem;
    }

    .error {
      margin: 0;
      color: var(--st-bad);
      font-size: var(--font-size-200);
    }

    .effect {
      display: grid;
      gap: var(--space-1);
      margin-block: var(--space-4) var(--space-2);
      padding-block-start: var(--space-3);
      border-block-start: var(--border-width-hairline) solid
        var(--color-border-default);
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
export class SkillDialog {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  protected readonly editor = inject(PlanEditor);
  protected readonly phases = computed(() => phasesOf(this.store.state()));
  protected readonly nameMax = OWN_NAME_MAX;
  protected readonly hoursMax = SKILL_HOURS_MAX;

  /** The skill it's open for; null for a new one, or while it's closed. */
  private readonly skill = computed(() => {
    const editing = this.editor.editing();
    return typeof editing === 'number' ? editing : null;
  });
  private readonly parked = computed(() => {
    const n = this.skill();
    return n !== null && trackOf(this.store.state(), n) === 'parked';
  });
  private readonly own = computed(() => {
    const n = this.skill();
    return n !== null && isOwnSkill(n);
  });
  /** A skill of the plan keeps its name, and has its estimate in Plan. */
  protected readonly named = computed(
    () => this.skill() === null || this.own(),
  );
  protected readonly timed = computed(() => this.named() || this.parked());

  /** How the form starts, each time it opens. */
  private readonly start = computed(() => {
    const editing = this.editor.editing();
    const n = this.skill();
    return untracked(() => {
      const state = this.store.state();
      if (n === null) {
        const last = this.phases()[this.phases().length - 1].n;
        return {
          editing,
          name: '',
          hours: NEW_HOURS,
          phase: last,
          after: lastIn(state, last, null),
        };
      }
      return {
        editing,
        name: this.own() ? skillOf(state, n).name : '',
        hours: estimateOf(state, n),
        ...turnOf(state, n),
      };
    });
  });
  protected readonly name = linkedSignal(() => this.start().name);
  protected readonly hours = linkedSignal(() => String(this.start().hours));
  protected readonly phase = linkedSignal<PhaseId>(() => this.start().phase);
  protected readonly after = linkedSignal(() => this.start().after);
  /** Save was pressed: now say what is missing. */
  protected readonly tried = linkedSignal({
    source: this.start,
    computation: () => false,
  });

  protected readonly nameOk = computed(() => !!this.name().trim());
  protected readonly hoursOk = computed(() => {
    const hours = Number(this.hours());
    return isHours(hours) && hours >= 1;
  });

  protected readonly words = computed(() => {
    const n = this.skill();
    if (n === null) {
      return { title: 'Add a skill', eyebrow: '', save: 'Add it' };
    }
    const eyebrow = skillLabel(this.store.state(), n);
    if (this.parked()) {
      return { title: 'Bring it back', eyebrow, save: 'Bring it back' };
    }
    return this.own()
      ? { title: 'Change your skill', eyebrow, save: 'Save' }
      : { title: 'Move this skill', eyebrow, save: 'Move it' };
  });

  /** The turns to choose from in the chosen phase. */
  protected readonly turns = computed(() => {
    const state = this.store.state();
    const others = planSkills(state, this.phase()).filter(
      (s) => s.n !== this.skill(),
    );
    return [
      { after: FIRST, label: others.length ? 'First' : 'The only one' },
      ...others.map((s) => ({
        after: s.n,
        label: `After ${skillLabel(state, s.n)}`,
      })),
    ];
  });

  protected setPhase(event: Event): void {
    const phase = Number(this.value(event));
    const start = this.start();
    this.phase.set(phase);
    // Back to its own phase, back to its turn; elsewhere it joins the end.
    this.after.set(
      phase === start.phase
        ? start.after
        : lastIn(this.store.state(), phase, this.skill()),
    );
  }

  private readonly edit = computed<SkillEdit & { name: string }>(() => {
    const n = this.skill();
    return {
      phase: this.phase(),
      after: this.after(),
      name: this.name().trim(),
      hours:
        this.timed() || n === null
          ? Number(this.hours())
          : estimateOf(this.store.state(), n),
    };
  });

  /** What saving would do to the gate of its phase and to the end. */
  protected readonly effect = computed(() => {
    if (this.editor.editing() === null || !this.hoursOk()) return null;
    const state = this.store.state();
    const n = this.skill();
    const edit = this.edit();
    const next =
      n === null
        ? withOwnSkill(
            state,
            ownNumber(state, () => 0),
            { ...edit, name: edit.name || 'New' },
          )
        : withSkill(state, n, edit);
    const now = this.store.model();
    const then = trackModel(next, now.today);
    const number = phaseOf(next, n ?? OWN_FIRST).at;
    const at = number - 1;
    const gate = then.gates[at];
    const target = then.targets.gates[at];
    const { total } = phaseHours(next, then, edit.phase);
    const by =
      then.end === null || now.end === null ? null : then.end - now.end;
    return {
      standing: gateStanding(gate === null ? null : gate - target),
      gate: `Phase ${number} would hold ${oneDecimal(total)} h. Gate ${number} projected ${gate === null ? 'unknown' : formatWeekday(gate)}, target ${formatWeekday(target)}.`,
      end:
        then.end === null
          ? 'No projected end at your current pace.'
          : `Projected end ${formatDayYear(then.end)}${
              by === null
                ? ''
                : by === 0
                  ? ', as now'
                  : `, ${span(Math.abs(by))} ${by > 0 ? 'later' : 'earlier'}`
            }.`,
    };
  });

  private readonly kept = computed(() => {
    const n = this.skill();
    return n !== null && hasRecords(this.store.state(), n);
  });
  protected readonly removable = computed(() => this.own() && !this.kept());
  protected readonly studied = computed(() => this.own() && this.kept());

  protected save(): void {
    const n = this.skill();
    if ((this.named() && !this.nameOk()) || (this.timed() && !this.hoursOk())) {
      this.tried.set(true);
      return;
    }
    if (n === null) this.actions.addSkill(this.edit());
    else this.actions.changeSkill(n, this.edit());
    this.leave();
  }

  protected remove(): void {
    const n = this.skill();
    if (n !== null) this.actions.removeSkill(n);
    this.leave();
  }

  private leave(): void {
    this.editor.close();
    keepFocus(this.document, this.injector);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }
}
