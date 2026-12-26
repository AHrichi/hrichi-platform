import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { pictureSrc } from './app-video.model';
import { APP_VIDEOS } from './app-videos';
import { AppVideosI18n } from './app-videos-i18n';

/** The videos on the app and the visitors' website, in their order. */
@Component({
  selector: 'ga-app-video-list',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol>
      @for (v of videos; track v.id) {
        <li>
          <a [routerLink]="['/guides/howto', v.id]">
            <span class="picture">
              <img
                [src]="picture(v, i18n.lang())"
                alt=""
                width="640"
                height="360"
                loading="lazy"
              />
              <span class="disc" aria-hidden="true">▶</span>
            </span>
            <span class="words">
              <strong>{{ $index + 1 }}. {{ i18n.build.local(v.title) }}</strong>
              <span class="muted">{{ i18n.build.local(v.lead) }}</span>
              <span class="muted small">{{ i18n.about(v, i18n.lang()) }}</span>
            </span>
          </a>
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      display: grid;
      gap: var(--space-3);
      align-content: start;
      block-size: 100%;
      box-sizing: border-box;
      padding: var(--space-2);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-raised);
      color: var(--color-text-default);
      text-decoration: none;
    }
    a:hover strong {
      text-decoration: underline;
    }
    .picture {
      position: relative;
      display: grid;
    }
    img {
      display: block;
      inline-size: 100%;
      block-size: auto;
      aspect-ratio: 16 / 9;
      border-radius: var(--radius-sm);
      object-fit: cover;
    }
    /* In the corner: in the middle it hides what the picture shows. */
    .disc {
      position: absolute;
      inset-block-end: var(--space-2);
      inset-inline-end: var(--space-2);
      display: grid;
      place-items: center;
      inline-size: 2.5rem;
      block-size: 2.5rem;
      padding-inline-start: 0.2rem;
      box-sizing: border-box;
      border-radius: 50%;
      background: var(--color-accent-solid);
      color: var(--color-accent-on-solid);
      box-shadow: var(--shadow-raised);
    }
    .words {
      display: grid;
      gap: var(--space-1);
      align-content: start;
      padding-inline: var(--space-1);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .small {
      font-size: var(--font-size-200);
    }
    /* A phone lists all ten: a small picture beside the words. */
    @media (max-width: 40rem) {
      ol {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-2);
      }
      a {
        grid-template-columns: 7.5rem minmax(0, 1fr);
        align-items: center;
      }
      .disc {
        inset-block-end: var(--space-1);
        inset-inline-end: var(--space-1);
        inline-size: 1.75rem;
        block-size: 1.75rem;
        font-size: var(--font-size-100);
      }
    }
  `,
})
export class AppVideoList {
  protected readonly i18n = inject(AppVideosI18n);
  protected readonly videos = APP_VIDEOS;
  protected readonly picture = pictureSrc;
}
