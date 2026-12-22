import type { StationScene } from '@ah/products/gabes/domain/signs';

/** The station badges' page (signs addendum, 2026-12-22). */
export interface StationCopy {
  readonly title: string;
  readonly lead: string;
  readonly open: string;
  readonly openHint: string;
  readonly back: string;
  readonly setName: string;
  readonly defaultName: string;
  readonly diameter: string;
  readonly diameterHint: string;
  readonly stations: string;
  readonly station: (label: string) => string;
  readonly number: string;
  readonly noNumber: string;
  readonly noNumberHint: string;
  readonly scene: string;
  readonly people: string;
  readonly peopleHint: string;
  readonly clip: string;
  readonly clipHint: string;
  readonly remove: string;
  readonly moveUp: string;
  readonly moveDown: string;
  readonly add: string;
  readonly addFeature: string;
  readonly fromPlan: string;
  readonly fromPlanHint: string;
  readonly fromPlanNone: string;
  readonly reset: string;
  readonly resetQ: string;
  readonly resetYes: string;
  readonly keep: string;
  readonly duplicate: (n: string) => string;
  readonly pictures: string;
  readonly picturesLead: string;
  readonly drawn: string;
  readonly yours: string;
  readonly usePicture: string;
  readonly useDrawing: string;
  readonly tooBig: string;
  readonly notImage: string;
  readonly print: string;
  readonly pdf: string;
  readonly png: string;
  readonly svg: string;
  readonly making: string;
  readonly saved: string;
  readonly keptHere: string;
  readonly scenes: Readonly<Record<StationScene, string>>;
  /** What a screen reader says for one badge. */
  readonly badgeLabel: (
    number: string,
    scene: string,
    people: number,
    clip: boolean,
  ) => string;
}

export const STATION_EN: StationCopy = {
  title: 'Course station badges',
  lead: 'One round badge for each station of the course: its number, how many may be on it at once, keep both carabiners on the line, and what the crossing looks like. No words on them, so every visitor reads them.',
  open: 'Course station badges',
  openHint: 'The round numbered badges for each crossing, made as a set.',
  back: 'All signs',
  setName: 'Name of this set',
  defaultName: 'Course stations',
  diameter: 'Badge size (mm across)',
  diameterHint:
    'Printed this wide. 300 to 500 mm reads well from the platform.',
  stations: 'Stations',
  station: (label) => `Station ${label}`,
  number: 'Number',
  noNumber: 'No number (big picture)',
  noNumberHint:
    'For a climbing wall or a slide on its own: the picture is shown large.',
  scene: 'Crossing',
  people: 'People at once',
  peopleHint: 'The next number is shown crossed out.',
  clip: 'Both carabiners on the line',
  clipHint: 'The red disc with the two clipped carabiners.',
  remove: 'Remove',
  moveUp: 'Move up',
  moveDown: 'Move down',
  add: 'Add a numbered station',
  addFeature: 'Add a badge without a number',
  fromPlan: 'Make from the course plan',
  fromPlanHint:
    'One badge for each crossing drawn on the plan, numbered in order.',
  fromPlanNone:
    'No crossings on the plan yet. Draw the course first, or add stations here.',
  reset: 'Start again from the usual course',
  resetQ:
    'Replace every badge with the usual ten stations and the climbing wall?',
  resetYes: 'Replace them',
  keep: 'Keep mine',
  duplicate: (n) => `Two badges have the number ${n}.`,
  pictures: 'Pictures of the crossings',
  picturesLead:
    'Each crossing has a drawing. Put your own picture instead and every badge of that crossing uses it. Pictures stay on this phone.',
  drawn: 'Drawing',
  yours: 'Your picture',
  usePicture: 'Use my picture',
  useDrawing: 'Back to the drawing',
  tooBig: 'That picture is too large (8 MB at most).',
  notImage: 'That file isn’t a picture.',
  print: 'Print all',
  pdf: 'PDF of all badges, at real size',
  png: 'PNG',
  svg: 'SVG',
  making: 'Making the file…',
  saved: 'Saved on this phone.',
  keptHere: 'Kept on this phone only, like your other signs.',
  scenes: {
    'plank-bridge': 'Plank bridge',
    'plank-steps': 'Plank steps',
    net: 'Net crossing',
    barrel: 'Barrel tunnel',
    'hanging-discs': 'Hanging discs',
    'hanging-logs': 'Hanging logs',
    'swing-steps': 'Swinging steps',
    'sky-bike': 'Sky bike',
    'tube-slide': 'Tube slide',
    zipline: 'Zip line',
    'climbing-wall': 'Climbing wall',
  },
  badgeLabel: (number, scene, people, clip) =>
    `${number ? `Station ${number}: ` : ''}${scene}. ${people === 1 ? 'One person at a time' : `Up to ${people} people at once`}.${clip ? ' Keep both carabiners on the line.' : ''}`,
};
