import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  currentSkill,
  findMaterial,
  isPage,
  isSafeUrl,
  MATERIAL_TYPES,
  materialSkill,
  youtubeEmbed,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import { StatusSelect } from '../ui/status-select';
import { StudyLmLinks } from './study-lm';
import { SkillLog, StudyPanel } from './study-panel';
import { clock, StudySession } from './study-session';
import { TutorFold } from './tutor-fold';

const PLAYER_ORIGIN = 'https://www.youtube-nocookie.com';
/** While playing, the spot is saved this often. */
const SAVE_MS = 30_000;
/** Resuming starts a few seconds back, to pick up the thread. */
const REWIND_S = 3;

/** YouTube's player states, from its iframe API. */
const PLAYING = 1;
const ENDED = 0;

/**
 * A YouTube course played inside Study Track (ADR-0036), in the nocookie
 * player. The player tells the page where it is: the video starts where
 * you stopped, and playing it starts the study session.
 */
@Component({
  selector: 'st-watch',
  imports: [
    AhButton,
    RouterLink,
    SkillLog,
    StatusSelect,
    StudyPanel,
    TutorFold,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:message)': 'heard($event)' },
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
            <st-status-select [material]="m" />
            @if (studyLm(); as url) {
              <a
                ahButton="secondary"
                size="sm"
                [href]="url"
                target="_blank"
                rel="noopener"
                >Study in StudyLM<span class="ah-visually-hidden">
                  (opens in a new tab)</span
                ></a
              >
            }
          </div>
        </div>
        <st-study-panel class="panel" [material]="m" kind="watch" />
        @if (player(); as src) {
          <div class="frame">
            <iframe
              [src]="src"
              [title]="'Video: ' + m.title"
              allow="encrypted-media; picture-in-picture; fullscreen"
              referrerpolicy="strict-origin-when-cross-origin"
              (load)="listen()"
              #frame
            ></iframe>
          </div>
          <p class="st-small st-muted foot">
            @if (resumeAt()) {
              Picks up at {{ clock(resumeAt() * 1000) }}, where you stopped.
              <button class="again" type="button" (click)="fromStart()">
                Play from the start
              </button>
              ·
            }
            @if (at()) {
              <span class="st-tabular">At {{ clock(at() * 1000) }}.</span>
            }
            Playing from youtube-nocookie.com.
            @if (safe()) {
              <a
                class="st-link"
                [href]="m.url"
                target="_blank"
                rel="noopener noreferrer"
                >Open it on YouTube<span class="ah-visually-hidden">
                  (opens in a new tab)</span
                ></a
              >
            }
          </p>
        } @else {
          <p class="st-card">
            This link isn't a YouTube video Study Track can play.
          </p>
        }
        <st-tutor-fold [material]="m" />
        <div class="st-card log">
          <st-skill-log [skill]="skill()" />
        </div>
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

    .panel {
      margin-block: var(--space-3);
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

    .again {
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }

    .log {
      margin-block-start: var(--space-4);
    }
  `,
})
export class WatchScreen {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  private readonly session = inject(StudySession);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly links = inject(StudyLmLinks);
  private readonly view = inject(DOCUMENT).defaultView;
  protected readonly f = F;
  protected readonly clock = clock;
  protected readonly types = MATERIAL_TYPES;
  /** The material's id, from the route. */
  readonly id = input.required<string>();

  protected readonly material = computed(() =>
    findMaterial(this.store.state(), this.id()),
  );
  private readonly url = computed(() => this.material()?.url ?? '');
  protected readonly skill = computed(() =>
    materialSkill(
      this.store.state(),
      this.material() ?? { skills: [] },
      currentSkill(this.store.model()),
    ),
  );
  protected readonly safe = computed(() => isSafeUrl(this.url()));
  /** A playlist moves between videos, so only a single video keeps its spot. */
  private readonly single = computed(() => {
    const embed = youtubeEmbed(this.url());
    return !!embed && !embed.includes('list=');
  });
  /** Play from the start, until another video opens. */
  private readonly restart = linkedSignal({
    source: this.id,
    computation: () => false,
  });
  /**
   * The second to start at: read once per video, so saving the spot
   * while it plays doesn't reload the player.
   */
  protected readonly resumeAt = computed(() => {
    const id = this.id();
    if (this.restart() || !this.single()) return 0;
    const saved = untracked(() => this.store.state().pl[id]);
    return isPage(saved) && saved > REWIND_S ? saved - REWIND_S : 0;
  });
  /** The player's address, rebuilt from checked ids on the nocookie host. */
  private readonly embed = computed(() =>
    youtubeEmbed(this.url(), {
      start: this.resumeAt() || undefined,
      origin: this.view?.location.origin,
    }),
  );
  protected readonly player = computed(() => {
    const embed = this.embed();
    return embed ? this.sanitizer.bypassSecurityTrustResourceUrl(embed) : null;
  });
  protected readonly studyLm = computed(() => {
    const m = this.material();
    return m ? this.links.forSkill(this.skill(), { current: m }) : '';
  });

  /** Where the video is, in seconds, as the player last said. */
  protected readonly at = signal(0);
  private state = -1;
  private savedAt = 0;
  private heardFrom = false;
  private asking: ReturnType<typeof setInterval> | undefined;
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.asking);
      this.save();
    });
  }

  /** Asks the player to report its time, until it answers. */
  protected listen(): void {
    clearInterval(this.asking);
    this.heardFrom = false;
    let tries = 0;
    const ask = () => {
      const target = this.frame()?.nativeElement.contentWindow;
      if (this.heardFrom || !target || ++tries > 20) {
        clearInterval(this.asking);
        return;
      }
      target.postMessage(
        JSON.stringify({
          event: 'listening',
          id: 'st-watch',
          channel: 'widget',
        }),
        PLAYER_ORIGIN,
      );
    };
    ask();
    this.asking = setInterval(ask, 500);
  }

  /** The player's messages: its time and whether it plays. */
  protected heard(event: MessageEvent): void {
    const frame = this.frame()?.nativeElement;
    if (
      !frame ||
      event.origin !== PLAYER_ORIGIN ||
      event.source !== frame.contentWindow
    ) {
      return;
    }
    let data: unknown;
    try {
      data = typeof event.data === 'string' ? JSON.parse(event.data) : null;
    } catch {
      return;
    }
    if (!data || typeof data !== 'object') return;
    this.heardFrom = true;
    const { event: name, info } = data as { event?: unknown; info?: unknown };
    let state: number | null = null;
    if (name === 'onStateChange' && typeof info === 'number') state = info;
    if (name === 'infoDelivery' && info && typeof info === 'object') {
      const { currentTime, playerState } = info as Record<string, unknown>;
      if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
        this.at.set(Math.max(0, Math.floor(currentTime)));
      }
      if (typeof playerState === 'number') state = playerState;
    }
    if (state !== null && state !== this.state) this.changed(state);
    if (this.state === PLAYING && Date.now() - this.savedAt > SAVE_MS) {
      this.save();
    }
  }

  private changed(state: number): void {
    const was = this.state;
    this.state = state;
    const m = this.material();
    if (!m) return;
    // Playing starts timing it, unless something else is timed.
    if (state === PLAYING) this.session.start(m, 'watch');
    if (was === PLAYING) this.save(state === ENDED);
  }

  /** Remembers the spot; a video watched to the end starts over next time. */
  private save(ended = false): void {
    if (!this.single()) return;
    const id = untracked(this.id);
    this.savedAt = Date.now();
    const at = ended ? 1 : this.at();
    if (at >= 1) this.actions.setPage(id, at);
  }

  protected fromStart(): void {
    this.at.set(0);
    this.actions.setPage(untracked(this.id), 1);
    this.restart.set(true);
  }
}
