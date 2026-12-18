import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { AhButton, AhModal } from '@ah/ui';
import { StudySession } from './study-session';

/**
 * Leaving a locked session's view (ADR-0038): the router asks here, and
 * the learner answers in a dialog whether to stay or to unlock and go.
 */
@Injectable({ providedIn: 'root' })
export class FocusLock {
  private readonly session = inject(StudySession);
  readonly asking = signal(false);
  private resolve: ((leave: boolean) => void) | null = null;

  /** True to let the navigation go; a promise while the learner decides. */
  leave(): boolean | Promise<boolean> {
    if (!this.session.locked()) return true;
    this.asking.set(true);
    return new Promise((resolve) => {
      this.resolve?.(false);
      this.resolve = resolve;
    });
  }

  answer(leave: boolean): void {
    if (leave) this.session.unlock();
    this.asking.set(false);
    const resolve = this.resolve;
    this.resolve = null;
    resolve?.(leave);
  }
}

/** On the material views: a locked session asks before it is left. */
export const focusLockGuard: CanDeactivateFn<unknown> = () =>
  inject(FocusLock).leave();

/** `ms` as "12 min" or "1 h 5 min". */
export function minutes(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Leaving a locked session: stay, or unlock and go. */
@Component({
  selector: 'st-lock-dialog',
  imports: [AhButton, AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      size="sm"
      title="Leave your focus session?"
      closeLabel="Stay"
      [open]="lock.asking()"
      (closed)="lock.answer(false)"
    >
      <p class="st-small">
        {{ session.current()?.title }} is locked, {{ session.shown() }} in.
        Leaving unlocks it; the time so far stays on the timer.
      </p>
      <div modal-actions class="actions">
        <button ahButton="ghost" type="button" (click)="lock.answer(true)">
          Unlock and leave
        </button>
        <button ahButton type="button" (click)="lock.answer(false)">
          Stay focused
        </button>
      </div>
    </ah-modal>
  `,
  styles: `
    p {
      margin: 0;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: flex-end;
    }
  `,
})
export class LockDialog {
  protected readonly lock = inject(FocusLock);
  protected readonly session = inject(StudySession);
}

/**
 * Back from time away with the timer stopped (ADR-0038): were they
 * studying? The answer keeps the log true to the time studied.
 */
@Component({
  selector: 'st-away-dialog',
  imports: [AhButton, AhModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-modal
      size="sm"
      title="Were you studying?"
      closeLabel="Keep the timer stopped"
      [eyebrow]="session.current()?.title ?? ''"
      [open]="!!away()"
      (closed)="answer('stop')"
    >
      @if (away(); as a) {
        <p class="st-small">
          You left Study Track at {{ a.time }} for {{ a.length }}, and the timer
          stopped there.
          @if (session.locked()) {
            The session is locked, so time away is always asked about.
          }
        </p>
        @if (!session.locked()) {
          <label class="st-check st-small">
            <input
              type="checkbox"
              [checked]="outside()"
              (change)="outside.set(checked($event))"
            />
            <span
              >I'm studying outside the app this session too (a paper book,
              another tab): keep timing when I leave.</span
            >
          </label>
        }
      }
      <div modal-actions class="actions">
        <button ahButton="ghost" type="button" (click)="answer('stop')">
          Keep it stopped
        </button>
        <button ahButton="secondary" type="button" (click)="answer('drop')">
          No, leave it out
        </button>
        <button ahButton type="button" (click)="answer('count')">
          Yes, count {{ away()?.length }}
        </button>
      </div>
    </ah-modal>
  `,
  styles: `
    p {
      margin: 0 0 var(--space-2);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      justify-content: flex-end;
    }
  `,
})
export class AwayDialog {
  protected readonly session = inject(StudySession);
  protected readonly outside = signal(false);
  protected readonly away = computed(() => {
    const a = this.session.away();
    if (!a) return null;
    return {
      time: new Date(a.at).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      length: minutes(a.ms),
    };
  });

  protected answer(answer: 'count' | 'drop' | 'stop'): void {
    if (!this.session.away()) return;
    this.session.answerAway(answer, this.outside());
    this.outside.set(false);
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
