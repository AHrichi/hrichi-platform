import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { Lang } from '@ah/products/gabes/domain';
import { AhSegmentedControl } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GABES_LANGUAGES, GabesI18n } from '../i18n/gabes-i18n';

/** The app's frame: the name, the places to go, the language, the page. */
@Component({
  selector: 'ga-shell',
  imports: [AhSegmentedControl, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gabes-shell.html',
  styleUrl: './gabes-shell.scss',
})
export class GabesShell {
  protected readonly i18n = inject(GabesI18n);
  protected readonly isDemo = inject(ParkBoard).isDemo;
  protected readonly languages = GABES_LANGUAGES.map((l) => ({
    value: l.id,
    label: l.nativeName,
  }));

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(this.i18n.t().app.name));
  }

  protected setLanguage(lang: Lang): void {
    this.i18n.setLanguage(lang);
  }
}
