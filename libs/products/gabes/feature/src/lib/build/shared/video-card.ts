import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { type Lang } from '@ah/products/gabes/domain';
import {
  type Tutorial,
  youtubeEmbedUrl,
  youtubeWatchUrl,
} from '@ah/products/gabes/domain/howto';
import { BuildI18n } from '../build-i18n';

/** Each language by its own name, the same whatever the reader's. */
export const LANG_NAMES: Readonly<Record<Lang, string>> = {
  ar: 'العربية',
  fr: 'Français',
  en: 'English',
};

/**
 * One video how-to (ADR-0037). Nothing is loaded from YouTube until the
 * play button is pressed: then the privacy-enhanced player opens in place.
 * With no signal it says so instead.
 */
@Component({
  selector: 'ga-video',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let h = i18n.t().howto;
    @let v = video();
    <article class="video">
      @if (src(); as url) {
        <div class="frame">
          <iframe
            [src]="url"
            [title]="v.title"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
          ></iframe>
        </div>
      } @else {
        <button
          type="button"
          class="poster"
          [attr.data-topic]="v.topic"
          [attr.aria-label]="
            h.play + ': ' + v.title + ' · ' + langNames[v.lang]
          "
          (click)="play()"
        >
          <span class="disc" aria-hidden="true">▶</span>
          <span class="lang" [attr.lang]="v.lang">{{ langNames[v.lang] }}</span>
        </button>
      }
      <div class="meta">
        <strong [attr.lang]="v.lang" dir="auto">{{ v.title }}</strong>
        <span class="muted small" dir="auto">{{ h.by(v.channel) }}</span>
        @if (offline()) {
          <span class="small problem" role="status">{{ h.offline }}</span>
        }
        <a
          class="small ah-text-link"
          [href]="watch()"
          target="_blank"
          rel="noopener noreferrer"
          >{{ h.openOnYoutube }}</a
        >
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
    }
    .video {
      display: grid;
      gap: var(--space-2);
      block-size: 100%;
      padding: var(--space-2);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-raised);
    }
    .frame,
    .poster {
      aspect-ratio: 16 / 9;
      inline-size: 100%;
      border-radius: var(--radius-sm);
      overflow: hidden;
    }
    iframe {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      border: 0;
    }
    .poster {
      position: relative;
      display: grid;
      place-items: center;
      border: 0;
      background:
        repeating-linear-gradient(
          135deg,
          transparent 0 14px,
          color-mix(in srgb, var(--color-accent-default) 10%, transparent) 14px
            28px
        ),
        var(--color-accent-subtle);
      color: var(--color-text-default);
      cursor: pointer;
      font: inherit;
    }
    .poster[data-topic='height'],
    .poster[data-topic='rescue'],
    .poster[data-topic='knots'] {
      background-color: var(--color-warning-subtle);
    }
    .disc {
      display: grid;
      place-items: center;
      inline-size: 3.5rem;
      block-size: 3.5rem;
      padding-inline-start: 0.2rem;
      border-radius: 50%;
      background: var(--color-accent-solid);
      color: var(--color-accent-on-solid);
      font-size: var(--font-size-500);
      box-shadow: var(--shadow-raised);
    }
    .poster:hover .disc,
    .poster:focus-visible .disc {
      scale: 1.08;
    }
    .lang {
      position: absolute;
      inset-block-start: var(--space-2);
      inset-inline-start: var(--space-2);
      padding: 0 var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--color-bg-raised);
      font-size: var(--font-size-200);
    }
    .meta {
      display: grid;
      gap: var(--space-1);
      align-content: start;
    }
    .small {
      font-size: var(--font-size-200);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .problem {
      color: var(--color-danger-default);
    }
    /* A phone lists many videos: a small poster beside the title. */
    @media (max-width: 40rem) {
      .video {
        grid-template-columns: 7.5rem minmax(0, 1fr);
        align-items: center;
      }
      .frame {
        grid-column: 1 / -1;
      }
      .disc {
        inline-size: 2.5rem;
        block-size: 2.5rem;
        font-size: var(--font-size-300);
      }
      .lang {
        font-size: var(--font-size-100);
      }
    }
  `,
})
export class VideoCard {
  protected readonly i18n = inject(BuildI18n);
  protected readonly langNames = LANG_NAMES;
  private readonly sanitizer = inject(DomSanitizer);
  readonly video = input.required<Tutorial>();

  private readonly playing = signal(false);
  protected readonly offline = signal(false);

  protected readonly watch = computed(() =>
    youtubeWatchUrl(this.video().youtubeId),
  );
  protected readonly src = computed<SafeResourceUrl | null>(() =>
    this.playing()
      ? // A fixed host and an id checked against [\w-]{11} in the domain.
        this.sanitizer.bypassSecurityTrustResourceUrl(
          youtubeEmbedUrl(this.video().youtubeId),
        )
      : null,
  );

  protected play(): void {
    if (globalThis.navigator?.onLine === false) {
      this.offline.set(true);
      return;
    }
    this.offline.set(false);
    this.playing.set(true);
  }
}
