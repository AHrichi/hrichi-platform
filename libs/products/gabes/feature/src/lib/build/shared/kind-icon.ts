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
  'plank-steps':
    'M2 8h20M2 8v13M22 8v13M5 11h3v3H5zM10.5 11h3v3h-3zM16 11h3v3h-3zM6.5 8v3M12 8v3M17.5 8v3',
  'hanging-beams': 'M2 5h20M5 5v14M9.5 5v12M14.5 5v14M19 5v12',
  'hanging-logs':
    'M2 4h20M5 4l1 9M11 4l-1 9M13 4l1 9M19 4l-1 9M3 13h8.5v2.5H3zM12.5 13H21v2.5h-8.5z',
  barrel: 'M2 12h4M18 12h4M6 7h12v10H6zM6 10.3h12M6 13.7h12M9 7v10M15 7v10',
  ladder: 'M7 2v20M17 2v20M7 6h10M7 10h10M7 14h10M7 18h10',
  stairs: 'M2 21h5v-4h4v-4h4V9h4V5h3M2 15 16 1',
  pole: 'M12 2v19M7 22h10M9 6h6M12 2l-3 2M12 2l3 2',
  'climbing-wall':
    'M4 2h16v20H4zM8 6.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M13.5 9.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M7.5 13a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M13 16.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0',
  'paintball-field':
    'M3 3h18v18H3zM7 7h4v1.5H7zM13 15.5h4V17h-4zM15 6.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M6 16.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M3 12h18',
  'ground-anchor': 'M12 2v12M7 9l5 5 5-5M3 17h18M6 20l2-3M11 20l2-3M16 20l2-3',
  other:
    'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  fence:
    'M3 21V8l2-2.5L7 8v13M10 21V8l2-2.5L14 8v13M17 21V8l2-2.5L21 8v13M2 11h20M2 17h20',
  'trunk-guard':
    'M12 2v20M7 22V13M9.5 22V12M14.5 22V12M17 22V13M6 15h12M6 19h12',
  'main-gate':
    'M3 21V11a9 9 0 0 1 18 0v10M12 4v17M2 21h20M9.5 14v2.5M14.5 14v2.5',
  'side-gate': 'M6 21V3h12v18M3 21h18M15 11.5v1.5',
  toilet:
    'M5 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 9h4v6H8v6H6v-6H5zM17 9l2.5 7h-5zM16 16v5M18 16v5M12 3v18',
  kitchen:
    'M4 11h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM2 11h20M9 3c-1.2 2 1.2 3 0 5.5M14 3c-1.2 2 1.2 3 0 5.5',
  'meeting-room':
    'M3 14h18M6 14v7M18 14v7M3 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  house: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  // A screen on two legs over two rows of chairs.
  cinema:
    'M3 3h18v8H3zM6 11v3M18 11v3M4 17h3M10.5 17h3M17 17h3M4 21h3M10.5 21h3M17 21h3',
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
