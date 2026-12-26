import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Line icons for the construction module, drawn on a 24-unit grid. */
const PATHS = {
  home: 'M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10',
  library: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
  // Boxes on a rack: the park in 3D is the cube.
  stock: 'M4 3v18M20 3v18M4 11h16M4 19h16M7 6h4v5H7zM13 14h4v5h-4zM7 15h3v4H7z',
  guide: 'M5 21V4M5 4h11l-2 4 2 4H5M9 21h-4',
  plan: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  elements: 'M2 8h20M5 8v12M19 8v12M5 14c4 3 10 3 14 0M9 8V4h6v4',
  palms:
    'M12 21c0-5 0-9 1-12M13 9c-2-3-6-3-8-1 3-1 5 0 6 2M13 9c2-3 6-3 8-1-3-1-5 0-6 2M13 9c-1-3 0-5 2-6-1 2-1 4-1 6M13 9c-3-1-5 1-6 3',
  calc: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 7h8v3H8zM8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01',
  measure: 'M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  weather:
    'M8 4V2M3.5 6.5 2 5M14 5l-1.5 1.5M8 13a4 4 0 1 1 3.5-6M10 20h8a3 3 0 0 0 0-6 5 5 0 0 0-9.6 1A2.5 2.5 0 0 0 10 20z',
  safety: 'M4 15a8 8 0 0 1 16 0zM12 7v4M3 15h18v3H3z',
  more: 'M4 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M10.5 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M17 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  camera:
    'M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  out: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10',
  sync: 'M20 11a8 8 0 0 0-14-5L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4',
  flip: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  close: 'M6 6l12 12M18 6 6 18',
  diary:
    'M6 3h11a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h8M8 12h8M8 16h5',
  tests: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
  walls: 'M5 3h14v18H5zM9 7h.01M14 9h.01M10 12h.01M15 15h.01M9 17h.01',
  'park-3d': 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  paintball:
    'M4 4h16v16H4zM8 8h3v1.5H8zM13 14.5h3V16h-3zM15 7.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M6 16.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  houses: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  knots: 'M12 12c-3-3-7-3-7 0s4 3 7 0 7-3 7 0-4 3-7 0zM5 12H2M22 12h-3',
  signs:
    'M5 3h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 14v7M9 21h6M12 6l3 5H9z',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  log: 'M8 6h12M8 12h12M8 18h7M4 6h.01M4 12h.01M4 18h.01M18 15v3l2 1.5',
  resources:
    'M4 5h16v5H4zM4 14h16v5H4zM7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6',
  // A name badge: the people who work here, not the visitors.
  team: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 3h4v3h-4zM12 13.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 17.5a3.5 3.5 0 0 1 7 0',
  website:
    'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 8h18M6 5.5h.01M9 5.5h.01M7 12h10M7 16h6',
  requests: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5',
  screenings:
    'M3 8h18v12H3zM3 8l3-4h3l-3 4M10 8l3-4h3l-3 4M10.5 11.5v5l4.5-2.5z',
  howto:
    'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM10 9v6l5-3z',
  // A QR code in a scanner's corners: tickets checked at the gate.
  gate: 'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M7 7h4v4H7zM13 13h4v4h-4zM13 7h4M7 13v4M15 10h2',
  // A tent, its door and its ropes.
  camps: 'M12 4 3 20h18zM12 4l-1.5-2M12 4l1.5-2M12 12l4 8M12 12l-4 8',
  // A graduate's cap and its tassel.
  courses: 'M12 5 2 10l10 5 10-5zM6 12v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 10v6',
  notifications: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4M12 5V3',
  // Two people coming in.
  visitors:
    'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M16.5 11.5a2.5 2.5 0 1 0 0-5M16 14.2a5 5 0 0 1 5.5 4.8v1',
  // Someone's place on a map, and a colleague beside it.
  teammates:
    'M9 21c-3.5-4-5.5-7-5.5-10a5.5 5.5 0 0 1 11 0c0 3-2 6-5.5 10zM9 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15.5 19v-1a3 3 0 0 1 6 0v1',
  // A triangle that asks for a look.
  alert: 'M12 4 2.5 20h19zM12 10v5M12 17.5h.01',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 17h.01',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3 21 21',
  fold: 'M6 9l6 6 6-6',
  // A window with its side bar: the menu narrows or widens.
  sidebar:
    'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9 4v16',
  // A month's page, with a day marked on it.
  calendar:
    'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 10h18M8 3v4M16 3v4M14 14h3v3h-3z',
  // A list with ticks.
  tasks:
    'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9',
  add: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
} as const;

export type BuildIconName = keyof typeof PATHS;

@Component({
  selector: 'ga-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path [attr.d]="paths[name()]" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      inline-size: 1.5em;
      block-size: 1.5em;
      flex: none;
    }
    svg {
      inline-size: 100%;
      block-size: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class BuildIcon {
  readonly name = input.required<BuildIconName>();
  protected readonly paths = PATHS;
}
