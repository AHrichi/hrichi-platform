import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

/** One line drawing per place, on a 24-unit square. */
const ICONS = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  badge:
    'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM7.5 17.5a4.5 4.5 0 0 1 9 0',
  book: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  // A ticket.
  events:
    'M5 6h14a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4V7a1 1 0 0 1 1-1zM14 6v2M14 11v2M14 16v2',
  games: 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 2v6M12 16v6M2 12h6M16 12h6',
  progress: 'M4 20h16M7 16v-3M12 16V8M17 16V4',
  // Three steps to stand on.
  board: 'M9 20V8h6v12M3 20v-7h6M15 11h6v9M2 20h20',
  friends:
    'M9 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM3 19a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.5M17.5 13.5A6 6 0 0 1 21 19',
  // Someone tall and someone small.
  family:
    'M8 4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3.5 20v-3a4.5 4.5 0 0 1 9 0v3M17 11a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM14.5 20v-.5a2.5 2.5 0 0 1 5 0v.5',
  clan: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z',
  inbox:
    'M4 13l2-8h12l2 8v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h5a3 3 0 0 0 6 0h5',
  today: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8v4l3 2',
  counter:
    'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10',
  // A big top with its flag.
  arena:
    'M12 3v4M12 3h3l-1 1 1 1h-3M12 7c-2.5 3-5.5 4.5-9 5.5V20h18v-7.5C17.5 11.5 14.5 10 12 7zM10 20v-4a2 2 0 0 1 4 0v4',
  workshop:
    'M20 7.5a4.5 4.5 0 0 1-6 5L7.5 19A1.8 1.8 0 0 1 5 16.5L11.5 10a4.5 4.5 0 0 1 5-6L14 6.5 14.5 9.5 17.5 10z',
  guides:
    'M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2zM12 6v14',
  venue:
    'M5 20V5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v15M3 20h18M9 8h1M14 8h1M9 12h1M14 12h1M10 20v-4h4v4',
  language:
    'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM4 12h16M12 4c2.5 2.5 3.5 5 3.5 8s-1 5.5-3.5 8c-2.5-2.5-3.5-5-3.5-8s1-5.5 3.5-8z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  search: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM16 16l4.5 4.5',
} as const;

export type IconName = keyof typeof ICONS;

/** A small picture beside a word that says the same: never on its own. */
@Component({
  selector: 'lt-icon',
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
      inline-size: 1.5rem;
      block-size: 1.5rem;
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
export class LtIcon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => ICONS[this.name()]);
}
