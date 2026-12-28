/**
 * The pictures inside the signs, as paths around the origin, each within
 * 24 units of it. `fill` paths may have holes (even-odd); the others are
 * strokes of `width`.
 */
export interface GlyphPath {
  readonly d: string;
  readonly fill?: true;
  readonly width?: number;
}

const fill = (d: string): GlyphPath => ({ d, fill: true });
const line = (d: string, width = 4): GlyphPath => ({ d, width });
/** A disc, or a hole when it sits inside another path. */
const disc = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const WHEELS = fill(disc(-12, 9, 5) + disc(12, 9, 5));

export const GLYPHS = {
  // Arrows and roads.
  arrow: [fill('M-4 22V-6H-14L0 -22L14 -6H4V22Z')],
  turn: [line('M-10 22V0Q-10 -8 -2 -8H8', 7), fill('M6 -20L22 -8L6 4Z')],
  uTurn: [line('M12 22V-6A12 12 0 0 0 -12 -6V4', 7), fill('M-24 2H0L-12 18Z')],
  bend: [line('M-8 22C-8 6 -7 1 3 -8', 7), fill('M-6 -15L17 -22L12 2Z')],
  bends: [
    line('M-6 23C-6 11 8 11 8 1C8 -7 -6 -5 -6 -12', 6),
    fill('M-16 -10H4L-6 -24Z'),
  ],
  straightOrTurn: [
    line('M-4 22V-8M-4 6H8', 7),
    fill('M-15 -6H7L-4 -22Z'),
    fill('M7 -5L22 6L7 17Z'),
  ],
  leftOrRight: [
    line('M0 22V-2M-9 -2H9', 7),
    fill('M8 -14L23 -2L8 10Z'),
    fill('M-8 -14L-23 -2L-8 10Z'),
  ],
  around: [
    line('M15.8 -2.8A16 16 0 0 0 -1.4 -15.9', 6),
    fill('M1 -25V-7L-11 -16.5Z'),
  ],
  cross: [line('M-15 -15L15 15M15 -15L-15 15', 8)],
  crossroads: [fill('M-5 22V-4H-14L0 -23L14 -4H5V22Z'), line('M-19 9H19', 4)],
  narrows: [line('M-15 22V8L-7 -4V-22M15 22V8L7 -4V-22', 6)],
  narrowsRight: [line('M-10 22V-22M14 22V8L6 -4V-22', 6)],
  bumps: [fill('M-24 12V8H-20Q-10 -12 0 8Q10 -12 20 8H24V12Z')],
  bump: [fill('M-24 12V8H-16Q0 -14 16 8H24V12Z')],
  slope: [fill('M-23 -6L23 16H-23Z')],
  deadEnd: [line('M0 22V-8', 11)],
  bar: [line('M-17 -13H17', 11)],
  sideRoad: [line('M-8 22V-22M-8 0H8', 9)],
  escape: [line('M-7 22V-22M-7 14Q8 8 10 -12', 8)],
  motorway: [
    fill('M-20 20L-8 -20H-2L-4 20ZM20 20L8 -20H2L4 20Z'),
    line('M-22 -6H22', 5),
  ],
  tunnel: [
    fill('M-22 20V-2A22 20 0 0 1 22 -2V20H14V0A14 13 0 0 0 -14 0V20Z'),
    fill('M-9 20L-3 4H3L9 20Z'),
  ],
  // Vehicles.
  car: [
    fill(
      'M-23 9V0L-14 -3L-7 -11H7L14 -3L23 0V9ZM-9 -3L-4 -8H-1V-3ZM2 -3V-8H5L9 -3Z',
    ),
    WHEELS,
  ],
  carFront: [fill('M-15 14V0L-10 -12H10L15 0V14H9V9H-9V14ZM-9 -2H9L6 -8H-6Z')],
  lorryFront: [fill('M-14 16V-18H14V16H9V11H-9V16ZM-10 -13V-4H10V-13Z')],
  lorry: [fill('M-23 9V-12H5V9ZM7 9V-6H15L22 1V9ZM10 -3V2H18L14 -3Z'), WHEELS],
  bus: [
    fill(
      'M-23 9V-13H20L23 0V9ZM-19 -9V-3H-12V-9ZM-9 -9V-3H-2V-9ZM1 -9V-3H8V-9ZM11 -9V-3H19L17 -9Z',
    ),
    WHEELS,
  ],
  caravan: [
    fill(
      'M-21 9V-8Q-21 -13 -16 -13H9Q15 -13 15 -6V4H23V9ZM-15 -8V-2H-5V-8ZM0 -8V-2H9V-8Z',
    ),
    fill(disc(-4, 10, 5)),
  ],
  tram: [
    fill(
      'M-13 14V-12Q-13 -16 -9 -16H9Q13 -16 13 -12V14ZM-9 -11V-1H9V-11ZM-9 5V9H-5V5ZM5 5V9H9V5Z',
    ),
    line('M-6 -16L0 -22L6 -16M-17 19H17', 3),
  ],
  train: [
    fill('M-21 7V-5H0V-17H18V7ZM4 -12V-5H13V-12ZM-16 -5V-14H-10V-5Z'),
    fill(disc(-14, 10, 5) + disc(-2, 10, 5) + disc(12, 9, 7)),
  ],
  bicycle: [
    line(
      'M-21 8a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M5 8a8 8 0 1 0 16 0a8 8 0 1 0 -16 0',
      3,
    ),
    line('M-13 8L-6 -7H8L13 8M-6 -7L1 8H-13M1 8L8 -7L6 -13H12M-10 -11H-3', 3),
  ],
  moped: [
    line(
      'M-20 10a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M8 10a6 6 0 1 0 12 0a6 6 0 1 0 -12 0',
      3.5,
    ),
    line('M-14 8L-8 -2L-1 6H7L10 -14H4M10 -6L14 8M-13 -5H-3', 4),
  ],
  motorbike: [
    line(
      'M-22 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M8 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0',
      4,
    ),
    fill('M-14 8L-10 0H4L10 -4L14 10L6 8L0 11H-6Z'),
    line('M-6 -1L-3 -11L6 -6L10 -5', 5),
    fill(disc(0, -17, 5)),
  ],
  tractor: [
    fill('M-14 2V-17H3V-6H17V8H2L-4 0ZM-10 -13V-6H-1V-13Z'),
    line('M-18 8a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', 4),
    line('M9 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M11 -6V-13', 4),
  ],
  cart: [
    fill('M4 -4H15L18 -13L23 -11L22 -5L20 4V16H17V5H7V16H4Z'),
    line(
      'M-21 -2H-4L4 2M-15 9a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M-21 -2V-9M-4 -2V-9',
      3.5,
    ),
  ],
  handcart: [
    fill('M-22 -4H-2L-5 7H-19Z'),
    line(
      'M-15 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M-2 -2L10 -7M11 -9L12 4L6 18M12 4L20 18',
      4,
    ),
    fill(disc(12, -16, 4.5)),
  ],
  plane: [
    fill(
      'M0 -23L4 -14V-5L23 6V12L4 6V14L9 18V22L0 19L-9 22V18L-4 14V6L-23 12V6L-4 -5V-14Z',
    ),
  ],
  // People and animals.
  walker: [
    fill(disc(1, -18, 4.5)),
    line('M1 -10L-1 4L-9 20M-1 4L6 11L8 20M1 -8L-9 0M1 -8L10 0', 4.5),
  ],
  crossing: [line('M-22 21H-14M-9 21H-1M4 21H12M17 21H23', 5)],
  children: [
    fill(disc(-9, -16, 4) + disc(10, -11, 3.5)),
    line('M-9 -9L-11 4L-19 18M-11 4L-5 11L-6 19M-9 -7L-18 0M-9 -7L1 0', 4),
    line('M10 -5L8 6L2 18M8 6L14 11L15 18M10 -3L1 0M10 -3L18 3', 3.5),
  ],
  worker: [
    fill(disc(-5, -18, 4.5)),
    line('M-5 -10L-4 3L-12 19M-4 3L3 10L1 19M-5 -8L5 -2L14 13', 4.5),
    fill('M7 19Q15 5 23 19Z'),
  ],
  cow: [
    fill(
      'M-21 -7H9L13 -14L11 -18L16 -15H19L23 -18L22 -13L23 -5L17 -4L13 5V17H9V6L3 7L0 5H-10V17H-14V5L-18 1V9H-21Z',
    ),
  ],
  sheep: [
    fill(
      'M-16 4a7 7 0 0 1 1 -11a7 7 0 0 1 10 -4a7 7 0 0 1 11 1L11 -14L18 -13L22 -6L18 -2L13 -3a7 7 0 0 1 -4 9V17H5V8H-7V17H-11V8a6 6 0 0 1 -5 -4Z',
    ),
  ],
  deer: [
    fill('M-19 5L-9 -5L5 -7L11 -15L20 -12L14 -7L8 3L-6 6Z'),
    line(
      'M-11 3L-21 16M-7 4L-13 19M6 0L14 11M8 -2L21 4M13 -14L9 -23M15 -14L18 -23M11 -19L6 -20',
      3,
    ),
  ],
  rider: [
    fill('M-19 0H5L12 -11L20 -8L22 -2H15L10 6V20H6V9H-10V20H-14V7L-20 10Z'),
    fill(disc(-3, -19, 4)),
    line('M-3 -13L-4 -2L3 6M-3 -11L8 -5', 4),
  ],
  // Things.
  mark: [
    fill('M-5 -20H5L3 6H-3ZM-4.5 14a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0Z'),
  ],
  dot: [fill(disc(0, 0, 6.5))],
  fence: [
    line('M-17 15V-13M-6 15V-13M6 15V-13M17 15V-13M-23 -5H23M-23 7H23', 4.5),
  ],
  skid: [
    fill('M-13 -4L-9 -16H9L13 -4V5H-13ZM-8 -5H8L6 -12H-6Z'),
    line('M-9 9C-17 13 0 17 -9 23M9 9C1 13 18 17 9 23', 4),
  ],
  drawbridge: [
    line('M-23 9H-16L-3 -11M23 9H16L3 -11', 6),
    line('M-20 19q5 -5 10 0t10 0t10 0t10 0', 3.5),
  ],
  waves: [
    line(
      'M-20 8q5 -6 10 0t10 0t10 0t10 0M-20 17q5 -6 10 0t10 0t10 0t10 0',
      3.5,
    ),
  ],
  quay: [fill('M-23 2H-4V10H-23Z')],
  rocks: [
    fill(
      'M-23 20V-20L-11 -15L-9 -5L-2 1L2 20ZM5 -10L12 -12L16 -6L10 -1L4 -4ZM10 6L18 5L21 12L14 17L8 13Z',
    ),
  ],
  windsock: [
    line('M-17 21V-20', 4),
    fill('M-14 -20L20 -12V-3L-14 0ZM-4 -17.5V-1L3 -1.8V-16Z'),
  ],
  gravel: [
    fill(
      disc(-16, -12, 3) +
        disc(-4, -19, 2.5) +
        disc(-21, -2, 2.5) +
        disc(6, -14, 2.5),
    ),
  ],
  fog: [line('M-20 -15H12M-12 -7H21M-21 17H9M-8 23H18', 3.5)],
  burst: [
    fill(
      'M0 -22L5 -9L18 -14L11 -2L22 8L8 7L4 21L-3 9L-17 15L-10 3L-22 -6L-8 -8Z',
    ),
  ],
  horn: [
    fill('M-14 -4H-4L18 -13V13L-4 4H-14Z'),
    fill(disc(-17, 0, 6)),
    line('M-10 5V13H2V5', 3.5),
  ],
  inwards: [fill('M-24 -7L-13 0L-24 7ZM24 -7L13 0L24 7Z')],
  span: [line('M-22 14H22M-22 9V19M22 9V19', 3)],
  chains: [
    line('M-17 0a17 17 0 1 0 34 0a17 17 0 1 0 -34 0', 8),
    line(
      'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M0 -22V-6M0 6V22M-22 0H-6M6 0H22M-15 -15L-4 -4M15 15L4 4M15 -15L4 -4M-15 15L-4 4',
      2.5,
    ),
  ],
  clock: [line('M-18 0a18 18 0 1 0 36 0a18 18 0 1 0 -36 0M0 -11V0L8 5', 4)],
  coins: [
    line(
      'M-18 4a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M-2 -8a10 10 0 1 1 6 18',
      3.5,
    ),
  ],
  card: [fill('M-22 -14H22V14H-22ZM-22 -8V-2H22V-8ZM-17 5V8H-5V5Z')],
  barrier: [line('M-18 20V-8M-18 -6L22 -12', 6), fill('M-23 20V6H-13V20Z')],
  phone: [
    fill(
      'M-16 -20L-7 -21L-3 -10L-9 -5Q-4 5 5 9L10 3L21 7L20 16Q16 22 8 20Q-14 13 -20 -8Q-22 -16 -16 -20Z',
    ),
  ],
  plus: [fill('M-7 -21H7V-7H21V7H7V21H-7V7H-21V-7H-7Z')],
  extinguisher: [
    fill('M-7 20V-6Q-7 -12 0 -12Q7 -12 7 -6V20Z'),
    line('M0 -12V-18H-10M0 -18L9 -21M5 -14Q14 -12 13 0', 3.5),
  ],
  tent: [fill('M0 -16L23 16H-23ZM0 -4L-9 16H9Z')],
  house: [fill('M0 -20L22 0H16V18H-16V0H-22ZM-5 18H5V5H-5Z')],
  tree: [fill('M0 -22L11 -6H6L15 8H3V20H-3V8H-15L-6 -6H-11Z')],
  table: [line('M-20 -4H20M-23 6H23M-9 -4L-15 18M9 -4L15 18', 4.5)],
  bed: [
    line('M-20 14V-8M-20 6H20V14M-20 0H8Q20 0 20 6', 4.5),
    fill(disc(-12, -5, 4)),
  ],
  skier: [
    fill(disc(2, -18, 4.5)),
    line('M1 -10L-4 0L4 6L0 16M1 -8L12 -3M-22 13L20 21M12 -9L18 18', 4),
  ],
  hiker: [
    fill(disc(1, -18, 4.5)),
    line('M1 -10L-1 4L-8 20M-1 4L6 11L8 20M1 -8L12 -2M14 -8V20', 4.5),
    fill('M-11 -12H-4V2H-11Z'),
  ],
  flame: [
    fill(
      'M1 -23C4 -12 15 -8 15 6A15 15 0 0 1 -15 6C-15 -2 -9 -5 -9 -13C-5 -10 -3 -7 -3 -4C2 -9 2 -16 1 -23ZM0 2C2 7 6 7 6 12A6 5 0 0 1 -6 12C-6 8 -1 7 0 2Z',
    ),
  ],
  ringFlame: [
    line('M-11 12a11 9 0 1 0 22 0a11 9 0 1 0 -22 0', 4),
    fill(
      'M0 -23C3 -14 10 -11 9 0Q5 -3 0 -3Q-5 -3 -9 0C-9 -6 -5 -8 -5 -14C-2 -12 0 -16 0 -23Z',
    ),
  ],
  cylinder: [fill('M-7 21V-8Q-7 -14 -3 -15V-21H3V-15Q7 -14 7 -8V21Z')],
  skull: [
    fill(
      'M0 -21A14 13 0 0 1 9 2V8H-9V2A14 13 0 0 1 0 -21ZM-9 -8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM1 -8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z',
    ),
    line('M-17 9L17 21M17 9L-17 21', 4),
  ],
  biohazard: [
    line(
      'M-7 -9a7 7 0 1 1 14 0a7 7 0 1 1 -14 0M-15 6a7 7 0 1 1 14 0a7 7 0 1 1 -14 0M1 6a7 7 0 1 1 14 0a7 7 0 1 1 -14 0',
      3.5,
    ),
    fill(disc(0, 1, 3)),
  ],
  trefoil: [
    fill(
      'M-10.5 -18.2A21 21 0 0 1 10.5 -18.2L3 -5.2A6 6 0 0 0 -3 -5.2ZM21 0A21 21 0 0 1 10.5 18.2L3 5.2A6 6 0 0 0 6 0ZM-21 0A21 21 0 0 0 -10.5 18.2L-3 5.2A6 6 0 0 1 -6 0Z',
    ),
    fill(disc(0, 0, 3.5)),
  ],
  corrosion: [
    line('M-20 -18L-8 -12M20 -18L8 -12', 7),
    fill('M-22 12H-2V17H-22ZM2 8H20V13H16L12 17H2Z'),
    fill(
      disc(-7, -4, 2.2) +
        disc(-10, 4, 2.2) +
        disc(8, -4, 2.2) +
        disc(10, 3, 2.2),
    ),
  ],
  stripes: [line('M-15 -20V2M-9 -20V2M-3 -20V2M3 -20V2M9 -20V2M15 -20V2', 3.5)],
} as const satisfies Record<string, readonly GlyphPath[]>;

export type GlyphName = keyof typeof GLYPHS;
