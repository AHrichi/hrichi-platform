import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  APPLICATION_STATUSES,
  type Channel,
  CHANNELS,
  followUpMessage,
  isoDay,
  jobHistory,
  jobTask,
  jobTextKey,
  type JobTrack,
  type MessageLanguage,
  plural,
} from '@ah/products/studytrack/domain';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { FoldCard } from '../ui/fold-card';
import {
  DAY_LABEL,
  type JobAction,
  LATER,
  MOMENTS,
  taskWords,
  TEXTS,
  when,
} from './job-copy';
import { JobCv } from './job-cv';
import { JobPapers, type OpenPaper } from './job-papers';
import { noteTask } from './job-tasks';
import { JobTextField } from './job-text';

const NO_TRACK: JobTrack = {};

/**
 * One application (ADR-0063): what it asks for next, what was sent (the
 * letter, the answers, the CV), the ad, and what happened so far.
 */
@Component({
  selector: 'st-job',
  imports: [
    AhButton,
    AhSegmentedControl,
    FoldCard,
    JobCv,
    JobPapers,
    JobTextField,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-screen.html',
  styles: `
    .back {
      margin: 0 0 var(--space-2);
      font-size: var(--font-size-200);
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-4);
      align-items: start;
      margin-block-end: var(--space-4);

      .st-grow {
        flex-basis: 14rem;
        overflow-wrap: anywhere;
      }
    }

    .st-sub {
      margin-block-end: var(--space-2);
    }

    .stage {
      inline-size: 12rem;
    }

    .next {
      border-inline-start: 0.25rem solid var(--c);
    }

    .now {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: center;

      .st-grow {
        flex-basis: 14rem;
      }

      p {
        margin: 0;
        text-wrap: pretty;
      }
    }

    .day {
      align-items: end;
      margin-block-start: var(--space-3);
    }

    .message {
      margin-block-start: var(--space-3);

      summary {
        min-block-size: var(--control-height-sm);
        color: var(--color-accent-default);
        font-size: var(--font-size-200);
        cursor: pointer;
      }
    }

    .words {
      max-inline-size: 65ch;
      margin: var(--space-3) 0;
      white-space: pre-line;
    }

    .open {
      margin: 0;
    }

    .history {
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-1) var(--space-2);
        align-items: center;
        min-block-size: var(--control-height-md);
        padding-block: var(--space-1);
        border-block-start: var(--border-width-hairline) solid
          var(--color-border-default);

        &:first-child {
          border-block-start: 0;
        }
      }

      .what {
        flex: 1 1 8rem;
        font-size: var(--font-size-200);
      }

      input {
        min-block-size: var(--control-height-sm);
        padding-inline: var(--space-2);
        border: var(--border-width-hairline) solid var(--color-border-control);
        border-radius: var(--radius-md);
        background: var(--color-bg-canvas);
        color: var(--color-text-default);
        font: inherit;
        font-size: var(--font-size-200);
      }
    }
  `,
})
export class JobScreen {
  protected readonly store = inject(StudyStore);
  protected readonly actions = inject(StudyActions);
  private readonly router = inject(Router);
  /** The application's id, from the address. */
  readonly id = input.required<string>();

  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly channels = Object.entries(CHANNELS) as [Channel, string][];
  protected readonly languages = [
    { value: 'fr', label: 'Français' },
    { value: 'en', label: 'English' },
  ] as const;
  protected readonly language = signal<MessageLanguage>('fr');
  /** The CV or the letter, open to read. */
  protected readonly paper = signal<OpenPaper | null>(null);

  private readonly app = computed(
    () => this.store.state().apps.find((a) => a.id === this.id()) ?? null,
  );
  protected readonly view = computed(() => {
    const state = this.store.state();
    const app = this.app();
    if (!app) return null;
    return {
      app,
      track: state.jobs[app.id] ?? NO_TRACK,
      sub: [app.role, CHANNELS[app.ch]].filter(Boolean).join(' · '),
      texts: TEXTS.map((t) => {
        const words = state.jt[jobTextKey(app.id, t.kind)]?.trim();
        return {
          ...t,
          summary: words ? plural(words.split(/\s+/).length, 'word') : 'Empty',
        };
      }),
      history: jobHistory(state, app).map((m) => ({
        ...m,
        key: `${m.kind}-${m.index}`,
        what: MOMENTS[m.kind],
      })),
    };
  });

  private readonly task = computed(() => {
    const app = this.app();
    return app && jobTask(this.store.state(), app, this.store.today());
  });
  protected readonly next = computed(() => {
    const task = this.task();
    if (!task) return null;
    const today = this.store.today();
    const { step, due } = task;
    const words = taskWords(task, today);
    return {
      ...words,
      text:
        due > today && step !== 'interview' && step !== 'decide'
          ? `${LATER[step]} ${when(due, today)}.`
          : words.text,
      // A set-date task has no day yet: today would look like one.
      day: step === 'set-date' ? '' : isoDay(due),
      dayLabel: DAY_LABEL[step],
      moved: !!this.view()?.track.nx,
    };
  });
  protected readonly message = computed(() => {
    const task = this.task();
    return task && ['write', 'thank'].includes(task.step)
      ? followUpMessage(task, this.language())
      : null;
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected note(kind: JobAction): void {
    noteTask(this.actions, this.id(), kind);
  }

  protected changeStatus(event: Event): void {
    const value = this.value(event);
    const status = APPLICATION_STATUSES.find((s) => s.id === value);
    if (status) this.actions.setApplicationStatus(this.id(), status.id);
  }

  protected setChannel(event: Event): void {
    const value = this.value(event);
    if (value in CHANNELS) {
      this.actions.changeApplication(this.id(), { ch: value as Channel });
    }
  }

  /** An empty name is refused, and the field shows the one that stays. */
  protected rename(event: Event): void {
    this.actions.changeApplication(this.id(), { co: this.value(event) });
    (event.target as HTMLInputElement).value = this.app()?.co ?? '';
  }

  protected async copyMessage(words: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(words);
      this.store.say('Message copied');
    } catch {
      this.store.say('Copy was blocked: select the text and copy it');
    }
  }

  protected remove(): void {
    this.actions.deleteApplication(this.id());
    void this.router.navigate(['/jobs']);
  }
}
