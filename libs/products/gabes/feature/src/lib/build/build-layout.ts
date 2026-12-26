import { Presence } from '../park/presence';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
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
import { NgTemplateOutlet } from '@angular/common';
import { AhSegmentedControl } from '@ah/ui';
import { filter, map } from 'rxjs';
import { ParkSession } from '../park/park-session';
import { TeamNotifications } from './notifications/team-notifications';
import { GABES_LANGUAGES } from '../i18n/gabes-i18n';
import { ThemePicker } from '../shell/theme-picker';
import {
  type AreaKey,
  AREAS,
  areaOf,
  litBy,
  type MenuArea,
  type NavItem,
  pagesIn,
} from './app-areas';
import { BuildI18n } from './build-i18n';
import { BuildStore } from './build-store';
import { CalendarStore } from './calendar/calendar-store';
import { CoursesWaiting } from './courses/courses-waiting';
import { BuildIcon } from './shared/build-icon';
import { TeammatesBar } from './teammates/teammates-bar';

export type { NavItem, NavKey } from './app-areas';

const UNFOLDED = 'gabes-menu-open';
const NARROW = 'gabes-menu-narrow';

/** The side menu as this device left it: wide, or icons only. */
function savedNarrow(): boolean {
  try {
    return localStorage.getItem(NARROW) === '1';
  } catch {
    return false;
  }
}

/** The areas left open in the side menu: the visitors' at first. */
function savedUnfolded(): ReadonlySet<AreaKey> {
  try {
    const kept = JSON.parse(localStorage.getItem(UNFOLDED) ?? 'null');
    return new Set<AreaKey>(Array.isArray(kept) ? kept : ['visitors']);
  } catch {
    return new Set<AreaKey>(['visitors']);
  }
}

/**
 * The app's frame (ADR-0039, ADR-0052). On a tablet or desktop, the side
 * menu: each area with its pages under it, the one on screen always open. On a phone, the four areas in a bar within
 * reach of a thumb, each opening its own page of tiles, and a Menu for the
 * account (the team, who is signed in, sign-out). Both come from
 * `app-areas.ts`.
 */
@Component({
  selector: 'ga-build-layout',
  imports: [
    AhSegmentedControl,
    BuildIcon,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TeammatesBar,
    ThemePicker,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-layout.html',
  styleUrl: './build-layout.scss',
})
export class BuildLayout {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly session = inject(ParkSession);
  private readonly router = inject(Router);

  /** The menus, without what this person may not open. */
  private readonly mayOpen = (i: NavItem) =>
    !i.needs || this.session.can(i.needs);
  protected readonly areas = computed(() =>
    AREAS.map((area) => ({
      ...area,
      pages: pagesIn(area.key).filter(this.mayOpen),
    })).filter((area) => area.key === 'today' || area.pages.length > 0),
  );
  protected readonly languages = GABES_LANGUAGES.map((l) => ({
    value: l.id,
    label: l.nativeName,
  }));
  private readonly open = signal(savedUnfolded());
  /** The side menu shows only its icons: more room for the page. */
  protected readonly narrow = signal(savedNarrow());

  private readonly calendar = inject(CalendarStore);
  private readonly answers = computed(() =>
    this.session.can('bookings.manage'),
  );
  private readonly teaches = computed(() => this.session.can('courses.manage'));
  private readonly undated = inject(CoursesWaiting);
  /** All that needs someone, on a day or on none: on the Visitors tab. */
  protected readonly waiting = computed(
    () =>
      (this.answers() ? this.calendar.looks().length : 0) +
      this.undated.count(),
  );
  protected readonly accountPages = computed(() =>
    pagesIn('account').filter(this.mayOpen),
  );
  protected readonly moreOpen = signal(false);
  protected readonly signOutRefused = signal(false);
  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  private opener: HTMLElement | null = null;

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  /** The area the page on screen is in: its tab is lit. */
  protected readonly current = computed(() => areaOf(this.url()));
  /** The calendar takes all the room a big screen has. */
  protected readonly wide = computed(() =>
    /^\/calendar(?:[?#]|$)/.test(this.url()),
  );
  /** The Teammates page says itself what is shared. */
  protected readonly onTeammates = computed(() =>
    /^\/today\/teammates(?:[?#]|$)/.test(this.url()),
  );
  /** The Menu lights up while one of its pages is open. */
  protected readonly inMenu = computed(
    () =>
      this.current() === 'account' ||
      /^\/(?:account|tour)(?:[/?#]|$)/.test(this.url()),
  );
  protected readonly litBy = litBy;

  constructor() {
    // Here for its hold on sign-out, and to keep this phone's notifications.
    void inject(TeamNotifications).keep();
    inject(Presence).keep();
    void this.store.start();
    effect(() => {
      if (this.answers()) untracked(() => void this.calendar.look());
    });
    effect(() => {
      if (this.teaches()) untracked(() => void this.undated.look());
    });
  }

  /** The area on screen is always open, whatever was folded. */
  protected unfolded(area: MenuArea): boolean {
    return this.open().has(area) || this.current() === area;
  }

  protected toggleArea(area: MenuArea): void {
    this.open.update((all) => {
      const next = new Set(all);
      if (!next.delete(area)) next.add(area);
      return next;
    });
    try {
      localStorage.setItem(UNFOLDED, JSON.stringify([...this.open()]));
    } catch {
      // Not remembered: the visitors' pages are open next time.
    }
  }

  protected toggleNarrow(): void {
    this.narrow.update((n) => !n);
    try {
      localStorage.setItem(NARROW, this.narrow() ? '1' : '0');
    } catch {
      // Private mode: the menu stays as it is for this visit.
    }
  }

  protected toggleMore(trigger: HTMLElement): void {
    if (this.moreOpen()) {
      this.closeMore();
      return;
    }
    this.opener = trigger;
    this.moreOpen.set(true);
    setTimeout(() => {
      const sheet = this.sheet()?.nativeElement;
      (sheet?.querySelector<HTMLElement>('a') ?? sheet)?.focus();
    });
  }

  protected closeMore(): void {
    if (!this.moreOpen()) return;
    this.moreOpen.set(false);
    this.opener?.focus();
    this.opener = null;
  }

  /** Refused while this person's events wait: they'd be sent as no one. */
  protected async signOut(): Promise<void> {
    const done = await this.session.signOut();
    this.signOutRefused.set(!done);
    // Why not is a sentence: it needs the menu's full width.
    if (!done) this.narrow.set(false);
    if (done) {
      this.moreOpen.set(false);
      await this.router.navigateByUrl('/sign-in');
    }
  }
}
