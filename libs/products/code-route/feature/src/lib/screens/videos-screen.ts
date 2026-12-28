import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  MOCK_EXAMS,
  SHEET_CHOICES,
  SHEET_QUESTIONS,
  VIDEO_LESSONS,
} from '@ah/products/code-route/domain';
import { AhButton, AhSelect, AhSwitch } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { type AnswerSheet, ProgressStore } from '../state/progress-store';
import { CrIcon } from '../ui/icon';

/** Filmed exams, played here, with a sheet to answer on beside them. */
@Component({
  selector: 'cr-videos-screen',
  imports: [AhButton, AhSelect, AhSwitch, CrIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './videos-screen.html',
  styleUrls: ['./screen.scss', './videos-screen.scss'],
})
export class VideosScreen {
  protected readonly i18n = inject(RouteI18n);
  private readonly progress = inject(ProgressStore);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly choices = SHEET_CHOICES;
  protected readonly questions = Array.from(
    { length: SHEET_QUESTIONS },
    (_, i) => i + 1,
  );
  protected readonly films = computed(() => [
    ...MOCK_EXAMS.map((e) => ({ value: e.id, label: e.title })),
    ...VIDEO_LESSONS.map((l) => ({ value: l.id, label: l.title })),
  ]);
  protected readonly chosen = signal<string | null>(MOCK_EXAMS[0].id);
  protected readonly exam = computed(
    () => MOCK_EXAMS.find((e) => e.id === this.chosen()) ?? null,
  );
  private readonly lesson = computed(
    () => VIDEO_LESSONS.find((l) => l.id === this.chosen()) ?? null,
  );
  protected readonly correcting = linkedSignal<unknown, boolean>({
    source: this.chosen,
    computation: () => false,
  });
  private readonly video = computed(() => {
    const exam = this.exam();
    return (
      (this.correcting() ? exam?.correction : exam?.video) ??
      this.lesson()?.video ??
      null
    );
  });
  /** Nothing is asked of YouTube before the learner presses play. */
  private readonly playing = signal<string | null>(null);
  protected readonly player = computed<SafeResourceUrl | null>(() => {
    const id = this.video();
    // The ids are the course's own, never typed: checked all the same.
    if (!id || id !== this.playing() || !/^[\w-]{11}$/.test(id)) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
    );
  });
  protected readonly title = computed(
    () => this.exam()?.title ?? this.lesson()?.title ?? '',
  );

  protected readonly marking = signal(false);
  protected readonly sheet = computed<AnswerSheet>(() =>
    this.progress.sheet(this.chosen() ?? ''),
  );
  protected readonly answered = computed(
    () => Object.keys(this.sheet().answers).length,
  );

  protected play(): void {
    this.playing.set(this.video());
  }
  protected answer(question: number, choice: number): void {
    const { answers, wrong } = this.sheet();
    this.save({ answers: { ...answers, [question]: choice }, wrong });
  }
  protected toggleWrong(question: number): void {
    const { answers, wrong } = this.sheet();
    this.save({
      answers,
      wrong: wrong.includes(question)
        ? wrong.filter((q) => q !== question)
        : [...wrong, question],
    });
  }
  protected clear(): void {
    this.save({ answers: {}, wrong: [] });
  }
  private save(sheet: AnswerSheet): void {
    const id = this.chosen();
    if (id) this.progress.setSheet(id, sheet);
  }
}
