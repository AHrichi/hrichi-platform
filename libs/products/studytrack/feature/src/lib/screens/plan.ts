import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injector,
  signal,
} from '@angular/core';
import {
  currentSkill,
  DAY_NAMES,
  DROP_FIRST,
  type EndMode,
  formatWeekday,
  gateStanding,
  HOURS_MAX,
  HOURS_MIN,
  mainMaterials,
  milestonesOf,
  NEVER_DROP,
  parkedSkills,
  parseDay,
  phaseHours,
  type PhaseId,
  phaseOf,
  phasesOf,
  PHASES_MAX,
  planChanges,
  planSkills,
  plural,
  weekHours,
  weeklySkills,
  weekOf,
} from '@ah/products/studytrack/domain';
import { RouterLink } from '@angular/router';
import { AhButton, AhModal, AhSegmentedControl } from '@ah/ui';
import { MaterialViews } from '../library/material-views';
import { GateDialog } from '../plan/gate-dialog';
import { PhaseDialog, type PhaseEditing } from '../plan/phase-dialog';
import { keepFocus } from '../plan/keep-focus';
import { PlanEditor } from '../state/plan-editor';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { SyncPanel } from '../sync/sync-panel';
import { Check } from '../ui/check';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F, planWeeksText, WEEK_KINDS, type WeekKind } from '../ui/format';
import { GateChecks } from '../ui/gate-checks';
import { ParkedList } from '../ui/parked-list';

/**
 * The plan: each phase with its skills, estimates, milestones and gate
 * checks, all of it the learner's to change (ADR-0075, ADR-0076); what runs every week
 * and what is parked; the settings every date
 * follows; backups; and device sync.
 */
@Component({
  selector: 'st-plan',
  imports: [
    AhButton,
    AhModal,
    AhSegmentedControl,
    Check,
    FoldAll,
    FoldCard,
    GateChecks,
    GateDialog,
    ParkedList,
    PhaseDialog,
    RouterLink,
    SyncPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plan.html',
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
      justify-content: space-between;
    }

    .phase {
      border-inline-start: 4px solid var(--c);
    }

    .phase-meta {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;
      margin: 0;
    }

    .main {
      margin: var(--space-2) 0 var(--space-3);
    }

    .skills {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr));
      gap: var(--space-3);

      @media (width <= 520px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    .skill {
      padding: var(--space-3);
      border: var(--border-width-hairline) solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
    }

    .skill-head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }

    .skill-foot {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;
      justify-content: space-between;
    }

    .hours {
      display: grid;
      gap: var(--space-2);
      justify-items: start;
      margin-block-end: var(--space-4);

      > p {
        max-inline-size: 60ch;
        margin: 0;
      }

      > .st-field {
        inline-size: min(100%, 14rem);
      }
    }

    .estimate {
      display: inline-flex;
      gap: var(--space-2);
      align-items: center;
      color: var(--color-text-muted);
      font-size: var(--font-size-200);

      input {
        inline-size: 4.5rem;
        min-block-size: var(--control-height-sm);
        padding-inline: var(--space-2);
        border: var(--border-width-hairline) solid var(--color-border-control);
        border-radius: var(--radius-sm);
        background: var(--color-bg-canvas);
        color: var(--color-text-default);
        font: inherit;
      }
    }

    .gate {
      margin-block-start: var(--space-3);
    }

    .days {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-4);
    }

    .changes {
      display: grid;
      gap: var(--space-3);
      margin: 0 0 var(--space-4);

      dd {
        margin: 0;
      }
    }

    h4 {
      margin: var(--space-5) 0 var(--space-2);
      font-size: var(--font-size-300);
    }

    .section-lead {
      margin: var(--space-3) 0 var(--space-1);
    }

    textarea {
      inline-size: 100%;
      min-block-size: 6rem;
      margin-block-start: var(--space-3);
      padding: var(--space-3);
      border: var(--border-width-hairline) solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
      color: var(--color-text-default);
      font-family: var(--font-family-mono);
      font-size: var(--font-size-100);
    }
  `,
})
export class PlanScreen {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  protected readonly editor = inject(PlanEditor);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  protected readonly views = inject(MaterialViews);
  protected readonly f = F;
  protected readonly dayNames = DAY_NAMES;
  protected readonly weekKinds = WEEK_KINDS;
  protected readonly hoursMin = HOURS_MIN;
  protected readonly hoursMax = HOURS_MAX;

  protected readonly currentPhase = computed(() => {
    const cur = currentSkill(this.store.model());
    return cur === null ? 0 : phaseOf(this.store.state(), cur).n;
  });

  protected readonly cards = computed(
    () =>
      [
        ...phasesOf(this.store.state()).map(
          (p) => [`plan:phase-${p.n}`, p.n !== this.currentPhase()] as const,
        ),
        ['plan:every-week', true],
        ['plan:parked', true],
        ...(this.changes() ? [['plan:changes', true] as const] : []),
        ['plan:settings', true],
        ['plan:your-devices', false],
      ] as const,
  );

  protected readonly phases = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    return phasesOf(state).map((p, i) => {
      const hours = phaseHours(state, model, p.n);
      const projected = model.gates[i];
      const gate = model.targets.gates[i];
      const standing = gateStanding(
        projected === null ? null : projected - gate,
      );
      return {
        phase: p,
        key: `plan:phase-${p.n}`,
        folded: p.n !== this.currentPhase(),
        standing,
        hours,
        pct: hours.total ? (hours.done / hours.total) * 100 : 0,
        gateText: `Gate ${p.at} target ${formatWeekday(gate)}, projected ${
          projected === null ? 'unknown' : formatWeekday(projected)
        }`,
        summary: `${F.h(hours.done)} of ${F.h(hours.total)} h · ${standing.label}`,
        main: mainMaterials(state, p.n),
        skills: planSkills(state, p.n).map((s) => {
          const logged = model.logged[s.n] ?? 0;
          const estimate = model.estimate[s.n];
          const done = state.done[s.n];
          const end = model.plan.end[s.n];
          return {
            n: s.n,
            name: F.skill(s.n, state),
            own: !!s.own,
            keep: NEVER_DROP.includes(s.n),
            drop: DROP_FIRST.includes(s.n),
            done: !!done,
            logged,
            estimate,
            pct: done
              ? 100
              : Math.min(100, estimate ? (logged / estimate) * 100 : 0),
            status: done
              ? `done ${formatWeekday(parseDay(done))}`
              : logged >= estimate
                ? 'over the estimate: raise it or mark done'
                : end !== undefined
                  ? `planned to finish ${formatWeekday(end)}`
                  : '',
            milestones: milestonesOf(state, s.n),
          };
        }),
      };
    });
  });

  protected readonly weekly = computed(() => {
    const { logged } = this.store.model();
    return weeklySkills(this.store.state()).map((s) => ({
      n: s.n,
      hours: s.hours,
      logged: logged[s.n] ?? 0,
    }));
  });

  protected readonly summaries = computed(() => {
    const state = this.store.state();
    const weekly = this.weekly();
    return {
      weekly: weekly.length
        ? `${F.h(weekly.reduce((sum, s) => sum + s.hours, 0))} h in a full week`
        : 'Parked',
      parked: plural(parkedSkills(state).length, 'skill'),
      settings: state.set.same
        ? `${F.h(state.set.wh)} h every week`
        : "The plan's weeks",
    };
  });

  // The learner's own version of the plan (ADR-0075)

  /** The phase whose gate is being moved. */
  protected readonly movingGate = signal<PhaseId | null>(null);
  /** The phase being changed, or a new one (ADR-0076). */
  protected readonly editingPhase = signal<PhaseEditing | null>(null);
  protected readonly canAddPhase = computed(
    () => phasesOf(this.store.state()).length < PHASES_MAX,
  );
  protected readonly restoring = signal(false);

  /** What differs from the plan as built, by name; null when nothing does. */
  protected readonly changes = computed(() => {
    const state = this.store.state();
    const changes = planChanges(state);
    if (!changes.count) return null;
    const names = (skills: readonly number[]) =>
      skills.map((n) => F.skill(n, state)).join(', ');
    return {
      summary: plural(changes.count, 'change'),
      rows: [
        { what: 'Phases you added', which: changes.phases.added.join(', ') },
        {
          what: 'Phases you changed',
          which: changes.phases.changed.join(', '),
        },
        {
          what: 'Phases you removed',
          which: changes.phases.removed.join(', '),
        },
        {
          what: 'Gate checks',
          which: changes.checks ? plural(changes.checks, 'change') : '',
        },
        { what: 'Added by you', which: names(changes.added) },
        { what: 'Brought back', which: names(changes.back) },
        { what: 'Moved', which: names(changes.moved) },
        { what: 'Parked', which: names(changes.parked) },
        { what: 'Your own hours', which: names(changes.estimates) },
        {
          what: 'Gate dates',
          which: !changes.dates
            ? ''
            : state.re?.hand
              ? 'Set by you'
              : 'Recalculated',
        },
      ].filter((row) => row.which),
    };
  });

  protected restorePlan(): void {
    this.actions.restorePlan();
    this.restoring.set(false);
    keepFocus(this.document, this.injector);
  }

  protected setEstimate(skill: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!this.actions.setEstimate(skill, Number(input.value))) {
      input.value = String(this.actions.estimate(skill));
    }
  }

  // Settings

  protected readonly weekKind = computed<WeekKind>(() =>
    this.store.state().set.same ? 'same' : 'plan',
  );
  protected readonly planWeeks = computed(() =>
    planWeeksText(this.store.state(), this.store.today()),
  );

  /** The plan's weeks, or the hours of this one in every week. */
  protected setWeekKind(kind: WeekKind): void {
    if (kind === this.weekKind()) return;
    const week = weekOf(this.store.today());
    const { total } = weekHours(this.store.state(), week, week);
    this.actions.setHours(
      kind === 'plan' ? null : Math.max(HOURS_MIN, Math.round(total)),
    );
  }

  protected setHours(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = Number(input.value);
    if (value >= HOURS_MIN && value <= HOURS_MAX) this.actions.setHours(value);
    else input.value = String(this.store.state().set.wh);
  }

  protected setReferrals(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (value >= 0 && value <= 10) this.actions.setSettings({ refm: value });
  }

  protected setMode(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'auto' || value === 'plan' || value === 'recent') {
      this.actions.setSettings({ mode: value as EndMode });
    }
  }

  protected setDay(index: number, event: Event): void {
    const box = event.target as HTMLInputElement;
    if (!this.actions.setStudyDay(index, box.checked)) box.checked = true;
  }

  // Backup

  protected readonly backupText = signal('');
  protected readonly erasing = signal(false);
  private eraseTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.eraseTimer));
  }

  protected async copyBackup(): Promise<void> {
    const text = this.actions.backup();
    try {
      await navigator.clipboard.writeText(text);
      this.store.say('Backup copied');
    } catch {
      this.backupText.set(text);
      this.store.say(
        'Copy was blocked: the backup is in the box, select and copy it',
      );
    }
  }

  protected restore(): void {
    if (this.actions.restore(this.backupText())) this.backupText.set('');
  }

  /** Erases on the second press within five seconds. */
  protected erase(): void {
    if (!this.erasing()) {
      this.erasing.set(true);
      clearTimeout(this.eraseTimer);
      this.eraseTimer = setTimeout(() => this.erasing.set(false), 5000);
      return;
    }
    this.erasing.set(false);
    this.actions.erase();
  }

  protected value(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }
}
