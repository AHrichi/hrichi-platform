import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BuildI18n } from './build-i18n';
import { BuildStore } from './build-store';

/** The construction module's frame: its own menu, then the screen. */
@Component({
  selector: 'ga-build-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let n = i18n.t().nav;
    <nav class="subnav" [attr.aria-label]="n.label">
      @for (link of links; track link.path) {
        <a
          [routerLink]="link.path"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: link.path === '/build' }"
          ariaCurrentWhenActive="page"
          >{{ n[link.key] }}</a
        >
      }
    </nav>
    <router-outlet />
  `,
  styles: `
    :host {
      display: block;
    }
    .subnav {
      display: flex;
      gap: var(--space-1);
      margin: 0 0 var(--space-4);
      padding-block-end: var(--space-2);
      overflow-x: auto;
      border-block-end: 1px solid var(--color-border-default);
      scrollbar-width: thin;
    }
    .subnav a {
      flex: none;
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-sm);
      color: var(--color-text-default);
      text-decoration: none;
      white-space: nowrap;
    }
    .subnav a:hover {
      background: var(--color-bg-surface);
    }
    .subnav a.active {
      background: var(--color-accent-subtle, var(--color-bg-surface));
      font-weight: var(--font-weight-semibold);
    }
  `,
})
export class BuildLayout {
  protected readonly i18n = inject(BuildI18n);
  protected readonly links = [
    { path: '/build', key: 'home' },
    { path: '/build/library', key: 'library' },
    { path: '/build/stock', key: 'stock' },
    { path: '/build/elements', key: 'elements' },
    { path: '/build/palms', key: 'palms' },
    { path: '/build/calc', key: 'calc' },
    { path: '/build/measure', key: 'measure' },
    { path: '/build/weather', key: 'weather' },
    { path: '/build/safety', key: 'safety' },
  ] as const;

  constructor() {
    void inject(BuildStore).start();
  }
}
