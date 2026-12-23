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
import { ParkSession } from '../park/park-session';
import { TeamNotifications } from './notifications/team-notifications';
import { AREAS, areaOf, type NavItem, pagesIn } from './app-areas';
import { BuildI18n } from './build-i18n';
import { BuildStore } from './build-store';
import { BuildIcon } from './shared/build-icon';

export type { NavItem, NavKey } from './app-areas';

/**
 * The app's frame (ADR-0039). On a tablet or desktop, the side menu: each
 * area with its pages under it. On a phone, the four areas in a bar within
 * reach of a thumb, each opening its own page of tiles, and a Menu for the
 * account (the team, who is signed in, sign-out). Both come from
 * `app-areas.ts`.
 */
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
  private readonly mayOpen = (i: NavItem) =>
    !i.needs || this.session.can(i.needs);
  protected readonly areas = computed(() =>
    AREAS.map((area) => ({
      ...area,
      pages: pagesIn(area.key).filter(this.mayOpen),
    })),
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
  /** The Menu lights up while one of its pages is open. */
  protected readonly inMenu = computed(() => this.current() === 'account');

  constructor() {
    // Here for its hold on sign-out, and to keep this phone's notifications.
    void inject(TeamNotifications).keep();
    void this.store.start();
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
