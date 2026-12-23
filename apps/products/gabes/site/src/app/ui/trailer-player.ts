import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import {
  type Lang,
  type ScreeningTrailer,
  youtubeEmbed,
} from '@ah/products/gabes/domain/site';
import { Icon } from './icon';

/**
 * A night's trailer (ADR-0041, 2026-12-22). Nothing loads until the
 * visitor taps: no YouTube request, cookie or still before that, and the
 * video only fetches when it plays. It opens in a dialog (Escape or the
 * close button shuts it) and stops when closed: the player leaves the page.
 */
@Component({
  selector: 'gs-trailer-player',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn ghost play" (click)="open()">
      <gs-icon name="play" /> {{ label() }}
    </button>
    <dialog
      #box
      class="box"
      [attr.aria-label]="title()"
      (close)="playing.set(false)"
    >
      <div class="frame">
        @if (playing()) {
          @if (youtubeUrl(); as src) {
            <iframe
              [src]="src"
              [title]="title()"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowfullscreen
              referrerpolicy="strict-origin-when-cross-origin"
            ></iframe>
          } @else if (videoUrl(); as src) {
            <video [src]="src" controls autoplay playsinline></video>
          }
        }
      </div>
      <button type="button" class="close" (click)="close()">
        <gs-icon name="close" /> {{ closeLabel() }}
      </button>
    </dialog>
  `,
  styles: `
    .play {
      gap: 0.4rem;
    }
    .box {
      inline-size: min(960px, 94vw);
      padding: 0;
      border: 0;
      border-radius: var(--gs-radius);
      background: black;
      color: white;
      overflow: hidden;
    }
    .box::backdrop {
      background: rgb(10 6 14 / 82%);
    }
    .frame {
      aspect-ratio: 16 / 9;
      background: black;
    }
    iframe,
    video {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      border: 0;
    }
    .close {
      display: flex;
      gap: 0.4rem;
      align-items: center;
      justify-content: center;
      inline-size: 100%;
      min-block-size: 3rem;
      border: 0;
      background: rgb(255 255 255 / 8%);
      color: inherit;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .close:focus-visible {
      outline: 2px solid white;
      outline-offset: -4px;
    }
  `,
})
export class TrailerPlayer {
  readonly trailer = input.required<ScreeningTrailer>();
  readonly lang = input.required<Lang>();
  readonly label = input.required<string>();
  readonly title = input.required<string>();
  readonly closeLabel = input.required<string>();

  private readonly sanitizer = inject(DomSanitizer);
  private readonly box =
    viewChild.required<ElementRef<HTMLDialogElement>>('box');
  protected readonly playing = signal(false);

  /** Only the nocookie player, built from a checked 11-character id. */
  protected readonly youtubeUrl = computed((): SafeResourceUrl | null => {
    const t = this.trailer();
    return t.kind === 'youtube'
      ? this.sanitizer.bypassSecurityTrustResourceUrl(
          youtubeEmbed(t.id, this.lang()),
        )
      : null;
  });
  protected readonly videoUrl = computed(() => {
    const t = this.trailer();
    return t.kind === 'video' ? t.url : null;
  });

  protected open(): void {
    this.playing.set(true);
    this.box().nativeElement.showModal();
  }

  protected close(): void {
    this.box().nativeElement.close();
  }
}
