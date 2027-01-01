import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  currentSkill,
  findMaterial,
  canAttachPdf,
  isSafeUrl,
  MATERIAL_TYPES,
  materialSkill,
  siteHost,
  youtubeEmbed,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import { StatusSelect } from '../ui/status-select';
import { MaterialViews } from './material-views';
import { PdfPick } from './pdf-pick';
import { canSplit } from './split-view';
import { StudyFiles } from './study-files';
import { StudyLmLinks } from './study-lm';
import { SkillLog, StudyPanel } from './study-panel';
import { StudySession } from './study-session';
import { TutorFold } from './tutor-fold';

/**
 * A material studied from Study Track (ADR-0036) whose link opens beside
 * the app: it starts the study session, which logs the time when you come
 * back. That is for sites that refuse to show inside another app, and it
 * says so; the others open in the site view (ADR-0060). A book can take its
 * PDF here; a video plays in the Watch view.
 */
@Component({
  selector: 'st-study',
  imports: [
    AhButton,
    PdfPick,
    RouterLink,
    SkillLog,
    StatusSelect,
    StudyPanel,
    TutorFold,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="st-view" aria-labelledby="study-title">
      @let m = material();
      <a class="st-link back st-small" routerLink="/learn">← Learn</a>
      @if (!m) {
        <h2 class="st-title" id="study-title">Material not found</h2>
        <p class="st-sub">
          It may have been removed on another device. Your materials are in
          <a class="st-link" routerLink="/learn">Learn</a>.
        </p>
      } @else {
        <div class="head">
          <div class="st-grow">
            <h2 class="st-title" id="study-title">{{ m.title }}</h2>
            <p class="st-sub">
              <span class="st-tag">{{ types[m.type] }}</span>
              {{ f.skill(skill(), store.state()) }}
              @if (meta()) {
                · {{ meta() }}
              }
            </p>
          </div>
          <st-status-select [material]="m" />
        </div>
        @if (m.note) {
          <p class="note">{{ m.note }}</p>
        }

        <div class="st-card open">
          @if (safe()) {
            <div class="st-row">
              @if (inApp()) {
                <a ahButton [routerLink]="['/site', m.id]">Study it here</a>
              }
              <a
                [ahButton]="inApp() ? 'secondary' : 'primary'"
                [href]="m.url"
                target="_blank"
                rel="noopener noreferrer"
                (click)="opened()"
                >Open {{ host() || 'the link'
                }}<span class="ah-visually-hidden">
                  (opens in a new tab)</span
                ></a
              >
              @if (watch()) {
                <a ahButton="secondary" [routerLink]="['/watch', m.id]"
                  >Watch it here</a
                >
              }
              @if (hasPdf()) {
                <a ahButton="secondary" [routerLink]="['/read', m.id]"
                  >Read the PDF here</a
                >
              }
            </div>
            @switch (fit()) {
              @case ('refuses') {
                @if (!watch()) {
                  <p class="st-small">
                    {{ host() }} doesn't let other apps show its pages, so it
                    can't open in here.
                  </p>
                }
              }
              @case ('own-tab') {
                <p class="st-small">
                  This page runs a live code editor, which browsers only allow
                  in a tab of its own.
                </p>
              }
              @case ('chosen') {
                <p class="st-small">
                  You chose a new tab for {{ host() }} on this device.
                  <button class="again" type="button" (click)="showHere()">
                    Show it in the app again
                  </button>
                </p>
              }
            }
            <p class="st-small st-muted">
              @if (inApp()) {
                In a new tab, the timer starts as well.
              } @else {
                It opens in a new tab and the timer starts.
              }
              Come back here, or use the bar at the top of any view, to log the
              time.
              @if (split && !inApp()) {
                To have both on screen, right-click the button and choose “Open
                link in split view”, then start the timer here.
              }
            </p>
          } @else {
            <p class="st-small st-muted">
              This material has no web address. Time your study here and log it.
            </p>
          }
          <st-study-panel [material]="m" kind="open" />
        </div>

        @if (pdf() && !hasPdf() && files.ready()) {
          <div class="st-card pdf">
            <p class="st-small">
              Have the PDF? Add it to read it here, with your page kept.
            </p>
            <st-pdf-pick [id]="m.id" [title]="m.title" />
          </div>
        }

        <st-tutor-fold [material]="m" />

        <div class="st-card more">
          <st-skill-log [skill]="skill()" />
          @if (inStudyLm()) {
            <a
              ahButton="secondary"
              size="sm"
              [routerLink]="['/studylm', skill()]"
              [queryParams]="{ m: m.id }"
              >Make a StudyLM roadmap for this skill</a
            >
          }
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

    .note {
      max-inline-size: 65ch;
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

    .open,
    .pdf,
    .more {
      display: grid;
      gap: var(--space-3);
      justify-items: start;
      margin-block-start: var(--space-4);

      p {
        margin: 0;
      }
    }
  `,
})
export class StudyScreen {
  protected readonly store = inject(StudyStore);
  private readonly prefs = inject(StudyPrefs);
  private readonly views = inject(MaterialViews);
  protected readonly files = inject(StudyFiles);
  private readonly links = inject(StudyLmLinks);
  private readonly session = inject(StudySession);
  protected readonly f = F;
  protected readonly types = MATERIAL_TYPES;
  /** The material's id, from the route. */
  readonly id = input.required<string>();

  protected readonly material = computed(() =>
    findMaterial(this.store.state(), this.id()),
  );
  protected readonly skill = computed(() =>
    materialSkill(
      this.store.state(),
      this.material() ?? { skills: [] },
      currentSkill(this.store.model()),
    ),
  );
  protected readonly safe = computed(() =>
    isSafeUrl(this.material()?.url ?? ''),
  );
  /** The site it opens, so the button says where it goes. */
  protected readonly host = computed(() =>
    siteHost(this.material()?.url ?? ''),
  );
  /** Why it isn't shown in the app, when it isn't (ADR-0060). */
  protected readonly fit = computed(() =>
    this.views.fit({ url: this.material()?.url ?? '' }),
  );
  protected readonly inApp = computed(() =>
    this.views.inApp({ url: this.material()?.url ?? '' }),
  );
  /** This browser can put a link beside the app itself. */
  protected readonly split = canSplit(inject(DOCUMENT).defaultView);
  protected readonly watch = computed(
    () => youtubeEmbed(this.material()?.url ?? '') !== null,
  );
  protected readonly pdf = computed(() => {
    const m = this.material();
    return !!m && canAttachPdf(m);
  });
  protected readonly hasPdf = computed(() =>
    this.files.ids().has(this.material()?.id ?? ''),
  );
  protected readonly meta = computed(() => {
    const m = this.material();
    return m
      ? [m.by, m.hours ? `${F.h(m.hours)} h` : '', m.cost]
          .filter(Boolean)
          .join(' · ')
      : '';
  });
  protected readonly inStudyLm = computed(() => this.links.has(this.skill()));

  protected showHere(): void {
    this.prefs.setSite(this.host(), null);
  }

  /** Opening the link starts timing it, unless something else is timed. */
  protected opened(): void {
    const m = this.material();
    if (m) this.session.start(m, 'open');
  }
}
