import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { SyncEngine } from '@ah/platform/sync';
import {
  dayHours,
  formatDay,
  formatDayYear,
  isoDay,
  jobTasks,
  lateness,
  planStanding,
  searching,
  START,
  weekHours,
  weekOf,
  weekStart,
  whyNoEnd,
} from '@ah/products/studytrack/domain';
import { PreferencesStore } from '@ah/shared/state';
import { AhButton } from '@ah/ui';
import { AwayDialog, LockDialog } from '../library/focus-lock';
import { OpenSite } from '../library/open-site';
import { OpenStudyLm } from '../library/open-study-lm';
import { RecallDialog } from '../library/recall-dialog';
import { SiteView } from '../library/site-view';
import { StudyLmView } from '../library/study-lm-view';
import { StudySession } from '../library/study-session';
import { SessionBar } from '../library/study-panel';
import { PlanEditor } from '../state/plan-editor';
import { LOOKS, StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';
import { StudyUpdates } from '../state/study-updates';
import { provideStudySync } from '../sync/study-sync';
import { SYNC_LINE } from '../sync/sync-line';
import { F } from '../ui/format';
import { Metro } from '../ui/metro';
import { SkillDialog } from '../plan/skill-dialog';
import { RecalculateDialog } from './recalculate-dialog';
import { VIEWS } from './views';

const TOAST_MS = 6000;

/**
 * The frame of Study Track: the verdict and the metro line on top, the
 * views as tabs (fixed at the bottom on a phone), the toast, the theme
 * menu, and device sync for everything inside.
 */
@Component({
  selector: 'st-shell',
  imports: [
    AhButton,
    AwayDialog,
    LockDialog,
    Metro,
    RecalculateDialog,
    RecallDialog,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    SessionBar,
    SiteView,
    SkillDialog,
    StudyLmView,
  ],
  providers: [provideStudySync()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './study-shell.html',
  styleUrl: './study-shell.scss',
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class StudyShell {
  protected readonly store = inject(StudyStore);
  protected readonly prefs = inject(StudyPrefs);
  protected readonly updates = inject(StudyUpdates);
  protected readonly preferences = inject(PreferencesStore);
  protected readonly sync = inject(SyncEngine);
  private readonly session = inject(StudySession);
  /** The website open in the app, which the shell keeps loaded (ADR-0060). */
  protected readonly site = inject(OpenSite);
  /** StudyLM likewise: its AI works on while you read. */
  protected readonly studyLm = inject(OpenStudyLm);
  /** One of them is on screen. */
  protected readonly framing = computed(
    () => this.site.shown() || this.studyLm.shown() !== null,
  );
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly views = VIEWS;
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  /**
   * A book, a website or StudyLM fills the screen, like a reading app, so
   * the header and the tabs step aside (ADR-0036, ADR-0060).
   */
  protected readonly reading = computed(() =>
    /^\/(read|site|studylm)\//.test(this.url().split(/[?#]/)[0]),
  );
  /**
   * The header and the tabs step aside: for a view that fills the screen,
   * or a locked session on its material's view (ADR-0038).
   */
  protected readonly bare = computed(
    () =>
      this.reading() ||
      (this.session.locked() &&
        /^\/(watch|study)\//.test(this.url().split(/[?#]/)[0])),
  );
  /** Review's own keys grade cards, so the view keys rest there. */
  private readonly reviewing = computed(() =>
    /^\/review(\/|$)/.test(this.url().split(/[?#]/)[0]),
  );
  /** What waits today, on its tab: cards to review, applications to act on. */
  protected readonly due = computed((): Readonly<Record<string, number>> => {
    const state = this.store.state();
    const today = this.store.model().todayIso;
    return {
      review: state.cards.filter((c) => c.due <= today).length,
      jobs: searching(state)
        ? jobTasks(state, this.store.today()).now.length
        : 0,
    };
  });
  protected readonly looks = LOOKS;
  protected readonly f = F;
  private readonly themeMenu =
    viewChild<ElementRef<HTMLDetailsElement>>('themeMenu');

  protected readonly verdict = computed(() => {
    const model = this.store.model();
    const { targets } = model;
    const late = model.end === null ? null : model.end - targets.end;
    return {
      standing: planStanding(model),
      finished: model.finishedOn !== null,
      end: model.end === null ? null : formatDayYear(model.end),
      lateness: lateness(late),
      why: whyNoEnd(model),
      target:
        formatDayYear(targets.end) +
        (targets.byHand
          ? ', set by you'
          : targets.moved
            ? `, recalculated ${formatDay(targets.since)}`
            : ''),
      basis: model.usesPace
        ? 'at your 14-day pace'
        : 'at your planned hours a week',
    };
  });
  /** Moving the dates only makes sense mid-plan. */
  protected readonly canRecalculate = computed(() => {
    const model = this.store.model();
    return model.today >= START && model.remainingTotal > 0;
  });
  protected readonly recalculating = signal(false);
  /** Adds, moves and brings back skills, from any view (ADR-0075). */
  protected readonly editor = inject(PlanEditor);

  /** Everything logged against everything planned, the weekly skills too. */
  protected readonly stats = computed(() => {
    const model = this.store.model();
    const state = this.store.state();
    const t = model.today;
    const week = t < START ? 1 : weekOf(t);
    const logged = (from: number, to: number) =>
      state.logs
        .filter((l) => l.d >= isoDay(from) && l.d <= isoDay(to))
        .reduce((s, l) => s + l.h, 0);
    const today = logged(t, t);
    const day = dayHours(state, t, t).total;
    const start = weekStart(week);
    return [
      day > 0 || today > 0
        ? { value: F.h(today), of: ` / ${F.h(day)} h`, label: 'today' }
        : { value: 'Rest', of: '', label: 'today' },
      {
        value: F.h(logged(start, start + 6)),
        of: ` / ${F.h(weekHours(state, week, week).total)} h`,
        label: 'this week',
      },
      {
        value: F.pct(model.earned / (model.totalEstimate || 1)),
        of: '',
        label: 'of the track done',
      },
    ];
  });

  protected readonly syncLine = computed(() => {
    if (this.store.unsaved()) return 'Not saved: this browser blocks storage';
    return SYNC_LINE[this.sync.on() ? this.sync.status() : 'off'];
  });

  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // A reload would send an open website back to its first page, and stop
    // what StudyLM's AI is writing.
    afterNextRender(() =>
      this.updates.start(
        () => this.site.id() !== null || this.studyLm.visits().length > 0,
      ),
    );
    const engine = this.sync;
    this.store.onLocalChange = () => engine.changed();
    effect(() => {
      const toast = this.store.toast();
      if (!toast) return;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        untracked(() => {
          if (this.store.toast()?.id === toast.id) this.store.toast.set(null);
        });
      }, TOAST_MS);
    });
    const close = (event: MouseEvent) => {
      const menu = this.themeMenu()?.nativeElement;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    this.document.addEventListener('click', close);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('click', close);
      clearTimeout(this.toastTimer);
      this.store.onLocalChange = null;
    });
  }

  /** Keys 1 to 8 open the views; Escape closes the theme menu. */
  protected shortcut(event: KeyboardEvent): void {
    const menu = this.themeMenu()?.nativeElement;
    if (event.key === 'Escape' && menu?.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('input, select, textarea, [contenteditable]')
    ) {
      return;
    }
    // The reader has its own keys, and the tabs are hidden.
    if (this.bare() || this.reviewing()) return;
    const view = VIEWS[Number(event.key) - 1];
    if (view) void this.router.navigate(['/', view.path]);
  }

  protected setMotion(event: Event): void {
    this.prefs.motion.set((event.target as HTMLInputElement).checked);
  }
}
