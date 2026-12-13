import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { ElementKind } from '@ah/products/gabes/domain';

/**
 * A line drawing for each kind of game (ADR-0037), on a 24-unit grid:
 * on the plan, in the add tray and on the games page, so a tower looks
 * like a tower and a net like a net, not like another square.
 */
export const KIND_ICONS: Readonly<Record<ElementKind, string>> = {
  tower:
    'M8 22 11 3h2l3 19M9.2 15h5.6M10 10h4M5 22h14M9.2 15 14 10M14.8 15 10 10',
  platform: 'M2 9h20v3H2zM5 12v9M19 12v9M12 12v9M2 9l3-4h14l3 4',
  'cable-span': 'M2 7q10 9 20 0M2 7v13M22 7v13M1 20h4M19 20h4',
  zipline:
    'M2 4l20 9M11 8.5v4M9 12.5h4M11 12.5v5M11 17.5l-2 4M11 17.5l2 4M8 14.5h6',
  bridge:
    'M2 8q10 7 20 0M2 14q10 7 20 0M6 10.5v5.5M10 12v6.5M14 12v6.5M18 10.5v5.5',
  net: 'M3 4h18v16H3zM3 9.3h18M3 14.7h18M8.3 4v16M15.7 4v16',
  ladder: 'M7 2v20M17 2v20M7 6h10M7 10h10M7 14h10M7 18h10',
  pole: 'M12 2v19M7 22h10M9 6h6M12 2l-3 2M12 2l3 2',
  'ground-anchor': 'M12 2v12M7 9l5 5 5-5M3 17h18M6 20l2-3M11 20l2-3M16 20l2-3',
  other:
    'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
};

/** A palm seen from the side: fronds over a trunk. */
export const PALM_ICON =
  'M12 9v13M9 22h6M12 9C10 5 5 4 2 6M12 9c2-4 7-5 10-3M12 9C8 8 4 11 3 15M12 9c4-1 8 2 9 6M12 9c-1-3 0-6 2-7';

@Component({
  selector: 'ga-kind-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path [attr.d]="d()" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      inline-size: 1.25em;
      block-size: 1.25em;
      flex: none;
    }
    svg {
      inline-size: 100%;
      block-size: 100%;
    }
    path {
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class KindIcon {
  readonly kind = input<ElementKind | 'palm'>('other');
  protected readonly d = computed(() => {
    const k = this.kind();
    return k === 'palm' ? PALM_ICON : KIND_ICONS[k];
  });
}
