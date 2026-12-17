import type {
  GridPattern,
  HoldKind,
  HoldSize,
  RouteColour,
  ShapeBase,
  WallCheckId,
  WallFace,
  WallLibraryGroup,
  WallProtection,
} from '@ah/products/gabes/domain/howto';

/** The climbing wall pages' words (ADR-0037, climbing wall addendum). */
export const WALL_EN = {
  title: 'Climbing walls',
  lead: 'Design each climbing wall: its size, the T-nut grid, where every hold goes and the routes they make. A wall sits on a tower’s side or stands on its own, anywhere on the site plan.',
  note: 'A sketch for building and route setting, not an engineering drawing: the frame, the anchors and the auto-belay are sized by their makers and the installer (EN 12572).',
  newWall: 'New wall',
  none: 'No climbing wall yet.',
  noneLead:
    'Start one here, or drop a climbing wall on a tower on the site plan.',
  untitled: 'Climbing wall',
  size: (w: string, h: string) => `${w} × ${h} m`,
  holds: (n: number) => (n === 1 ? '1 hold' : `${n} holds`),
  routes: (n: number) => (n === 1 ? '1 route' : `${n} routes`),
  onTower: (code: string, face: string) => `On ${code}, ${face} side`,
  standalone: 'Stands on its own',
  notPlaced: 'Not on the plan yet',
  faces: {
    n: 'north',
    e: 'east',
    s: 'south',
    w: 'west',
  } satisfies Record<WallFace, string>,
  open: 'Design',
  created: (code: string) => `${code} added.`,
  library: 'Hold library',
  libraryLead:
    'The kinds of holds and what each one is for, with photos, and what a wall is built from.',
  groups: {
    holds: 'Holds',
    build: 'Building the wall',
  } satisfies Record<WallLibraryGroup, string>,
  videos: 'Videos',
  videosNote:
    'Other people’s videos: they show the general way. The hold and wall makers’ instructions and the installer always win.',
  source: 'source',
  place: 'Use it on a wall',

  // ------------------------------------------------------------ editor --
  back: '← Climbing walls',
  notFound: 'This wall doesn’t exist, or was deleted.',
  readOnly: 'Only the owner can change the wall.',
  name: 'Name',
  namePlaceholder: 'e.g. Kids’ wall',
  saved: 'Saved',
  tabs: {
    holds: 'Holds',
    routes: 'Routes',
    shapes: 'Own shapes',
    wall: 'Size',
    mount: 'Where it stands',
    checks: 'Checks',
    materials: 'Materials',
  },
  tools: 'Wall tools',
  drawing: 'The wall, seen from the front',
  holdLabel: (kind: string, route: string, x: string, y: string) =>
    `${kind}, ${route}, ${x} m from the left, ${y} m up`,
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Whole wall',
  pick: 'Pick a hold, then tap the wall',
  tapHint: (hold: string) =>
    `Tap the wall to put a ${hold} there. Drag a hold to move it: it snaps to the nearest T-nut.`,
  noTool: 'Tap a hold on the wall to change it.',
  kinds: {
    jug: 'Jug',
    crimp: 'Crimp',
    sloper: 'Sloper',
    pinch: 'Pinch',
    pocket: 'Pocket',
    foot: 'Foot chip',
    large: 'Big hold',
    volume: 'Volume',
    custom: 'Own shape',
  } satisfies Record<HoldKind, string>,
  sizes: {
    xs: 'XS',
    s: 'S',
    m: 'M',
    l: 'L',
    xl: 'XL',
  } satisfies Record<HoldSize, string>,
  sizeCm: (cm: number) => `about ${cm} cm`,
  selected: 'Selected hold',
  holdSize: 'Size',
  turn: 'Turn',
  turnBy: 'Turn 45°',
  route: 'Route',
  noRoute: 'No route',
  role: 'It is',
  roles: { none: 'A hold', start: 'A start', top: 'The top' },
  screwOn: 'Fixed with screws, not a T-nut bolt',
  copy: 'Copy',
  remove: 'Remove',
  done: 'Done',
  at: (x: string, y: string) => `${x} m from the left, ${y} m up`,
  keys: 'Keyboard: arrows move it one T-nut, R turns it, Delete removes it, Esc lets go.',
  full: (n: number) => `A wall takes ${n} holds at most.`,
  added: (kind: string) => `${kind} added.`,
  removed: 'Hold removed.',
  undo: 'Undo',

  newSize: 'Size of new holds',
  forNew: 'New holds go on',
  addHold: 'Put one on the wall',
  snapAll: 'Move every hold to its nearest T-nut',
  edit: 'Edit',
  fromOtherWalls: 'From your other walls',

  routesTitle: 'Routes',
  routesLead:
    'A route is a line of holds of one colour, from the starts to the top. Give each rope line its own route.',
  newRoute: 'New route',
  starter: 'Add a starter route',
  starterHint:
    'An easy zigzag up the next free lane, a hold about every 40 cm: move and change it after.',
  routeName: 'Name',
  grade: 'Grade',
  gradeHint: 'As the park writes it: 4a, 5c, kids…',
  colour: 'Hold colour',
  onRoute: (n: number) => (n === 1 ? '1 hold' : `${n} holds`),
  only: 'Show only this route',
  all: 'Show all routes',
  deleteRoute: 'Delete route',
  deleteRouteHint: 'Its holds stay on the wall, on no route.',
  colours: {
    red: 'Red',
    orange: 'Orange',
    yellow: 'Yellow',
    green: 'Green',
    blue: 'Blue',
    purple: 'Purple',
    pink: 'Pink',
    black: 'Black',
    white: 'White',
  } satisfies Record<RouteColour, string>,
  routeTitle: (colour: string, grade: string) =>
    grade ? `${colour} · ${grade}` : colour,

  shapesTitle: 'Your own shapes',
  shapesLead:
    'Draw a simple shape the library doesn’t have: a hold or a volume. It joins the tray, on every wall.',
  newShape: 'New shape',
  shapeName: 'Name',
  shapeNamePlaceholder: 'e.g. Big triangle',
  base: 'Outline',
  bases: {
    circle: 'Circle',
    oval: 'Oval',
    rect: 'Rectangle',
    triangle: 'Triangle',
    polygon: 'Polygon',
    crescent: 'Crescent',
    drop: 'Drop',
  } satisfies Record<ShapeBase, string>,
  width: 'Width',
  height: 'Height',
  sides: 'Corners',
  round: 'Rounded corners',
  volume: 'It is a volume: two bolts, and holds can go on it',
  addShape: 'Add to the tray',
  saveShape: 'Save shape',
  deleteShape: 'Delete shape',
  shapeInUse: (n: number) =>
    n === 1 ? 'On this wall once' : `On this wall ${n} times`,
  shapeUsed: 'Remove it from the wall first.',
  noShapes: 'No shape of your own yet.',
  cm: 'cm',

  wallTitle: 'The wall’s size',
  widthM: 'Width',
  heightM: 'Height',
  m: 'm',
  angle: 'Angle',
  angleHint: '0 is upright; more leans out over the climber.',
  deg: '°',
  grid: 'T-nut spacing',
  gridHint: 'Usually 20 cm. Closer means more choice and more T-nuts.',
  pattern: 'T-nut pattern',
  patterns: {
    square: 'Rows and columns',
    staggered: 'Staggered',
  } satisfies Record<GridPattern, string>,
  protection: 'How a climber is held',
  protections: {
    'auto-belay': 'Auto-belay',
    'top-rope': 'Top rope',
    boulder: 'Bouldering: mats, no rope',
  } satisfies Record<WallProtection, string>,
  seams: 'Dashed lines: the joins between plywood sheets.',
  resized: (n: number) =>
    n === 1
      ? '1 hold is now off the wall: see Checks.'
      : `${n} holds are now off the wall: see Checks.`,

  mountTitle: 'Where it stands',
  mountLead:
    'On the plan, a wall on a tower moves with its tower; a wall on its own can go anywhere on the site.',
  mounts: { tower: 'On a tower', free: 'On its own' },
  tower: 'Tower',
  face: 'Side of the tower',
  noTowers: 'No tower on the plan yet: the wall stands on its own.',
  showOnPlan: 'Show on the plan',
  freeHint: 'Drag it on the plan to where it stands.',

  checksTitle: 'Checks',
  checksLead:
    'What the drawing shows that doesn’t look right. Reminders from the norm and usual practice, not a sign-off: the installer decides.',
  ok: 'Nothing to flag.',
  show: 'Show',
  levels: { bad: 'Fix', warn: 'Look', info: 'Note' },
  check: {
    empty: () =>
      'No holds yet: pick one in the tray and tap the wall, or add a starter route.',
    'off-wall': () => 'Holds reach past the wall’s edge.',
    overlap: () => 'Holds sit on top of each other.',
    'off-grid': () =>
      'Holds not on a T-nut: move them, or mark them “fixed with screws”.',
    'boulder-high': (v: string) =>
      `A wall with no rope stays under ${v} m (EN 12572-2): lower it, or give it an auto-belay or a top rope.`,
    steep: (v: string) =>
      `Leaning out ${v}°: harder, and a falling climber swings. Keep it for strong climbers.`,
    'no-start': (_v: string, route: string) =>
      `${route} has no start hold: mark one or two.`,
    'start-high': (v: string, route: string) =>
      `${route} starts ${v} m up: a start should be in reach from the ground (about 1.5 m).`,
    'no-top': (_v: string, route: string) =>
      `${route} has no top hold: mark the last one.`,
    reach: (v: string, route: string) =>
      `${route} has a ${v} m reach between two hand holds: too far for a child.`,
    lanes: (v: string) =>
      `More routes than rope lines: about ${v} fit across this wall, one every 1.5 m.`,
    'shared-lane': (_v: string, route: string) =>
      `${route} crosses another route: climbers on two ropes would get in each other’s way.`,
    loose: () => 'Some holds are on no route.',
  } satisfies Record<WallCheckId, (v: string, route: string) => string>,

  materialsTitle: 'Materials',
  materialsLead:
    'What the drawing needs, to order. Count about 10% spare T-nuts and bolts.',
  sheets: 'Plywood sheets, 18 mm, 1.22 × 2.44 m',
  area: 'Face',
  m2: 'm²',
  tnuts: 'T-nuts, M10',
  bolts: 'Hold bolts, M10',
  screws: 'Wood screws, for screw-on holds',
  holdsBySize: 'Holds by size',
  volumes: 'Volumes',
  ropeLines: {
    'auto-belay': 'Auto-belays',
    'top-rope': 'Top-rope anchors',
    boulder: 'Crash mats under the whole wall',
  } satisfies Record<WallProtection, string>,
  matsNote: 'Mats cover the fall zone in front of and beside the wall.',
};

export type WallCopy = typeof WALL_EN;
