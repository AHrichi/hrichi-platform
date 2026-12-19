import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  signal,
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
import { filter, map } from 'rxjs';
import type { AppPermission } from '@ah/products/gabes/domain';
import { ParkSession } from '../park/park-session';
import { BuildI18n } from './build-i18n';
import { BuildStore } from './build-store';
import { BuildIcon, type BuildIconName } from './shared/build-icon';

export type NavKey =
  | 'home'
  | 'guide'
  | 'library'
  | 'stock'
  | 'plan'
  | 'elements'
  | 'palms'
  | 'calc'
  | 'measure'
  | 'tests'
  | 'diary'
  | 'weather'
  | 'safety'
  | 'howto'
  | 'knots'
  | 'walls'
  | 'park-3d'
  | 'paintball'
  | 'houses'
  | 'signs'
  | 'team';

export interface NavItem {
  readonly key: NavKey;
  readonly path: string;
  readonly icon: BuildIconName;
}

/**
 * Pages only some people may open: their menu entries and overview tiles
 * are left out for everyone else (the route's guard and the database
 * refuse them anyway).
 */
export const NAV_NEEDS: Partial<Record<NavKey, AppPermission>> = {
  team: 'staff.manage',
};

const item = (key: NavKey, icon: BuildIconName = key as BuildIconName) => ({
  key,
  icon,
  path: key === 'home' ? '/build' : `/build/${key}`,
});

/** On a phone: these five in the bottom bar, the rest under "More". */
export const PRIMARY: readonly NavItem[] = [
  item('home'),
  item('plan'),
  item('palms'),
  item('calc'),
  item('measure'),
];
export const SECONDARY: readonly NavItem[] = [
  item('guide'),
  item('elements'),
  item('diary'),
  item('stock'),
  item('tests'),
  item('library'),
  item('weather'),
  item('safety'),
  item('howto'),
  item('knots'),
  item('walls'),
  item('park-3d'),
  item('paintball'),
  item('houses'),
  item('signs'),
  item('team'),
];

/**
 * The construction module's frame. On a desktop or tablet, a menu down the
 * side; on a phone, a bar at the bottom within reach of a thumb, and the rest
 * under "More". The account (who is signed in, sign-out) lives here too.
 */
/** The side menu, in the order of the work. */
export const SIDE_MENU: readonly NavItem[] = [
  item('home'),
  item('guide'),
  item('plan'),
  item('park-3d'),
  item('elements'),
  item('palms'),
  item('calc'),
  item('measure'),
  item('tests'),
  item('diary'),
  item('stock'),
  item('library'),
  item('weather'),
  item('safety'),
  item('howto'),
  item('knots'),
  item('walls'),
  item('paintball'),
  item('houses'),
  item('signs'),
  item('team'),
];

@Component({
  selector: 'ga-build-layout',
  imports: [
    BuildIcon,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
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
  private readonly mayOpen = (i: NavItem) => {
    const need = NAV_NEEDS[i.key];
    return !need || this.session.can(need);
  };
  protected readonly all = computed(() => SIDE_MENU.filter(this.mayOpen));
  protected readonly primary = PRIMARY;
  protected readonly secondary = computed(() => SECONDARY.filter(this.mayOpen));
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
  /** "More" lights up while one of its screens is open. */
  protected readonly inSecondary = computed(() =>
    SECONDARY.some((i) => this.url().startsWith(i.path)),
  );

  constructor() {
    void this.store.start();
  }

  protected exact(path: string): boolean {
    return path === '/build';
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
    if (done) {
      this.moreOpen.set(false);
      await this.router.navigateByUrl('/sign-in');
    }
  }
}
