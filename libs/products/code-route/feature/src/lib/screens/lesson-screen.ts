import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  carForLesson,
  LESSONS,
  lessonOf,
  type Lesson,
  seededRandom,
  type Vehicle,
  type World,
} from '@ah/products/code-route/domain';
import { AhButton } from '@ah/ui';
import { DriveReport } from '../drive/drive-report';
import { type Driven, Simulator } from '../drive/simulator';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { CrIcon } from '../ui/icon';

interface Outing {
  readonly lesson: Lesson;
  readonly vehicle: Vehicle;
  readonly world: World;
}

/** One lesson: the drive, then what it showed. */
@Component({
  selector: 'cr-lesson-screen',
  imports: [AhButton, CrIcon, DriveReport, RouterLink, Simulator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lesson-screen.html',
  styleUrls: ['./screen.scss', './lesson-screen.scss'],
})
export class LessonScreen {
  protected readonly i18n = inject(RouteI18n);
  private readonly progress = inject(ProgressStore);
  private readonly router = inject(Router);

  /** From the address. */
  readonly id = input.required<string>();

  private readonly seed = signal(Math.floor(Math.random() * 1e9));
  protected readonly lesson = computed(() => lessonOf(this.id()) ?? LESSONS[0]);
  /** A list of one, so a new drive replaces the whole simulator. */
  protected readonly outings = computed<readonly Outing[]>(() => {
    const lesson = this.lesson();
    const seed = this.seed();
    // An old car's lesson brings its own car, unless yours is old too.
    const chosen = untracked(() => this.progress.vehicle());
    const vehicle = carForLesson(lesson, chosen);
    return [
      { lesson, vehicle, world: lesson.build(vehicle, seededRandom(seed)) },
    ];
  });
  protected readonly driven = linkedSignal<readonly Outing[], Driven | null>({
    source: this.outings,
    computation: () => null,
  });
  protected readonly faults = computed(() =>
    this.outings()[0].vehicle.faults.map((f) => this.i18n.t().faults[f]),
  );
  protected readonly next = computed(() => {
    const at = LESSONS.indexOf(this.lesson());
    return LESSONS[at + 1] ?? null;
  });
  /** The careful driver cannot park. */
  protected readonly canWatch = computed(() => !this.outings()[0].world.bay);

  protected finished(driven: Driven): void {
    this.driven.set(driven);
    globalThis.scrollTo?.({ top: 0 });
    if (driven.watched) return;
    const { decisions } = driven;
    this.progress.addMarks(
      decisions.map(({ skill, right }) => ({ skill, right })),
    );
    this.progress.finishedLesson(
      this.lesson().id,
      decisions.length
        ? decisions.filter((d) => d.right).length / decisions.length
        : null,
    );
  }

  protected again(): void {
    this.seed.set(Math.floor(Math.random() * 1e9));
  }
  protected leave(): void {
    void this.router.navigateByUrl(this.home());
  }
  private home(): string {
    // The app may live under a prefix inside the portfolio.
    return this.router.url.replace(/\/drive\/[^/]*$/, '/drive');
  }
}
