import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import type { StudyLmVisit } from './open-study-lm';
import { ReaderIcon } from './reader-icon';
import { type FrameState, SiteFrame } from './site-frame';
import { sessionLink } from './study-panel';
import { StudySession } from './study-session';

/**
 * StudyLM under a slim bar (ADR-0060), handed a skill and the notes for it
 * (ADR-0036). A material being timed keeps its timer, with the way back to
 * it in the bar. The shell keeps it loaded, out of sight (`OpenStudyLm`).
 */
@Component({
  selector: 'st-study-lm',
  imports: [ReaderIcon, RouterLink, SiteFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="site" [attr.aria-labelledby]="titleId()">
      <header class="topbar">
        <a
          class="icon-btn"
          [routerLink]="backTo()"
          [attr.aria-label]="backLabel()"
          [title]="backLabel()"
          ><st-reader-icon name="back"
        /></a>
        <div class="titles">
          <h2 class="book-title" [id]="titleId()">StudyLM</h2>
          <p class="where-line">
            {{ frame() === 'shown' ? skill() : 'Opening StudyLM…' }}
          </p>
        </div>
        <div class="actions">
          <button
            class="icon-btn"
            type="button"
            aria-label="Start again with your latest notes"
            title="Start again at New Subject, with your latest notes. What it's still writing stops."
            (click)="restart.emit()"
          >
            <st-reader-icon name="restart" /><span class="label"
              >Start again</span
            >
          </button>
          <a
            class="icon-btn"
            aria-label="Open in a new tab"
            title="Open in a new tab"
            [href]="visit().address"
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
          [address]="visit().address"
          [name]="'StudyLM, ' + skill()"
          [again]="visit().starts"
          [shown]="shown()"
          [(state)]="frame"
        />
      </div>
    </section>
  `,
  styleUrl: './site-view.scss',
  host: { '[class.away]': '!shown()' },
})
export class StudyLmView {
  private readonly router = inject(Router);
  private readonly store = inject(StudyStore);
  protected readonly session = inject(StudySession);
  protected readonly link = sessionLink;
  readonly visit = input.required<StudyLmVisit>();
  /** On screen, or only kept loaded. */
  readonly shown = input.required<boolean>();
  /** Start it again, at New Subject. */
  readonly restart = output<void>();

  protected readonly frame = signal<FrameState>('loading');
  protected readonly skill = computed(() =>
    F.skill(this.visit().skill, this.store.state()),
  );
  /** Several can be loaded, and an id is for one element. */
  protected readonly titleId = computed(
    () => `study-lm-title-${this.visit().skill}`,
  );
  protected readonly backTo = computed(() =>
    this.router.parseUrl(this.visit().back.url),
  );
  protected readonly backLabel = computed(() => {
    const { label } = this.visit().back;
    return label ? `Back to ${label}` : 'Back';
  });
}
