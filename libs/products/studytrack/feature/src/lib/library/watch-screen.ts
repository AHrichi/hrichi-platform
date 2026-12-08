import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  input,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  allMaterials,
  isSafeUrl,
  MATERIAL_TYPES,
  studyLmLink,
  youtubeEmbed,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import { studyLmBase } from './pdf';
import { StudyTimer } from './study-timer';

/**
 * A YouTube course played inside Study Track (ADR-0036), in the nocookie
 * player, with the study timer beside it.
 */
@Component({
  selector: 'st-watch',
  imports: [AhButton, RouterLink, StudyTimer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="st-view" aria-labelledby="watch-title">
      @let m = material();
      <a class="st-link back st-small" routerLink="/learn">← Learn</a>
      @if (!m) {
        <h2 class="st-title" id="watch-title">Material not found</h2>
        <p class="st-sub">
          It may have been removed on another device. Your materials are in
          <a class="st-link" routerLink="/learn">Learn</a>.
        </p>
      } @else {
        <div class="head">
          <div class="st-grow">
            <h2 class="st-title" id="watch-title">{{ m.title }}</h2>
            <p class="st-sub">
              <span class="st-tag">{{ types[m.type] }}</span>
              {{ f.skill(skill()) }}
              @if (m.by) {
                · {{ m.by }}
              }
            </p>
          </div>
          <div class="tools">
            <st-study-timer [skill]="skill()" [note]="note" />
            <a
              ahButton="secondary"
              size="sm"
              [href]="studyLm()"
              target="_blank"
              rel="noopener"
              >Study in StudyLM<span class="ah-visually-hidden">
                (opens in a new tab)</span
              ></a
            >
          </div>
        </div>
        @if (player(); as src) {
          <div class="frame">
            <iframe
              [src]="src"
              [title]="'Video: ' + m.title"
              allow="encrypted-media; picture-in-picture; fullscreen"
              referrerpolicy="strict-origin-when-cross-origin"
              loading="lazy"
            ></iframe>
          </div>
        } @else {
          <p class="st-card">
            This link isn't a YouTube video Study Track can play.
          </p>
        }
        @if (safe()) {
          <p class="st-small st-muted foot">
            Playing from youtube-nocookie.com.
            <a
              class="st-link"
              [href]="m.url"
              target="_blank"
              rel="noopener noreferrer"
              >Open it on YouTube<span class="ah-visually-hidden">
                (opens in a new tab)</span
              ></a
            >
          </p>
        }
      }
    </section>
  `,
  styles: `
    .back {
      display: inline-block;
      margin-block-end: var(--space-2);
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: flex-start;
      justify-content: space-between;
    }

    .tools {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }

    .frame {
      overflow: hidden;
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
      aspect-ratio: 16 / 9;

      iframe {
        display: block;
        inline-size: 100%;
        block-size: 100%;
        border: 0;
      }
    }

    .foot {
      margin-block: var(--space-2) 0;
    }
  `,
})
export class WatchScreen {
  private readonly store = inject(StudyStore);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly document = inject(DOCUMENT);
  protected readonly f = F;
  protected readonly types = MATERIAL_TYPES;
  /** The material's id, from the route. */
  readonly id = input.required<string>();

  protected readonly material = computed(
    () =>
      allMaterials(this.store.state()).find((m) => m.id === this.id()) ?? null,
  );
  protected readonly skill = computed(() => this.material()?.skills[0] ?? 1);
  protected readonly safe = computed(() =>
    isSafeUrl(this.material()?.url ?? ''),
  );
  /**
   * The player's address. youtubeEmbed rebuilds it from checked ids on the
   * nocookie host, so it is trusted as a resource URL.
   */
  protected readonly player = computed(() => {
    const embed = youtubeEmbed(this.material()?.url ?? '');
    return embed ? this.sanitizer.bypassSecurityTrustResourceUrl(embed) : null;
  });
  protected readonly studyLm = computed(() => {
    const m = this.material();
    return m
      ? studyLmLink(
          studyLmBase(this.document.defaultView?.location),
          m.skills[0],
          [m.title],
        )
      : '';
  });

  protected readonly note = () =>
    `Watched ${this.material()?.title ?? 'a video'}`;
}
