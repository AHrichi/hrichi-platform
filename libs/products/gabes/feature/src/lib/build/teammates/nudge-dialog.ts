import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  model,
  output,
  signal,
} from '@angular/core';
import {
  NUDGE_KINDS,
  type NudgeKind,
  type Teammate,
} from '@ah/products/gabes/domain';
import { AhModal } from '@ah/ui';
import { isolate } from '../../i18n/isolate';
import { NUDGE_PICTURES, TeammatesI18n } from './teammates-i18n';
import { type NudgeProblem, TeammatesStore } from './teammates-store';

/**
 * What to say to a teammate (ADR-0066): five things, each sent with one
 * tap, so it works with gloves on and in whatever language they read.
 */
@Component({
  selector: 'ga-nudge-dialog',
  imports: [AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().nudge;
    <ah-modal
      size="sm"
      [open]="to() !== null"
      (openChange)="closed($event)"
      [title]="t.title(name())"
      [closeLabel]="t.close"
    >
      @if (to(); as mate) {
        <p class="lead">{{ mate.hears ? t.lead : t.quiet }}</p>
        <div class="kinds">
          @for (kind of kinds; track kind) {
            <button
              type="button"
              [disabled]="store.busy()"
              (click)="send(mate, kind)"
            >
              <span aria-hidden="true">{{ pictures[kind] }}</span>
              {{ t.kinds[kind] }}
            </button>
          }
        </div>
        @if (problem(); as p) {
          <p class="problem" role="alert">{{ t.problems[p] }}</p>
        }
      }
    </ah-modal>
  `,
  styles: `
    p {
      margin: 0;
    }

    .lead {
      color: var(--color-text-muted);
    }

    .kinds {
      display: grid;
      gap: var(--space-2);
      margin-block: var(--space-3);
    }

    button {
      display: flex;
      gap: var(--space-3);
      align-items: center;
      min-block-size: 3rem;
      padding: var(--space-2) var(--space-4);
      border: 1px solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
      color: var(--color-text-default);
      font: inherit;
      font-weight: var(--font-weight-semibold);
      text-align: start;
      cursor: pointer;

      &:hover:not(:disabled) {
        border-color: var(--color-accent-default);
        background: var(--color-accent-subtle);
      }

      &:focus-visible {
        outline: 2px solid var(--color-focus-ring);
        outline-offset: 2px;
      }

      span {
        font-size: var(--font-size-400);
      }
    }

    .problem {
      color: var(--color-danger-default);
    }
  `,
})
export class NudgeDialog {
  protected readonly i18n = inject(TeammatesI18n);
  protected readonly store = inject(TeammatesStore);
  protected readonly kinds = NUDGE_KINDS;
  protected readonly pictures = NUDGE_PICTURES;

  /** Who to nudge; null when it is closed. */
  readonly to = model<Teammate | null>(null);
  /** It went: what to tell the person who sent it. */
  readonly sent = output<string>();

  protected readonly problem = signal<NudgeProblem | null>(null);
  protected readonly name = computed(() => isolate(this.to()?.fullName ?? ''));

  protected closed(open: boolean): void {
    if (open) return;
    this.problem.set(null);
    this.to.set(null);
  }

  protected async send(mate: Teammate, kind: NudgeKind): Promise<void> {
    this.problem.set(null);
    const done = await this.store.nudge(mate.id, kind);
    if (typeof done === 'string') {
      this.problem.set(done);
      return;
    }
    const t = this.i18n.t().nudge;
    const name = isolate(mate.fullName);
    this.sent.emit(done.hears ? t.sent(name) : t.sentQuiet(name));
    this.closed(false);
  }
}
