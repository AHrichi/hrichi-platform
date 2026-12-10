import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import type { Material } from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import {
  type StudyKind,
  StudySession,
  type StudySessionState,
} from './study-session';

/** The view a session's material is studied in. */
export function sessionLink(s: Pick<StudySessionState, 'id' | 'kind'>): string {
  const view =
    s.kind === 'read' ? 'read' : s.kind === 'watch' ? 'watch' : 'study';
  return `/${view}/${s.id}`;
}

const VERB: Record<StudyKind, string> = {
  read: 'Reading',
  watch: 'Watching',
  open: 'Studying',
};

/**
 * The timer beside a book, a video or a link (ADR-0036): the time, Pause,
 * a note for the log, Log, and a way out. When another material is being
 * timed, it says so and lets the learner choose.
 */
@Component({
  selector: 'st-study-panel',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = session.current();
    @let m = material();
    @if (s && s.id === m.id) {
      <div class="row">
        <span class="time st-num" role="timer">
          <span class="ah-visually-hidden">Studied for </span
          >{{ session.shown() }}
        </span>
        @if (session.running()) {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="session.pause()"
          >
            Pause
          </button>
        } @else {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="session.resume()"
          >
            Resume
          </button>
        }
        <button
          ahButton
          size="sm"
          type="button"
          [disabled]="!session.canLog()"
          (click)="session.log()"
        >
          {{ session.canLog() ? 'Log ' + session.hours() + ' h' : 'Log' }}
        </button>
        <button
          class="st-x"
          type="button"
          aria-label="Stop timing, without logging"
          title="Stop timing, without logging"
          (click)="session.discard()"
        >
          ×
        </button>
      </div>
      <label class="note st-small">
        <span class="st-muted">Note for the log</span>
        <input
          type="text"
          maxlength="500"
          [value]="s.note"
          [placeholder]="session.note()"
          (change)="setNote($event)"
        />
      </label>
      @if (!session.running()) {
        <p class="st-small st-muted paused" role="status">Paused.</p>
      }
    } @else if (s) {
      <p class="st-small other">
        Timing
        <a class="st-link" [routerLink]="link(s)">{{ s.title }}</a
        >, {{ session.shown() }}.
      </p>
      <div class="row">
        <button
          ahButton
          size="sm"
          type="button"
          [disabled]="!session.canLog()"
          (click)="logAndStart()"
        >
          Log it and time this
        </button>
        <button
          ahButton="secondary"
          size="sm"
          type="button"
          (click)="discardAndStart()"
        >
          Drop it and time this
        </button>
      </div>
    } @else {
      <button ahButton="secondary" size="sm" type="button" (click)="start()">
        Start timing
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
      justify-items: start;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }

    .time {
      min-inline-size: 4.5ch;
      font-size: var(--font-size-300);
      font-weight: var(--font-weight-semibold);
    }

    .note {
      display: grid;
      gap: var(--space-1);
      inline-size: min(100%, 26rem);

      input {
        min-block-size: var(--control-height-sm);
        padding-inline: var(--space-2);
        border: var(--border-width-hairline) solid var(--color-border-control);
        border-radius: var(--radius-md);
        background: var(--color-bg-canvas);
        color: var(--color-text-default);
        font: inherit;
      }
    }

    .other,
    .paused {
      margin: 0;
    }
  `,
})
export class StudyPanel {
  protected readonly session = inject(StudySession);
  readonly material = input.required<Material>();
  readonly kind = input.required<StudyKind>();
  /** The page the reader shows, for a book. */
  readonly page = input<number | undefined>(undefined);
  protected readonly link = sessionLink;

  protected start(): void {
    this.session.start(this.material(), this.kind(), this.page());
  }

  protected logAndStart(): void {
    if (this.session.log()) this.start();
  }

  protected discardAndStart(): void {
    this.session.discard();
    this.start();
  }

  protected setNote(event: Event): void {
    this.session.setNote((event.target as HTMLInputElement).value);
  }
}

/**
 * The session, from anywhere else in the app: what is being timed, the
 * time, Pause, Log, and the way back to it.
 */
@Component({
  selector: 'st-session-bar',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown(); as s) {
      <div class="bar" role="region" aria-label="Study timer">
        <span
          class="dot"
          [class.on]="session.running()"
          aria-hidden="true"
        ></span>
        <span class="what st-small">
          {{ verb[s.kind] }}
          <a class="st-link" [routerLink]="link(s)">{{ s.title }}</a>
        </span>
        <span class="time st-num" role="timer">{{ session.shown() }}</span>
        @if (session.running()) {
          <button
            ahButton="ghost"
            size="sm"
            type="button"
            (click)="session.pause()"
          >
            Pause
          </button>
        } @else {
          <button
            ahButton="ghost"
            size="sm"
            type="button"
            (click)="session.resume()"
          >
            Resume
          </button>
        }
        <button
          ahButton="secondary"
          size="sm"
          type="button"
          [disabled]="!session.canLog()"
          (click)="session.log()"
        >
          {{ session.canLog() ? 'Log ' + session.hours() + ' h' : 'Log' }}
        </button>
      </div>
    }
  `,
  styles: `
    .bar {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      align-items: center;
      margin-block-end: var(--space-3);
      padding: var(--space-2) var(--space-3);
      border: var(--border-width-hairline) solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
    }

    .dot {
      inline-size: 0.6rem;
      block-size: 0.6rem;
      border-radius: 50%;
      background: var(--color-border-strong);

      &.on {
        background: var(--color-success-default);
      }
    }

    .what {
      flex: 1 1 12rem;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }

    .time {
      font-weight: var(--font-weight-semibold);
    }
  `,
})
export class SessionBar {
  protected readonly session = inject(StudySession);
  private readonly router = inject(Router);
  protected readonly verb = VERB;
  protected readonly link = sessionLink;
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /**
   * The session, except on a material's own view: there the study panel
   * shows it, or offers to switch to that material.
   */
  protected readonly shown = computed(() => {
    const s = this.session.current();
    const here = this.url().split(/[?#]/)[0];
    return s && !/^\/(read|watch|study)\//.test(here) ? s : null;
  });
}

/** The latest study sessions logged on a skill, and the time they add up to. */
@Component({
  selector: 'st-skill-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 class="title">Logged on {{ f.skill(skill()) }}</h3>
    @if (logs().length) {
      <p class="st-small st-muted total">
        {{ f.h(total()) }} h in {{ count() }}
        {{ count() === 1 ? 'session' : 'sessions' }}
      </p>
      <ul class="list">
        @for (log of logs(); track log.id) {
          <li class="st-small">
            <span class="st-tabular day">{{ f.isoWeekday(log.d) }}</span>
            <span class="st-tabular hours">{{ f.h(log.h) }} h</span>
            <span class="note">{{ log.n || '—' }}</span>
          </li>
        }
      </ul>
    } @else {
      <p class="st-small st-muted total">
        Nothing logged on this skill yet. Log this session when you're done.
      </p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
    }

    .title {
      margin: 0;
      font-size: var(--font-size-200);
    }

    .total {
      margin: 0;
    }

    .list {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: grid;
        grid-template-columns: 7rem 4rem minmax(0, 1fr);
        gap: var(--space-2);
      }
    }

    .note {
      overflow-wrap: anywhere;
    }

    @media (width <= 520px) {
      .list li {
        grid-template-columns: auto auto;

        .note {
          grid-column: 1 / -1;
        }
      }
    }
  `,
})
export class SkillLog {
  private readonly store = inject(StudyStore);
  protected readonly f = F;
  readonly skill = input.required<number>();
  private readonly all = computed(() =>
    this.store
      .state()
      .logs.filter((l) => l.s === this.skill())
      .sort((a, b) => b.d.localeCompare(a.d) || b.at - a.at),
  );
  protected readonly logs = computed(() => this.all().slice(0, 5));
  protected readonly count = computed(() => this.all().length);
  protected readonly total = computed(() =>
    this.all().reduce((sum, l) => sum + l.h, 0),
  );
}
