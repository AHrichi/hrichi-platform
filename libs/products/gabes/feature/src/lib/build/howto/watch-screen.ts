import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { Lang } from '@ah/products/gabes/domain';
import {
  AhButton,
  AhFoldSection,
  AhProgressBar,
  AhSegmentedControl,
  type SegmentedOption,
} from '@ah/ui';
import { map } from 'rxjs';
import { LANG_NAMES } from '../shared/video-card';
import { type AppVideo, pictureSrc, videoSrc } from './app-video.model';
import { APP_VIDEO_WORDS } from './app-video-words';
import { APP_VIDEOS, SPOKEN } from './app-videos';
import { AppVideosI18n } from './app-videos-i18n';
import { fetchVideo } from './video-file';

type State =
  | { readonly at: 'idle' | 'offline' | 'failed' }
  | { readonly at: 'loading'; readonly share: number }
  | { readonly at: 'ready'; readonly url: string };

/**
 * One video on the app or the visitors' website. Nothing is fetched until
 * Play is pressed (it says how big it is). It comes in the app's language,
 * or another at a tap, and what it says can be read instead: with no signal,
 * or by whoever can't hear it.
 */
@Component({
  selector: 'ga-watch-screen',
  imports: [
    AhButton,
    AhFoldSection,
    AhProgressBar,
    AhSegmentedControl,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './watch-screen.html',
  styleUrls: ['../build.scss', './watch-screen.scss'],
})
export class WatchScreen {
  protected readonly i18n = inject(AppVideosI18n);
  private readonly route = inject(ActivatedRoute);
  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');
  private readonly player = viewChild<ElementRef<HTMLVideoElement>>('player');

  protected readonly spoken = SPOKEN;
  protected readonly picture = pictureSrc;
  protected readonly languages: readonly SegmentedOption<Lang>[] = (
    ['ar', 'fr', 'en'] as const
  ).map((value) => ({ value, label: LANG_NAMES[value] }));

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('id'))),
    { initialValue: this.route.snapshot.paramMap.get('id') },
  );
  private readonly index = computed(() =>
    APP_VIDEOS.findIndex((v) => v.id === this.id()),
  );
  protected readonly video = computed(() => APP_VIDEOS[this.index()] ?? null);
  protected readonly previous = computed(() => APP_VIDEOS[this.index() - 1]);
  protected readonly next = computed(() => APP_VIDEOS[this.index() + 1]);

  /** The app's language, until another is chosen for the videos. */
  protected readonly lang = linkedSignal<Lang>(() => this.i18n.lang());
  protected readonly state = signal<State>({ at: 'idle' });
  protected readonly reading = signal(false);
  protected readonly said = computed(() => {
    const v = this.video();
    return v ? APP_VIDEO_WORDS[v.id][this.lang()] : [];
  });

  private fetching: AbortController | null = null;

  constructor() {
    // Another video, or another language: this one stops.
    effect(() => {
      this.video();
      this.lang();
      untracked(() => this.stop());
    });
    // The button that was pressed is gone: the player has the keys now.
    effect(() => {
      const player = this.player()?.nativeElement;
      const frame = this.frame()?.nativeElement;
      if (player && frame?.contains(frame.ownerDocument.activeElement)) {
        player.focus({ preventScroll: true });
      }
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected async play(v: AppVideo): Promise<void> {
    if (globalThis.navigator?.onLine === false) {
      this.giveUp('offline');
      return;
    }
    this.stop();
    const fetching = (this.fetching = new AbortController());
    const lang = this.lang();
    this.state.set({ at: 'loading', share: 0 });
    this.frame()?.nativeElement.focus({ preventScroll: true });
    try {
      const file = await fetchVideo(
        videoSrc(v, lang),
        v.bytes[lang],
        fetching.signal,
        (share) => {
          if (!fetching.signal.aborted)
            this.state.set({ at: 'loading', share });
        },
      );
      if (fetching.signal.aborted) return;
      this.state.set({ at: 'ready', url: URL.createObjectURL(file) });
    } catch {
      if (!fetching.signal.aborted) this.giveUp('failed');
    }
  }

  protected cancel(): void {
    this.stop();
    this.frame()?.nativeElement.focus({ preventScroll: true });
  }

  /** This browser can't play it. */
  protected failed(): void {
    this.stop();
    this.giveUp('failed');
  }

  private giveUp(at: 'offline' | 'failed'): void {
    this.state.set({ at });
    this.reading.set(true);
  }

  private stop(): void {
    this.fetching?.abort();
    this.fetching = null;
    const s = this.state();
    if (s.at === 'ready') URL.revokeObjectURL(s.url);
    this.state.set({ at: 'idle' });
  }
}
