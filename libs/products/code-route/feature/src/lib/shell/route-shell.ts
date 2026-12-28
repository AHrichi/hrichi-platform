import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AhSegmentedControl } from '@ah/ui';
import { type Lang, LANGUAGES, RouteI18n } from '../i18n/route-i18n';
import { CrIcon, type IconName } from '../ui/icon';
import { MenuDetails } from '../ui/menu-details';
import { WholeScreen } from '../ui/whole-screen';

interface Place {
  readonly path: string;
  readonly name: string;
  readonly icon: IconName;
}

/** The app's frame: its name, five places to go, the language, the page. */
@Component({
  selector: 'cr-shell',
  imports: [
    AhSegmentedControl,
    CrIcon,
    MenuDetails,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './route-shell.html',
  styleUrl: './route-shell.scss',
})
export class RouteShell {
  protected readonly i18n = inject(RouteI18n);
  protected readonly languages = LANGUAGES;
  protected readonly covered = inject(WholeScreen).on;
  private readonly langs = viewChild.required('langs', { read: MenuDetails });

  /** Relative, because the portfolio opens the app under its own address. */
  protected readonly places = computed<readonly Place[]>(() => {
    const t = this.i18n.t().app;
    return [
      { path: './', name: t.home, icon: 'home' },
      { path: 'drive', name: t.drive, icon: 'wheel' },
      { path: 'course', name: t.code, icon: 'book' },
      { path: 'tests', name: t.practice, icon: 'test' },
      { path: 'progress', name: t.progress, icon: 'chart' },
    ];
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const t = this.i18n.t().app;
      title.setTitle(`${t.name} · ${t.tagline}`);
    });
  }

  protected setLanguage(lang: Lang): void {
    this.i18n.setLanguage(lang);
    this.langs().close();
  }
}
