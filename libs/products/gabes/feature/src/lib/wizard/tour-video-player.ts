import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { TourService } from '@ah/platform/tour';
import { GabesI18n } from '../i18n/gabes-i18n';
import { chapterOfStep } from './gabes-wizard';
import { TourVideoFiles } from './tour-video-files';
import { TOUR_VIDEOS } from './tour-videos';
import { WizardService } from './wizard.service';

type Corner = 'end-start' | 'end-end' | 'start-end' | 'start-start';
const CORNERS: readonly Corner[] = [
  'end-start',
  'end-end',
  'start-end',
  'start-start',
];

const reducedMotion = () =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * The demo video that floats beside the wizard: while a tour runs, it
 * plays the recorded clip of the step on screen, on a loop, so someone
 * can watch it done and do it themselves. It can be made bigger, moved to
 * another corner or closed for this run; it never takes the focus, and
 * under reduced motion it waits for a tap on Play. Each video is fetched
 * whole and played from memory, so it can jump to the step on any host
 * (`TourVideoFiles`); with no signal and no copy kept offline, the player
 * stands aside and the tour goes on without it.
 */
@Component({
  selector: 'ga-tour-video-player',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tour-video-player.html',
  styleUrl: './tour-video-player.scss',
})
export class TourVideoPlayer {
  protected readonly i18n = inject(GabesI18n);
  private readonly wizard = inject(WizardService);
  private readonly tour = inject(TourService);
  private readonly files = inject(TourVideoFiles);
  private readonly layer = viewChild<ElementRef<HTMLElement>>('layer');
  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('video');

  protected readonly big = signal(false);
  protected readonly corner = signal<Corner>('end-start');
  protected readonly playing = signal(false);
  /** Closed for the tour running now; back for the next one. */
  private readonly closed = signal(false);
  /** The playable copy of the current chapter's video, once fetched. */
  private readonly file = signal<{ src: string; url: string } | null>(null);

  /** The current step's chapter video and clip, in the reader's language. */
  protected readonly clip = computed(() => {
    const step = this.wizard.current();
    if (!step) return null;
    const chapter = chapterOfStep(step);
    const video = chapter ? TOUR_VIDEOS[this.i18n.lang()]?.[chapter] : null;
    const times = video?.steps[step];
    return video && times
      ? { src: video.src, start: times[0], end: times[1] }
      : null;
  });

  protected readonly visible = computed(
    () => this.clip() !== null && !this.closed(),
  );

  /** The URL to play, when the current chapter's video is ready. */
  protected readonly url = computed(() => {
    const src = this.clip()?.src;
    const file = this.file();
    return src && file?.src === src ? file.url : null;
  });

  constructor() {
    // Fetches the chapter's video once it is wanted.
    effect(() => {
      const src = this.visible() ? this.clip()?.src : undefined;
      if (!src || untracked(this.file)?.src === src) return;
      this.files.url(src).then(
        (url) => {
          if (this.clip()?.src === src) this.file.set({ src, url });
        },
        () => this.close(),
      );
    });
    // A new tour brings the player back.
    effect(() => {
      if (!this.tour.active()) untracked(() => this.closed.set(false));
    });
    // Above the tour's layer (both are in the top layer; the later wins).
    effect(() => {
      const clip = this.clip();
      const visible = this.visible() && this.url() !== null;
      const layer = this.layer()?.nativeElement;
      if (!layer) return;
      setTimeout(() => {
        try {
          if (layer.matches(':popover-open')) layer.hidePopover();
          if (visible) layer.showPopover();
        } catch {
          // No popover support: it shows in the page instead.
        }
        if (visible && clip) this.seek(clip.start);
      });
    });
  }

  protected toggleSize(): void {
    this.big.update((b) => !b);
  }

  protected move(): void {
    const i = CORNERS.indexOf(this.corner());
    this.corner.set(CORNERS[(i + 1) % CORNERS.length] as Corner);
  }

  protected close(): void {
    this.videoRef()?.nativeElement.pause();
    this.closed.set(true);
  }

  protected togglePlay(): void {
    const video = this.videoRef()?.nativeElement;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }

  /** A video that just appeared starts at its step, not at the top. */
  protected onLoaded(): void {
    const clip = this.clip();
    if (clip) this.seek(clip.start);
  }

  /** Loops the step's clip. */
  protected onTime(): void {
    const video = this.videoRef()?.nativeElement;
    const clip = this.clip();
    if (video && clip && video.currentTime >= clip.end) {
      video.currentTime = clip.start;
    }
  }

  protected onPlay(playing: boolean): void {
    this.playing.set(playing);
  }

  private seek(start: number): void {
    const video = this.videoRef()?.nativeElement;
    if (!video) return;
    const go = () => {
      video.currentTime = start;
      if (!reducedMotion()) void video.play().catch(() => undefined);
    };
    if (video.readyState >= 1) go();
    else video.addEventListener('loadedmetadata', go, { once: true });
  }
}
