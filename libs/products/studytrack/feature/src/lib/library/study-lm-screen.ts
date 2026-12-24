import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { findMaterial } from '@ah/products/studytrack/domain';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import { cameFrom, LEARN } from './open-site';
import { ReaderIcon } from './reader-icon';
import { type FrameState, SiteFrame } from './site-frame';
import { StudyLmLinks } from './study-lm';
import { sessionLink } from './study-panel';
import { StudySession } from './study-session';

/**
 * StudyLM inside Study Track (ADR-0060), handed a skill and the notes for
 * it (ADR-0036). A material being timed keeps its timer, with the way back
 * to it in the bar. StudyLM saves its own work, so it isn't kept loaded.
 */
@Component({
  selector: 'st-study-lm',
  imports: [ReaderIcon, RouterLink, SiteFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="site" aria-labelledby="study-lm-title">
      <header class="topbar">
        <a
          class="icon-btn"
          [routerLink]="backTo"
          [attr.aria-label]="backLabel"
          [title]="backLabel"
          ><st-reader-icon name="back"
        /></a>
        <div class="titles">
          <h2 class="book-title" id="study-lm-title">StudyLM</h2>
          <p class="where-line">
            {{ frame() === 'shown' ? f.skill(skill()) : 'Opening StudyLM…' }}
          </p>
        </div>
        <div class="actions">
          <a
            class="icon-btn"
            aria-label="Open in a new tab"
            title="Open in a new tab"
            [href]="address()"
            target="_blank"
            rel="noopener"
            ><st-reader-icon name="external" /><span class="label"
              >New tab</span
            ></a
          >
          @if (session.current(); as s) {
            <a
              class="icon-btn timer"
              [routerLink]="link(s)"
              [title]="'Back to ' + s.title"
            >
              <span class="ah-visually-hidden">Back to {{ s.title }}</span>
              <span
                class="dot"
                [class.on]="session.running()"
                aria-hidden="true"
              ></span>
              <span class="time st-num">{{
                session.onBreak() ? 'Break' : session.shown()
              }}</span>
            </a>
          }
        </div>
        @if (frame() !== 'shown') {
          <span class="progress" aria-hidden="true"></span>
        }
      </header>
      <div class="strip" role="status">
        @if (frame() === 'slow') {
          <p>
            StudyLM is taking a while. Give it a moment, or open it in a new
            tab.
          </p>
        }
      </div>
      <div class="body">
        <st-site-frame
          [address]="address()"
          [name]="'StudyLM, ' + f.skill(skill())"
          [(state)]="frame"
        />
      </div>
    </section>
  `,
  styleUrl: './site-view.scss',
})
export class StudyLmScreen {
  private readonly store = inject(StudyStore);
  private readonly links = inject(StudyLmLinks);
  protected readonly session = inject(StudySession);
  protected readonly f = F;
  protected readonly link = sessionLink;
  /** The skill, from the route. */
  readonly skill = input.required({ transform: numberAttribute });
  /** The material it's opened from, and its page: `?m=ddia&p=40`. */
  readonly m = input<string>();
  readonly p = input<string>();

  protected readonly frame = signal<FrameState>('loading');
  /**
   * The notes for StudyLM are taken once: written again with every hour
   * logged, they would open the page again under the learner's hands.
   */
  protected readonly address = computed(() => {
    const skill = this.skill();
    const id = this.m() ?? '';
    const page = Number(this.p()) || undefined;
    return untracked(() =>
      this.links.forSkill(skill, {
        current: findMaterial(this.store.state(), id),
        page,
      }),
    );
  });

  protected readonly backTo;
  protected readonly backLabel;

  constructor() {
    const router = inject(Router);
    const from = cameFrom(router) ?? LEARN;
    this.backTo = router.parseUrl(from.url);
    this.backLabel = from.label ? `Back to ${from.label}` : 'Back';
  }
}
