import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PreferencesStore } from '@ah/shared/state';

@Component({
  selector: 'ah-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    const preferences = inject(PreferencesStore);
    const doc = inject(DOCUMENT);
    afterNextRender(() => {
      preferences.restore();
      // Study Track is English only (ADR-0034). restore() also applies the
      // portfolio's language, stored or the browser's, which would mark this
      // page French or turn it right to left. Keep the theme, undo the language.
      doc.documentElement.setAttribute('lang', 'en');
      doc.documentElement.setAttribute('dir', 'ltr');
    });
  }
}
