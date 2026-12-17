import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { AhBadge, AhButton, AhFoldSection } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { type ChapterId, minutesFor } from './gabes-wizard';
import { TOUR_TEXT } from './tour-text';
import { TourVideoFiles } from './tour-video-files';
import { TOUR_VIDEOS } from './tour-videos';
import { WizardService } from './wizard.service';

/**
 * The wizard's start page (`/tour`): the whole tour in one go, or the
 * parts someone picks. Each part says how long it is and whether it's
 * been seen on this phone. Only the parts for this person's role show.
 */
@Component({
  selector: 'ga-tour-screen',
  imports: [AhFoldSection, AhBadge, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tour-screen.html',
  styleUrls: ['../inputs/inputs.scss', './tour-screen.scss'],
})
export class TourScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly wizard = inject(WizardService);

  /** Chosen parts; starts with the ones not seen yet. */
  protected readonly chosen = signal<ReadonlySet<ChapterId>>(this.unseen());
  protected readonly message = signal('');
  private readonly files = inject(TourVideoFiles);
  /** The part whose video is open, if any. */
  protected readonly watching = signal<ChapterId | null>(null);
  /** The open part's video, playable from memory once fetched. */
  protected readonly watchUrl = signal<string | null>(null);
  protected readonly watchFailed = signal(false);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('player');
  protected readonly problem = signal('');

  /** The parts' names and descriptions, in the reader's language. */
  protected readonly parts = computed(
    () => TOUR_TEXT[this.i18n.lang()].chapters,
  );

  protected readonly allSteps = computed(() => this.wizard.stepCount());

  protected readonly chosenSteps = computed(() =>
    this.wizard.stepCount([...this.chosen()]),
  );

  /** This part's demo video in the reader's language, if recorded. */
  protected videoOf(id: ChapterId): string | null {
    return TOUR_VIDEOS[this.i18n.lang()]?.[id]?.src ?? null;
  }

  protected watch(id: ChapterId): void {
    this.watching.set(id);
    this.watchUrl.set(null);
    this.watchFailed.set(false);
    const src = this.videoOf(id);
    if (src) {
      this.files.url(src).then(
        (url) => {
          if (this.watching() === id) this.watchUrl.set(url);
        },
        () => {
          if (this.watching() === id) this.watchFailed.set(true);
        },
      );
    }
    // After the dialog renders its video.
    setTimeout(() => this.dialog()?.nativeElement.showModal());
  }

  /** Skips the first seconds, where the app is still opening. */
  protected skipIntro(video: HTMLVideoElement): void {
    if (video.currentTime < 2) video.currentTime = 2;
  }

  protected stopWatching(): void {
    this.dialog()?.nativeElement.close();
    this.watching.set(null);
  }

  protected minutes(steps: number): string {
    return this.i18n.num(minutesFor(steps));
  }

  protected toggle(id: ChapterId, on: boolean): void {
    this.problem.set('');
    this.chosen.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected chooseAll(): void {
    this.chosen.set(new Set(this.wizard.chapters().map((c) => c.id)));
  }

  protected chooseNone(): void {
    this.chosen.set(new Set());
  }

  protected chooseUnseen(): void {
    this.chosen.set(this.unseen());
  }

  protected startAll(opener: HTMLElement): void {
    this.message.set('');
    this.wizard.start(undefined, opener);
  }

  protected startChosen(opener: HTMLElement): void {
    this.message.set('');
    if (this.chosen().size === 0) {
      this.problem.set(this.i18n.t().tour.noneChosen);
      return;
    }
    this.wizard.start([...this.chosen()], opener);
  }

  protected reset(): void {
    this.wizard.reset();
    this.chooseUnseen();
    this.message.set(this.i18n.t().tour.resetDone);
  }

  private unseen(): Set<ChapterId> {
    const done = this.wizard.done();
    return new Set(
      this.wizard
        .chapters()
        .map((c) => c.id)
        .filter((id) => !done.has(id)),
    );
  }
}
