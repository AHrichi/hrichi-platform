import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';

/** Under a minute isn't worth a session. */
const MIN_MS = 60_000;

/** Hours to log for `ms` of study: to the nearest 0.05 h, three minutes. */
export function hoursFor(ms: number): number {
  return Math.max(0.05, Math.round(ms / 180_000) / 20);
}

/** `ms` as `m:ss`, or `h:mm:ss` past an hour. */
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/**
 * The study timer beside a book or a video (ADR-0036). It starts when the
 * view opens; Log turns the time into a study session for the material's
 * skill, through StudyActions and so StudyStore.commit.
 */
@Component({
  selector: 'st-study-timer',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="time st-num" role="timer" aria-live="off">
      <span class="ah-visually-hidden">Studied for </span>{{ shown() }}
    </span>
    <button ahButton="secondary" size="sm" type="button" (click)="toggle()">
      {{ running() ? 'Pause' : 'Resume' }}
    </button>
    <button
      ahButton
      size="sm"
      type="button"
      [disabled]="elapsed() < min"
      (click)="log()"
    >
      Log {{ elapsed() < min ? '' : hours() + ' h' }}
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }

    .time {
      min-inline-size: 4.5ch;
      font-size: var(--font-size-300);
      font-weight: var(--font-weight-semibold);
    }
  `,
})
export class StudyTimer {
  private readonly actions = inject(StudyActions);
  private readonly store = inject(StudyStore);
  /** The skill the time counts for. */
  readonly skill = input.required<number>();
  /** The session's note, worked out when Log is pressed. */
  readonly note = input.required<() => string>();

  protected readonly min = MIN_MS;
  private readonly banked = signal(0);
  private readonly since = signal<number | null>(Date.now());
  private readonly now = signal(Date.now());
  protected readonly running = computed(() => this.since() !== null);
  protected readonly elapsed = computed(() => {
    const since = this.since();
    return this.banked() + (since === null ? 0 : this.now() - since);
  });
  protected readonly shown = computed(() => clock(this.elapsed()));
  protected readonly hours = computed(() => hoursFor(this.elapsed()));

  constructor() {
    const tick = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
  }

  protected toggle(): void {
    const since = this.since();
    const now = Date.now();
    this.now.set(now);
    if (since === null) {
      this.since.set(now);
    } else {
      this.banked.update((b) => b + now - since);
      this.since.set(null);
    }
  }

  protected log(): void {
    this.now.set(Date.now());
    const logged = this.actions.logSession({
      skill: this.skill(),
      hours: this.hours(),
      day: this.store.model().todayIso,
      note: this.note()(),
      finishes: false,
    });
    if (!logged) return;
    this.banked.set(0);
    this.since.set(this.running() ? Date.now() : null);
  }
}
