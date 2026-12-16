import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { Router } from '@angular/router';
import { TourHost, type TourRoute } from '@ah/platform/tour';
import { GabesI18n } from '../i18n/gabes-i18n';
import { TourVideoPlayer } from './tour-video-player';
import { tourStepText } from './tour-text';

/**
 * What a running tour puts on screen: the ring and step card
 * (`<ah-tour-host>`) and the floating demo video. The shell defers it
 * until a tour starts, so its words and videos don't load with the app.
 */
@Component({
  selector: 'ga-tour-layer',
  imports: [TourHost, TourVideoPlayer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ga-tour-video-player />
    <ah-tour-host
      [text]="text()"
      [lang]="i18n.lang()"
      [dir]="i18n.lang() === 'ar' ? 'rtl' : 'ltr'"
      [root]="root()"
      [insets]="insets"
      [navigate]="navigate"
    />
  `,
})
export class TourLayer {
  protected readonly i18n = inject(GabesI18n);
  private readonly router = inject(Router);
  /** Where the tour's targets live. */
  readonly root = input.required<HTMLElement>();

  protected readonly text = computed(() => tourStepText(this.i18n.lang()));

  /** A step's screen, from the app's root. */
  protected readonly navigate = (route: TourRoute) =>
    this.router.navigate(['/' + route.path], { queryParams: route.query });

  /** The bands the card keeps clear of: the build module's phone bar. */
  protected readonly insets = () => {
    const bar = globalThis.document?.querySelector<HTMLElement>(
      'ga-build-layout nav.bottom',
    );
    return { top: 0, bottom: bar?.offsetParent ? bar.offsetHeight : 0 };
  };
}
