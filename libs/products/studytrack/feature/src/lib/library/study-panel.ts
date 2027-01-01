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
import { FOCUS_MODES, type FocusMode } from './focus';
import {
  type StudyKind,
  StudySession,
  type StudySessionState,
} from './study-session';

/** The view a session's material is studied in. */
export function sessionLink(s: Pick<StudySessionState, 'id' | 'kind'>): string {
  return `/${s.kind === 'open' ? 'study' : s.kind}/${s.id}`;
}

const VERB: Record<StudyKind, string> = {
  read: 'Reading',
  watch: 'Watching',
  site: 'Studying',
  open: 'Studying',
};

/**
 * What a break is for, said once when it starts and once when it ends: a
 * polite live region, so the second-by-second countdown isn't read out.
 */
@Component({
  selector: 'st-break-note',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="st-small note" role="status">
      @if (session.breakOver()) {
        Break over. Start the next block when you're back.
      } @else if (session.onBreak()) {
        Block done: take a break. Stand up, drink some water, look away from
        screens. The timer waits.
      }
    </p>
  `,
  styles: `
    .note {
      margin: 0;

      &:empty {
        display: none;
      }
    }
  `,
})
export class BreakNote {
  protected readonly session = inject(StudySession);
}

/** The focus mode, where the block stands, and the chime (ADR-0038). */
@Component({
  selector: 'st-focus-line',
  imports: [BreakNote],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="line">
      <label class="pick st-small">
        <span class="st-muted">Focus</span>
        <select (change)="pick($event)" [attr.aria-describedby]="hintId">
          @for (mode of modes; track mode.id) {
            <option [value]="mode.id" [selected]="mode.id === session.mode()">
              {{ mode.name }}
            </option>
          }
        </select>
      </label>
      @if (session.focusLine(); as line) {
        <span class="where st-small st-num" [class.rest]="session.onBreak()">{{
          line
        }}</span>
      }
      <label class="st-check chime st-small">
        <input
          type="checkbox"
          [checked]="session.sound()"
          (change)="setSound($event)"
        />
        <span>Chime</span>
      </label>
    </div>
    <p class="st-small st-muted hint" [id]="hintId">
      {{ session.spec().hint }}
    </p>
    <st-break-note />
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-1);
    }

    .line {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;
    }

    .pick {
      display: flex;
      gap: var(--space-2);
      align-items: center;

      select {
        min-block-size: var(--control-height-sm);
        padding-inline: var(--space-2);
        border: var(--border-width-hairline) solid var(--color-border-control);
        border-radius: var(--radius-md);
        background: var(--color-bg-canvas);
        color: var(--color-text-default);
        font: inherit;
      }
    }

    .where {
      font-weight: var(--font-weight-semibold);

      &.rest {
        color: var(--color-text-default);
      }
    }

    .chime {
      padding-block: 0;
    }

    .hint {
      margin: 0;
    }
  `,
})
export class FocusLine {
  protected readonly session = inject(StudySession);
  protected readonly modes = FOCUS_MODES;
  protected readonly hintId = `st-focus-hint-${++focusLines}`;

  protected pick(event: Event): void {
    this.session.setMode(
      (event.target as HTMLSelectElement).value as FocusMode,
    );
  }

  protected setSound(event: Event): void {
    this.session.setSound((event.target as HTMLInputElement).checked);
  }
}

let focusLines = 0;

/**
 * The timer beside a book, a video or a link (ADR-0036): the time, Pause,
 * a note for the log, Log, and a way out. When another material is being
 * timed, it says so and lets the learner choose.
 */
@Component({
  selector: 'st-study-panel',
  imports: [AhButton, RouterLink, FocusLine],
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
        @if (session.onBreak()) {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="session.resume()"
          >
            {{
              session.breakOver() ? 'Start the next block' : 'Skip the break'
            }}
          </button>
        } @else if (session.running()) {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="session.pause()"
          >
            Pause
          </button>
          <button
            ahButton="ghost"
            size="sm"
            type="button"
            (click)="session.takeBreak()"
          >
            Take a break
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
        <span class="end">
          <button
            ahButton
            size="sm"
            type="button"
            [disabled]="!session.canLog()"
            (click)="session.wrapUp()"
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
        </span>
      </div>
      <st-focus-line />
      <div class="lockline">
        <label class="st-check st-small">
          <input
            type="checkbox"
            [checked]="session.outside()"
            [disabled]="session.locked()"
            (change)="setOutside($event)"
          />
          <span>Keep timing when I leave the app</span>
        </label>
        @if (session.locked()) {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="session.unlock()"
          >
            Unlock
          </button>
        } @else {
          <button
            ahButton="secondary"
            size="sm"
            type="button"
            (click)="session.lock()"
          >
            Lock focus
          </button>
        }
      </div>
      <p class="st-small st-muted lockhint">
        @if (session.locked()) {
          Locked: full screen, leaving this view asks first, and time away is
          asked about. A web page can't block other apps: on Android, pin this
          screen (Settings › Security › App pinning) to stay in it.
        } @else if (session.outside()) {
          Leaving Study Track won't stop the timer: for a paper book or another
          tab.
        } @else {
          Leave Study Track for more than a minute and the timer stops there;
          you're asked on return.
        }
      </p>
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
      @if (!session.running() && !session.onBreak()) {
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

    /* Beside a site or a book the row wraps: both ways to end it, together. */
    .end {
      display: inline-flex;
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
    .paused,
    .lockhint {
      margin: 0;
    }

    .lockline {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;

      .st-check {
        padding-block: 0;
      }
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

  protected setOutside(event: Event): void {
    this.session.setOutside((event.target as HTMLInputElement).checked);
  }
}

/**
 * The session, from anywhere else in the app: what is being timed, the
 * time, Pause, Log, and the way back to it.
 */
@Component({
  selector: 'st-session-bar',
  imports: [AhButton, RouterLink, BreakNote],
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
        @if (session.focusLine(); as line) {
          <span
            class="focus st-small st-num"
            [class.rest]="session.onBreak()"
            >{{ line }}</span
          >
        }
        @if (session.onBreak()) {
          <button
            ahButton="ghost"
            size="sm"
            type="button"
            (click)="session.resume()"
          >
            {{ session.breakOver() ? 'Next block' : 'Skip break' }}
          </button>
        } @else if (session.running()) {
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
          (click)="session.wrapUp()"
        >
          {{ session.canLog() ? 'Log ' + session.hours() + ' h' : 'Log' }}
        </button>
      </div>
      <st-break-note />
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

    .focus {
      color: var(--color-text-muted);

      &.rest {
        color: var(--color-text-default);
        font-weight: var(--font-weight-semibold);
      }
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
   * shows it, or offers to switch to that material. StudyLM's view has it
   * in its bar.
   */
  protected readonly shown = computed(() => {
    const s = this.session.current();
    const here = this.url().split(/[?#]/)[0];
    return s && !/^\/(read|watch|site|study|studylm)\//.test(here) ? s : null;
  });
}

/** The latest study sessions logged on a skill, and the time they add up to. */
@Component({
  selector: 'st-skill-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 class="title">Logged on {{ f.skill(skill(), store.state()) }}</h3>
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
  protected readonly store = inject(StudyStore);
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
