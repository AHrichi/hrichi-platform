import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  input,
  signal,
  untracked,
} from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { findMaterial } from '@ah/products/studytrack/domain';
import { VIEWS } from '../shell/views';
import { StudyStore } from '../state/study-store';
import { MaterialViews } from './material-views';
import { StudySession } from './study-session';

/** Where a view that fills the screen goes back to. */
export interface BackTo {
  /** An address in the app, with its query. */
  readonly url: string;
  /** The view's name; empty for one that has none, such as a book. */
  readonly label: string;
}

export const LEARN: BackTo = { url: '/learn', label: 'Learn' };

/**
 * The address the learner came from, while the router opens the next one.
 * Null after a reload, or when the app was opened right here.
 */
export function cameFrom(router: Router): BackTo | null {
  const url = router
    .currentNavigation()
    ?.previousNavigation?.finalUrl?.toString();
  if (!url) return null;
  const path = url.split(/[?#]/)[0];
  const view = VIEWS.find((v) => path === `/${v.path}`);
  return { url, label: view?.label ?? '' };
}

/**
 * The website open in the app (ADR-0060). A browser loads a frame again
 * whenever it leaves the page, and the site would forget where you were:
 * so the shell draws the site, not the route, and while its material is
 * being timed it stays loaded out of sight, ready to come back to.
 */
@Injectable({ providedIn: 'root' })
export class OpenSite {
  private readonly session = inject(StudySession);
  /** The material whose site is loaded, if any. */
  private readonly loaded = signal<string | null>(null);
  readonly id = this.loaded.asReadonly();
  private readonly onScreen = signal(false);
  readonly shown = this.onScreen.asReadonly();
  private readonly from = signal<BackTo>(LEARN);
  /** The view to go back to: the last one with a tab. */
  readonly back = this.from.asReadonly();
  private readonly timed = computed(() => {
    const s = this.session.current();
    return s?.kind === 'site' ? s.id : null;
  });

  constructor() {
    // Out of sight and no longer timed, it has no reason to run.
    effect(() => {
      const id = this.loaded();
      if (id && !this.onScreen() && this.timed() !== id) this.loaded.set(null);
    });
  }

  show(id: string, from: BackTo | null): void {
    if (from?.label) this.from.set(from);
    else if (id !== this.loaded()) this.from.set(LEARN);
    this.loaded.set(id);
    this.onScreen.set(true);
  }

  hide(): void {
    this.onScreen.set(false);
  }

  /** Out of sight, and gone. */
  close(): void {
    this.onScreen.set(false);
    this.loaded.set(null);
  }
}

/**
 * The address of a website in the app, `/site/:id`. It only says which one
 * is on screen: the shell draws it (see `OpenSite`).
 */
@Component({
  selector: 'st-site',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class SiteScreen {
  /** The material's id, from the route. */
  readonly id = input.required<string>();

  constructor() {
    const site = inject(OpenSite);
    const from = cameFrom(inject(Router));
    effect(() => {
      const id = this.id();
      untracked(() => site.show(id, from));
    });
    inject(DestroyRef).onDestroy(() => site.hide());
  }
}

/** A site that can't show here opens from the Study view, which says why. */
export const siteGuard: CanActivateFn = (route) => {
  const id = route.paramMap.get('id') ?? '';
  const views = inject(MaterialViews);
  const router = inject(Router);
  const m = findMaterial(inject(StudyStore).state(), id);
  return m && views.inApp(m) ? true : router.createUrlTree(['/study', id]);
};
