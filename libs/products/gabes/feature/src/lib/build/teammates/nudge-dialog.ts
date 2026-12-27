import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  model,
  output,
  signal,
} from '@angular/core';
import {
  NUDGE_KINDS,
  type NudgeKind,
  type NudgeWords,
  type Teammate,
} from '@ah/products/gabes/domain';
import { AhButton, AhModal } from '@ah/ui';
import { isolate } from '../../i18n/isolate';
import { NudgeWordsForm } from './nudge-words-form';
import { NUDGE_PICTURES, TeammatesI18n } from './teammates-i18n';
import { type NudgeProblem, TeammatesStore } from './teammates-store';

/** One person, or everyone at once (ADR-0068). */
export type NudgeTarget = Teammate | 'team';

/**
 * What to say to a teammate, or to the whole team (ADR-0066): five things they read in their own
 * language, then the team's and one's own words (ADR-0067), each sent with
 * one tap, so it works with gloves on.
 */
@Component({
  selector: 'ga-nudge-dialog',
  imports: [AhButton, AhModal, NudgeWordsForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().nudge;
    <ah-modal
      size="sm"
      [open]="to() !== null"
      (openChange)="closed($event)"
      [title]="to() === 'team' ? t.all : t.title(name())"
      [closeLabel]="t.close"
    >
      @if (to(); as target) {
        @if (target === 'team') {
          <p class="lead">{{ t.leadAll }}</p>
          <p>{{ t.toAll(everyone()) }}</p>
          @if (quiet()) {
            <p class="lead">{{ quiet() }}</p>
          }
        } @else {
          <p class="lead">{{ target.hears ? t.lead : t.quiet }}</p>
        }
        <div class="kinds">
          @for (kind of kinds; track kind) {
            <button
              type="button"
              [disabled]="store.busy()"
              (click)="send(target, kind)"
            >
              <span aria-hidden="true">{{ pictures[kind] }}</span>
              {{ t.kinds[kind] }}
            </button>
          }
          @for (w of store.words(); track w.id) {
            @let own = i18n.own(w.words);
            <button
              type="button"
              [attr.data-words]="w.id"
              [disabled]="store.busy()"
              (click)="send(target, w)"
            >
              <span aria-hidden="true">{{ own.picture }}</span
              >&ngsp;
              <bdi>{{ own.text }}</bdi>
            </button>
          }
        </div>
        @if (problem(); as p) {
          <p class="problem" role="alert">
            {{
              p === 'too-soon' && target === 'team'
                ? t.tooSoonAll
                : t.problems[p]
            }}
          </p>
        }
        @if (writing()) {
          <ga-nudge-words-form
            prefix="nudge-dialog"
            [focused]="true"
            (added)="added($event)"
          />
        } @else {
          <button
            ahButton="ghost"
            class="write"
            type="button"
            (click)="writing.set(true)"
          >
            {{ i18n.t().words.write }}
          </button>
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

    .kinds button {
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

    .kinds bdi {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }

    .problem {
      color: var(--color-danger-default);
    }
  `,
})
export class NudgeDialog {
  protected readonly i18n = inject(TeammatesI18n);
  protected readonly store = inject(TeammatesStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly kinds = NUDGE_KINDS;
  protected readonly pictures = NUDGE_PICTURES;

  /** Who to nudge; null when it is closed. */
  readonly to = model<NudgeTarget | null>(null);
  /** It went: what to tell the person who sent it. */
  readonly sent = output<string>();

  protected readonly problem = signal<NudgeProblem | null>(null);
  protected readonly writing = signal(false);
  protected readonly name = computed(() => {
    const to = this.to();
    return isolate(to && to !== 'team' ? to.fullName : '');
  });
  protected readonly everyone = computed(() =>
    this.i18n.names(this.store.reachable().map((t) => t.fullName)),
  );
  /** Who won't hear a nudge to everyone, or nothing. */
  protected readonly quiet = computed(() => {
    const names = this.i18n.names(
      this.store
        .reachable()
        .filter((t) => !t.hears)
        .map((t) => t.fullName),
    );
    return names && this.i18n.t().nudge.quietAll(names);
  });

  protected closed(open: boolean): void {
    if (open) return;
    this.problem.set(null);
    this.writing.set(false);
    this.to.set(null);
  }

  /** It is in the list: the next tap can send it. */
  protected added(id: string): void {
    this.writing.set(false);
    afterNextRender(
      () =>
        [
          ...this.host.nativeElement.querySelectorAll<HTMLElement>(
            '[data-words]',
          ),
        ]
          .find((button) => button.dataset['words'] === id)
          ?.focus(),
      { injector: this.injector },
    );
  }

  protected async send(
    to: NudgeTarget,
    say: NudgeKind | NudgeWords,
  ): Promise<void> {
    this.problem.set(null);
    const done =
      to === 'team'
        ? await this.store.nudgeTeam(say)
        : await this.store.nudge(to.id, say);
    if (typeof done === 'string') {
      this.problem.set(done);
      return;
    }
    const t = this.i18n.t().nudge;
    if (to === 'team') {
      this.sent.emit([t.sentAll, this.quiet()].filter(Boolean).join(' '));
    } else {
      const name = isolate(to.fullName);
      this.sent.emit(done?.hears ? t.sent(name) : t.sentQuiet(name));
    }
    this.closed(false);
  }
}
