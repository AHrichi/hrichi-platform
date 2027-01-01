import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  currentSkill,
  findMaterial,
  isOwnSite,
  MATERIAL_TYPES,
  materialSkill,
  siteAddress,
  siteHost,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import { StatusSelect } from '../ui/status-select';
import { MaterialViews } from './material-views';
import { type BackTo, OpenSite } from './open-site';
import { ReaderIcon } from './reader-icon';
import { type FrameState, SiteFrame } from './site-frame';
import { StudyLmLinks } from './study-lm';
import { SkillLog, StudyPanel } from './study-panel';
import { StudySession } from './study-session';
import { provideTutor, Tutor } from './tutor';
import { TutorPanel } from './tutor-panel';

/** What the side of the site can show. */
type Panel = 'explain' | 'study';

/**
 * A material's website, studied inside Study Track (ADR-0060): the site
 * under a slim bar with Explain, the timer and a way out. Opening it starts
 * the study session, as a book does. The shell keeps it loaded, out of
 * sight, while it is being timed (see `OpenSite`).
 */
@Component({
  selector: 'st-site-view',
  imports: [
    AhButton,
    ReaderIcon,
    RouterLink,
    SiteFrame,
    SkillLog,
    StatusSelect,
    StudyPanel,
    TutorPanel,
  ],
  providers: [provideTutor()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './site-view.html',
  styleUrl: './site-view.scss',
  host: {
    '[class.away]': '!shown()',
    '(document:keydown.escape)': 'escape($event)',
    '(document:click)': 'pressed($event)',
    // A press on the site itself never gets here, but the focus it takes
    // away does.
    '(window:blur)': 'closeMenus()',
    '(window:online)': 'reached.set(true)',
  },
})
export class SiteView {
  protected readonly store = inject(StudyStore);
  private readonly prefs = inject(StudyPrefs);
  private readonly views = inject(MaterialViews);
  private readonly links = inject(StudyLmLinks);
  private readonly site = inject(OpenSite);
  private readonly tutor = inject(Tutor);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly element: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly session = inject(StudySession);
  protected readonly f = F;
  protected readonly types = MATERIAL_TYPES;
  protected readonly titles: Record<Panel, string> = {
    explain: 'Explain',
    study: 'Study session',
  };

  /** The material. */
  readonly id = input.required<string>();
  /** On screen, or only kept loaded. */
  readonly shown = input.required<boolean>();
  readonly back = input.required<BackTo>();
  protected readonly backTo = computed(() =>
    this.router.parseUrl(this.back().url),
  );

  protected readonly material = computed(() =>
    findMaterial(this.store.state(), this.id()),
  );
  private readonly url = computed(() => this.material()?.url ?? '');
  protected readonly address = computed(() => siteAddress(this.url()) ?? '');
  protected readonly host = computed(() => siteHost(this.url()));
  /** One of the platform's apps: it keeps one set of data, here or there. */
  protected readonly own = computed(() => isOwnSite(this.url()));
  protected readonly skill = computed(() =>
    materialSkill(
      this.store.state(),
      this.material() ?? { skills: [] },
      currentSkill(this.store.model()),
    ),
  );
  protected readonly inStudyLm = computed(() => this.links.has(this.skill()));
  protected readonly meta = computed(() => {
    const m = this.material();
    return m
      ? [m.by, m.hours ? `${F.h(m.hours)} h` : '', m.cost]
          .filter(Boolean)
          .join(' · ')
      : '';
  });

  // The site
  protected readonly frame = signal<FrameState>('loading');
  /** Counts the times the learner asked for the first page. */
  protected readonly starts = signal(0);
  /** There has been a connection to load it over; losing it later is fine. */
  protected readonly reached = signal(
    this.document.defaultView?.navigator.onLine !== false,
  );
  protected readonly opening = computed(
    () => this.reached() && this.frame() !== 'shown',
  );
  /** Nobody checked this site yet: the learner says whether it shows. */
  protected readonly asking = computed(
    () =>
      this.frame() === 'shown' && this.views.fit({ url: this.url() }) === 'ask',
  );

  // The side
  protected readonly timing = computed(() => this.session.isOn(this.id()));
  protected readonly panel = linkedSignal<string, Panel | null>({
    source: this.id,
    computation: () => null,
  });
  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  private readonly explainButton =
    viewChild<ElementRef<HTMLElement>>('explainButton');
  private readonly studyButton =
    viewChild<ElementRef<HTMLElement>>('studyButton');

  constructor() {
    // Opening the site starts timing it, once each time it's opened.
    const ready = computed(
      () => this.shown() && this.reached() && !!this.material(),
    );
    let started: string | null = null;
    effect(() => {
      const id = this.id();
      if (!this.shown()) started = null;
      if (!ready() || started === id) return;
      started = id;
      untracked(() => this.begin());
    });
    // Explain starts afresh with each material; an edit to one doesn't.
    effect(() => {
      this.id();
      untracked(() => {
        this.tutor.clear();
        this.tutor.material.set({
          title: this.material()?.title ?? '',
          skill: F.skill(this.skill(), this.store.state()),
        });
      });
    });
  }

  /** Something else is being timed: the side asks what to do with it. */
  private begin(): void {
    const m = this.material();
    if (!m || this.session.start(m, 'site')) return;
    this.panel.set('study');
    setTimeout(() => this.sheet()?.nativeElement.focus());
  }

  protected toggle(panel: Panel): void {
    this.closeMenus();
    this.panel.update((open) => (open === panel ? null : panel));
  }

  /** Closes the side, and gives the focus back to its button. */
  protected closePanel(): void {
    const button =
      this.panel() === 'explain' ? this.explainButton() : this.studyButton();
    this.panel.set(null);
    button?.nativeElement.focus();
  }

  protected firstPage(): void {
    this.closeMenus();
    this.starts.update((n) => n + 1);
  }

  /** It opens in a new tab as well: being there isn't being away. */
  protected opened(): void {
    this.closeMenus();
    if (this.timing()) this.session.setOutside(true);
  }

  protected shows(): void {
    this.prefs.setSite(this.host(), 'inside');
  }

  /**
   * This site belongs in its own tab from now on: the Study view opens it.
   * `opening` when the learner's press just did.
   */
  protected async moveOut(opening = false): Promise<void> {
    const m = this.material();
    if (!m) return;
    this.closeMenus();
    const host = this.host();
    if (opening) this.session.start(m, 'open');
    // A locked session may stay.
    if (!(await this.router.navigate(['/study', m.id]))) return;
    this.prefs.setSite(host, 'tab');
    this.site.close();
  }

  /** Escape closes the menu, else the side, except while typing. */
  protected escape(event: Event): void {
    const target = event.target;
    if (
      !this.shown() ||
      (target instanceof Element &&
        target.closest('input, select, textarea, dialog'))
    ) {
      return;
    }
    const menu = this.menu();
    if (menu) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    } else if (this.panel()) {
      this.closePanel();
    }
  }

  protected pressed(event: Event): void {
    const menu = this.menu();
    if (menu && !menu.contains(event.target as Node)) menu.open = false;
  }

  protected closeMenus(): void {
    const menu = this.menu();
    if (menu) menu.open = false;
  }

  private menu(): HTMLDetailsElement | null {
    return this.element.querySelector<HTMLDetailsElement>('details[open]');
  }
}
