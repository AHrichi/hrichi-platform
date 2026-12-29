import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
} from '@angular/core';
import { Router } from '@angular/router';
import { TourHost, type TourRoute } from '@ah/platform/tour';
import { BarqI18n } from '../i18n/barq-i18n';
import { TourStarter } from './tour-starter';

/** What a running tour puts on screen; the frame loads it with the first one. */
@Component({
  selector: 'lt-tour-layer',
  imports: [TourHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (words(); as own) {
      <ah-tour-host
        [text]="own.text"
        [lang]="own.lang"
        [dir]="own.lang === 'ar' ? 'rtl' : 'ltr'"
        [insets]="insets"
        [navigate]="navigate"
      />
    }
  `,
})
export class TourLayer {
  private readonly i18n = inject(BarqI18n);
  private readonly starter = inject(TourStarter);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly words = computed(
    () => this.starter.tour()?.words(this.i18n.lang(), this.injector) ?? null,
  );
  /** The header stays on top; on a phone, the places stay at the bottom. */
  protected readonly insets = () => ({
    top: this.height('lt-app-frame > .header'),
    bottom: this.height('.bar'),
  });
  protected readonly navigate = (route: TourRoute) =>
    this.router.navigateByUrl(route.path);

  private height(selector: string): number {
    const element = this.document.querySelector<HTMLElement>(selector);
    if (!element) return 0;
    const stays = selector !== '.bar' || isFixed(element);
    return stays ? element.offsetHeight : 0;
  }
}

/** The places sit in the header or the page on a wider screen. */
function isFixed(element: HTMLElement): boolean {
  return getComputedStyle(element).position === 'fixed';
}
