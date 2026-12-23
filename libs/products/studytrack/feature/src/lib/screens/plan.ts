import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  currentSkill,
  DAY_NAMES,
  DROP_FIRST,
  type EndMode,
  formatWeekday,
  gateStanding,
  mainMaterials,
  MILESTONES,
  NEVER_DROP,
  parseDay,
  phaseHours,
  PHASES,
  SKILLS,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { SyncPanel } from '../sync/sync-panel';
import { Check } from '../ui/check';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';

/**
 * The plan: each phase with its skills, estimates, milestones and gate
 * checks; the settings every date follows; backups; and device sync.
 */
@Component({
  selector: 'st-plan',
  imports: [AhButton, Check, FoldAll, FoldCard, SyncPanel],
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
  protected readonly f = F;
  protected readonly dayNames = DAY_NAMES;

  protected readonly currentPhase = computed(() => {
    const cur = currentSkill(this.store.model());
    return cur === null ? 0 : SKILLS[cur - 1].phase;
  });

  protected readonly cards = computed(
    () =>
      [
        ...PHASES.map(
          (p) => [`plan:phase-${p.n}`, p.n !== this.currentPhase()] as const,
        ),
        ['plan:settings', true],
        ['plan:your-devices', false],
      ] as const,
  );

  protected readonly phases = computed(() => {
    const state = this.store.state();
    const model = this.store.model();
    return PHASES.map((p, i) => {
      const hours = phaseHours(state, model, p.n);
      const projected = model.gates[i];
      const gate = model.targets.gates[i];
      const standing = gateStanding(
        projected === null ? null : projected - gate,
      );
      const checks = p.checks.map((text, j) => ({
        id: `${p.n}-${j}`,
        text,
        done: !!state.gc[`${p.n}-${j}`],
      }));
      return {
        phase: p,
        key: `plan:phase-${p.n}`,
        folded: p.n !== this.currentPhase(),
        standing,
        hours,
        pct: hours.total ? (hours.done / hours.total) * 100 : 0,
        gateText: `Gate ${p.n} target ${formatWeekday(gate)}, projected ${
          projected === null ? 'unknown' : formatWeekday(projected)
        }`,
        summary: `${F.h(hours.done)} of ${F.h(hours.total)} h · ${standing.label}`,
        main: mainMaterials(p.n),
        checks,
        skills: SKILLS.filter((s) => s.phase === p.n).map((s) => {
          const logged = model.logged[s.n] ?? 0;
          const estimate = model.estimate[s.n];
          const done = state.done[s.n];
          const end = model.plan.end[s.n];
          return {
            n: s.n,
            name: F.skill(s.n),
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
            milestones: MILESTONES.map((m, k) => ({ ...m, k })).filter(
              (m) => m.skill === s.n,
            ),
          };
        }),
      };
    });
  });

  protected setEstimate(skill: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!this.actions.setEstimate(skill, Number(input.value))) {
      input.value = String(this.actions.estimate(skill));
    }
  }

  // Settings

  protected setNumber(
    event: Event,
    key: 'wh' | 'refm',
    min: number,
    max: number,
  ): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (value >= min && value <= max)
      this.actions.setSettings({ [key]: value });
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
