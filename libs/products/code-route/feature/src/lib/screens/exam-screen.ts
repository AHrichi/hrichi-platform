import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  CHAPTERS,
  EXAM_AIM,
  EXAM_SECONDS_EACH,
  seededRandom,
  SURVIVAL_SECONDS,
} from '@ah/products/code-route/domain';
import { AhButton, AhEmptyState, AhProgressBar } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ExamRun, RUN_KINDS, type RunKind } from '../state/exam-run';
import { ProgressStore } from '../state/progress-store';
import { CrIcon } from '../ui/icon';
import { SignPicture } from '../ui/sign-picture';

/** One question at a time, in any of the kinds of test. */
@Component({
  selector: 'cr-exam-screen',
  imports: [
    AhButton,
    AhEmptyState,
    AhProgressBar,
    CrIcon,
    RouterLink,
    SignPicture,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './exam-screen.html',
  styleUrls: ['./screen.scss', './exam-screen.scss'],
})
export class ExamScreen {
  protected readonly i18n = inject(RouteI18n);
  private readonly progress = inject(ProgressStore);

  /** From the address: the kind of test, and a chapter to stay in. */
  readonly kind = input.required<string>();
  readonly chapter = input<string>();

  private readonly turn = signal(0);
  protected readonly run = computed(() => {
    this.turn();
    const kind: RunKind =
      RUN_KINDS.find((k) => k === this.kind()) ?? 'practice';
    const chapter = CHAPTERS.find((c) => c.id === this.chapter())?.id ?? null;
    return untracked(
      () =>
        new ExamRun(
          kind,
          seededRandom(Math.floor(Math.random() * 1e9)),
          {
            answered: (question, right) =>
              this.progress.answered(question.id, right),
            done: (result) => this.progress.finishedExam(result),
          },
          chapter,
          this.progress.mistakes(),
        ),
    );
  });
  protected readonly title = computed(() => {
    const t = this.i18n.t().practice;
    return {
      practice: t.practise,
      exam: t.exam,
      survival: t.survival,
      mistakes: t.mistakes,
    }[this.run().kind];
  });
  protected readonly most = computed(() =>
    this.run().kind === 'survival' ? SURVIVAL_SECONDS : EXAM_SECONDS_EACH,
  );
  protected readonly passed = computed(
    () => this.run().right() / Math.max(1, this.run().total()) >= EXAM_AIM,
  );
  protected readonly review = computed(() => {
    const run = this.run();
    return run.answers().map((answer, i) => ({
      question: run.questions[i],
      answer,
      right: answer === run.questions[i].answer,
    }));
  });

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly nextButton =
    viewChild<ElementRef<HTMLButtonElement>>('nextButton');

  constructor() {
    let last = performance.now();
    const clock = setInterval(() => {
      const now = performance.now();
      // A page put aside doesn't cost the time it was away.
      if (!document.hidden) this.run().tick(Math.min(1, (now - last) / 1000));
      last = now;
    }, 250);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
    // The reading order starts again at each question and at the result.
    let asked: unknown = null;
    effect(() => {
      const run = this.run();
      const now = run.done() ? 'done' : run.question();
      const given = run.given();
      if (given !== null) this.nextButton()?.nativeElement.focus();
      else if (asked && now !== asked) this.heading()?.nativeElement.focus();
      asked = now;
    });
  }

  protected again(): void {
    this.turn.update((n) => n + 1);
  }
}
