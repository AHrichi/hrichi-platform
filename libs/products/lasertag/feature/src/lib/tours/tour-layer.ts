import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { TourHost, type TourRoute, TourService } from '@ah/platform/tour';
import { BarqI18n } from '../i18n/barq-i18n';
import { tourWords } from './tour-words';

/** What a running tour puts on screen; the shell loads it with the first one. */
@Component({
  selector: 'lt-tour-layer',
  imports: [TourHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ah-tour-host
      [text]="words().text"
      [lang]="words().lang"
      [dir]="words().lang === 'ar' ? 'rtl' : 'ltr'"
      [insets]="insets"
      [navigate]="navigate"
    />
  `,
})
export class TourLayer {
  private readonly i18n = inject(BarqI18n);
  private readonly tour = inject(TourService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly words = computed(() =>
    tourWords(this.tour.active()?.definition.id ?? 'team', this.i18n.lang()),
  );
  /** The header stays on top while the page scrolls under it. */
  protected readonly insets = () => ({
    top: this.header()?.offsetHeight ?? 0,
    bottom: 0,
  });
  protected readonly navigate = (route: TourRoute) =>
    this.router.navigateByUrl(route.path);

  private header(): HTMLElement | null {
    return this.document.querySelector('lt-shell > .header');
  }
}
