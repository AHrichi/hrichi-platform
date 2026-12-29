import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

/** One line drawing per thing, on a 24-unit square. */
const ICONS = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  wheel:
    'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM3.5 10.5L10 12M20.5 10.5L14 12M12 14v7',
  book: 'M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2zM12 6v14',
  test: 'M8 4h8v3H8zM8 5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 14l2 2 4-5',
  chart: 'M4 20h16M7 16v-3M12 16V8M17 16V4',
  language:
    'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM4 12h16M12 4c2.5 2.5 3.5 5 3.5 8s-1 5.5-3.5 8c-2.5-2.5-3.5-5-3.5-8s1-5.5 3.5-8z',
  close: 'M6 6l12 12M18 6L6 18',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4.5l12 7.5-12 7.5z',
  view: 'M2.5 12C5 7.5 8.5 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-6 6.5-9.5 6.5s-7-2-9.5-6.5zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  sound:
    'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  back: 'M4 12h16M10 6l-6 6 6 6',
  left: 'M14.5 5l-7 7 7 7',
  right: 'M9.5 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  key: 'M8 8.5a4 4 0 1 1 0 7 4 4 0 0 1 0-7zM11.5 12H21v3M17 12v2.5',
  brake:
    'M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM5 6a8.5 8.5 0 0 0 0 12M19 6a8.5 8.5 0 0 1 0 12M12 9v3.5M12 15v.1',
  heat: 'M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0zM12 9v7',
  battery: 'M3 8h18v10H3zM6 8V6h3v2M15 8V6h3v2M6.5 13h4M14 13h4M16 11v4',
  engine:
    'M7 9h3V7h5v2h2l2 2.5V17h-7l-2 2H7v-2H5v-6h2zM8.5 5h8M3 11v4M21.5 11v5',
  garage: 'M3 20V9l9-5 9 5v11M6.5 20v-8h11v8M6.5 16h11',
  bolt: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  repeat:
    'M5 11a7 7 0 0 1 12-4l2 2M19 4v5h-5M19 13a7 7 0 0 1-12 4l-2-2M5 20v-5h5',
} as const;

export type IconName = keyof typeof ICONS;

/** A small picture beside a word that says the same: never on its own. */
@Component({
  selector: 'cr-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path [attr.d]="path()" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      flex: none;
      inline-size: 1.25rem;
      block-size: 1.25rem;
    }

    svg {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      fill: none;
      stroke: currentcolor;
      stroke-width: 1.75;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class CrIcon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => ICONS[this.name()]);
}
