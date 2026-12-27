/**
 * The blaster's printed shell, from a few sizes. It is a rounded case with
 * a closed hand loop, in a bright colour: a games controller, never the
 * shape of a real weapon. `shellProblems` refuses sizes that would drift
 * towards one.
 *
 * Millimetres. x runs to the front, y up, z through the thickness. Each half
 * is a stack of flat shapes with a height, so the app (three.js), the STL
 * file and the Blender script all build the same thing.
 */
export type Pt = readonly [number, number];

export interface Solid {
  readonly outline: readonly Pt[];
  readonly holes: readonly (readonly Pt[])[];
  readonly z0: number;
  readonly z1: number;
}

export const SHELL_COLORS = {
  yellow: '#ffd400',
  orange: '#ff7a00',
  pink: '#ff3da5',
  cyan: '#00c8e8',
  lime: '#9be400',
} as const;
export type ShellColor = keyof typeof SHELL_COLORS;

export interface ShellSizes {
  readonly lengthMm: number;
  /** The case, without the hand loop under it. */
  readonly heightMm: number;
  readonly thicknessMm: number;
  readonly wallMm: number;
  readonly cornerMm: number;
  /** How far the hand loop goes down. */
  readonly loopMm: number;
  /** The bar the hand closes on. */
  readonly gripMm: number;
  readonly fingerMm: number;
  readonly lensMm: number;
  readonly focalMm: number;
  readonly color: ShellColor;
}

export type ShellField = Exclude<keyof ShellSizes, 'color'>;

export const SHELL_START: ShellSizes = {
  lengthMm: 190,
  heightMm: 84,
  thicknessMm: 42,
  wallMm: 2.4,
  cornerMm: 18,
  loopMm: 104,
  gripMm: 34,
  fingerMm: 46,
  lensMm: 25,
  focalMm: 40,
  color: 'yellow',
};

export const SHELL_RANGES: Readonly<
  Record<
    ShellField,
    { readonly min: number; readonly max: number; readonly step: number }
  >
> = {
  lengthMm: { min: 140, max: 240, step: 2 },
  heightMm: { min: 56, max: 120, step: 2 },
  thicknessMm: { min: 30, max: 60, step: 1 },
  wallMm: { min: 1.2, max: 4, step: 0.4 },
  cornerMm: { min: 8, max: 28, step: 1 },
  loopMm: { min: 70, max: 130, step: 2 },
  gripMm: { min: 24, max: 46, step: 1 },
  fingerMm: { min: 26, max: 60, step: 1 },
  lensMm: { min: 15, max: 40, step: 1 },
  focalMm: { min: 20, max: 70, step: 5 },
};

/** The bar in front of the fingers and the one under them. */
const GUARD_MM = 16;
const LENS_WALL = 1.6;
const POST_R = 4.5;
/** M3: a hole the screw passes, and one it bites into. */
const M3_PASS_R = 1.7;
const M3_BITE_R = 1.25;
const ARC_STEPS = 8;
/** PETG, in grams per cubic millimetre. */
const DENSITY = 1.27e-3;

/** Room each thing needs inside, wires included. Measure yours. */
export const BAYS = {
  battery: { length: 78, height: 22, depth: 22 },
  board: { length: 72, height: 14, depth: 30 },
} as const;

const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const unit = (v: Pt): Pt => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** A convex corner list (counter-clockwise) moved inwards by `d`. */
function inset(points: readonly Pt[], d: number): Pt[] {
  const n = points.length;
  return points.map((p, i) => {
    const before = unit(sub(p, points[(i + n - 1) % n]));
    const after = unit(sub(points[(i + 1) % n], p));
    // Counter-clockwise: inside is to the left of each edge.
    const n1: Pt = [-before[1], before[0]];
    const n2: Pt = [-after[1], after[0]];
    const k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return add(add(p, n1, k), n2, k);
  });
}

/** The corners rounded off; every corner gives the same number of points. */
function rounded(points: readonly Pt[], radius: number): Pt[] {
  const n = points.length;
  const path: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const a = unit(sub(points[(i + n - 1) % n], p));
    const b = unit(sub(points[(i + 1) % n], p));
    const half = Math.acos(
      Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])),
    );
    const reach = radius / Math.tan(half / 2);
    const centre = add(p, unit(add(a, b)), radius / Math.sin(half / 2));
    const from = sub(add(p, a, reach), centre);
    const to = sub(add(p, b, reach), centre);
    const start = Math.atan2(from[1], from[0]);
    let turn = Math.atan2(to[1], to[0]) - start;
    if (turn < 0) turn += 2 * Math.PI;
    for (let s = 0; s <= ARC_STEPS; s++) {
      const t = start + (turn * s) / ARC_STEPS;
      path.push([
        centre[0] + radius * Math.cos(t),
        centre[1] + radius * Math.sin(t),
      ]);
    }
  }
  return path;
}

const circle = (centre: Pt, r: number, steps = 32): Pt[] =>
  Array.from({ length: steps }, (_, i) => {
    const t = (2 * Math.PI * i) / steps;
    return [centre[0] + r * Math.cos(t), centre[1] + r * Math.sin(t)];
  });

const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** An opening in a wall: on the edge after corner `edge`, around `at`. */
interface Gap {
  readonly edge: number;
  readonly at: Pt;
  readonly width: number;
}

/**
 * The wall between two matching paths, cut open at the gaps: one ring when
 * there is none, otherwise a piece between each gap and the next.
 */
function wall(
  outer: readonly Pt[],
  inner: readonly Pt[],
  gaps: readonly Gap[],
  z0: number,
  z1: number,
): Solid[] {
  if (gaps.length === 0) {
    return [{ outline: outer, holes: [inner], z0, z1 }];
  }
  const perCorner = ARC_STEPS + 1;
  const pairs: (readonly [Pt, Pt] | 'open' | 'close')[] = [];
  outer.forEach((o, i) => {
    pairs.push([o, inner[i]]);
    if ((i + 1) % perCorner !== 0) return;
    const gap = gaps.find((g) => g.edge === (i + 1) / perCorner - 1);
    if (!gap) return;
    // The two paths run side by side here: cut both at the same place.
    const next = (i + 1) % outer.length;
    const along = unit(sub(outer[next], o));
    const place = (from: Pt, k: number): Pt => {
      const s =
        (gap.at[0] - from[0]) * along[0] + (gap.at[1] - from[1]) * along[1];
      return add(from, along, s + k);
    };
    pairs.push([place(o, -gap.width / 2), place(inner[i], -gap.width / 2)]);
    pairs.push('open', 'close');
    pairs.push([place(o, gap.width / 2), place(inner[i], gap.width / 2)]);
  });
  const first = pairs.indexOf('close');
  const turned = [...pairs.slice(first + 1), ...pairs.slice(0, first)];
  const solids: Solid[] = [];
  let piece: (readonly [Pt, Pt])[] = [];
  for (const p of turned) {
    if (p === 'close') continue;
    if (p !== 'open') {
      piece.push(p);
      continue;
    }
    solids.push({
      outline: [...piece.map((x) => x[0]), ...piece.map((x) => x[1]).reverse()],
      holes: [],
      z0,
      z1,
    });
    piece = [];
  }
  return solids;
}

/** The outline's corners, counter-clockwise from the bottom at the back. */
function corners(s: ShellSizes): Pt[] {
  const loopFront = s.gripMm + s.fingerMm + GUARD_MM;
  return [
    [0, -s.loopMm],
    [loopFront, -s.loopMm],
    [s.lengthMm, 0],
    [s.lengthMm, s.heightMm],
    [0, s.heightMm],
  ];
}

/** Where the fingers go through. */
function opening(s: ShellSizes): Pt[] {
  return box(
    s.gripMm,
    -s.loopMm + GUARD_MM,
    s.gripMm + s.fingerMm,
    -s.wallMm * 2,
  );
}

/** Screw places: clear of the lens, the battery and the hand. */
function posts(s: ShellSizes): Pt[] {
  // A millimetre into the wall: a post that only touches it isn't joined.
  const e = s.wallMm + POST_R - 1;
  return [
    [s.cornerMm, s.heightMm - e],
    [s.lengthMm - s.cornerMm - 6, s.heightMm - e],
    [s.lengthMm - s.focalMm - 14, e],
    [s.gripMm / 2, -s.loopMm + GUARD_MM / 2 + 2],
  ];
}

export type ShellPartId =
  'left' | 'right' | 'lens-tube' | 'led-cap' | 'trigger' | 'sensor-cup';
export const SHELL_PARTS: readonly ShellPartId[] = [
  'left',
  'right',
  'lens-tube',
  'led-cap',
  'trigger',
  'sensor-cup',
];

const lensOuterR = (s: ShellSizes) => s.lensMm / 2 + LENS_WALL;
const TRIGGER = { height: 24, travel: 4 } as const;
const HOLE_R = 10;
const insideDepth = (s: ShellSizes) => s.thicknessMm - 2 * s.wallMm;
const triggerY = (s: ShellSizes) =>
  -s.wallMm * 2 - HOLE_R - TRIGGER.height / 2 - 2;

function half(s: ShellSizes, side: 'left' | 'right'): Solid[] {
  const c = corners(s);
  const outer = rounded(c, s.cornerMm);
  const inner = rounded(inset(c, s.wallMm), s.cornerMm - s.wallMm);
  const hole = opening(s);
  const holePath = rounded(hole, HOLE_R);
  const holeWall = rounded(inset(hole, -s.wallMm), HOLE_R + s.wallMm);
  const join = s.thicknessMm / 2;
  const mid = s.heightMm / 2;
  // The left half lets the screws through; they bite into the right one.
  const screw = side === 'left' ? M3_PASS_R : M3_BITE_R;
  return [
    {
      outline: outer,
      holes: [
        holePath,
        ...(side === 'left' ? posts(s).map((p) => circle(p, screw)) : []),
      ],
      z0: 0,
      z1: s.wallMm,
    },
    ...wall(
      outer,
      inner,
      [
        // The lens looks out of the front.
        { edge: 2, at: [s.lengthMm, mid], width: 2 * lensOuterR(s) + 0.6 },
        // The charger's USB socket, at the back.
        { edge: 4, at: [0, mid], width: 12 },
      ],
      0,
      join,
    ),
    ...wall(
      holeWall,
      holePath,
      [
        // The trigger comes through the front of the grip.
        {
          edge: 3,
          at: [s.gripMm, triggerY(s)],
          width: TRIGGER.height + 0.6,
        },
      ],
      0,
      join,
    ),
    ...posts(s).map((p) => ({
      outline: circle(p, POST_R),
      holes: [circle(p, screw)],
      z0: 0,
      z1: join,
    })),
  ];
}

/** A part's shapes, flat on the printer's bed. */
export function shellPart(s: ShellSizes, part: ShellPartId): Solid[] {
  const centre: Pt = [0, 0];
  const lensR = s.lensMm / 2 + 0.15;
  switch (part) {
    case 'left':
    case 'right':
      return half(s, part);
    case 'lens-tube': {
      const r = lensOuterR(s);
      const plate = Math.max(r, insideDepth(s) / 2 - 0.4);
      return [
        // The lens rests on this plate, which stays behind the front wall;
        // the tube keeps it at its focus.
        {
          outline: rounded(box(-plate, -r - 3, plate, r + 3), 4),
          holes: [circle(centre, s.lensMm / 2 - 1.2, 64)],
          z0: 0,
          z1: 2,
        },
        {
          outline: circle(centre, r, 64),
          holes: [circle(centre, lensR, 64)],
          z0: 0,
          z1: s.focalMm + 4,
        },
      ];
    }
    case 'led-cap':
      return [
        {
          outline: circle(centre, lensOuterR(s), 64),
          // A 5 mm LED pushes in.
          holes: [circle(centre, 2.6)],
          z0: 0,
          z1: 3,
        },
        {
          outline: circle(centre, lensR - 0.2, 64),
          holes: [circle(centre, lensR - 2, 64)],
          z0: 0,
          z1: 8,
        },
      ];
    case 'trigger': {
      // As wide as the case is deep inside: nothing shows beside it.
      const w = insideDepth(s) / 2 - 0.4;
      const h = TRIGGER.height / 2;
      return [
        // The rim stays inside the grip, so it can't fall out.
        {
          outline: rounded(box(-w, -h - 3, w, h + 3), 2),
          holes: [],
          z0: 0,
          z1: 2,
        },
        {
          outline: rounded(box(-w, -h, w, h), 4),
          holes: [],
          z0: 0,
          z1: 2 + s.wallMm + TRIGGER.travel,
        },
      ];
    }
    case 'sensor-cup':
      return [
        {
          outline: circle(centre, 22, 64),
          holes: [
            circle(centre, 5.5),
            ...[45, 135, 225, 315].map((deg) =>
              circle(
                [
                  18.5 * Math.cos((deg * Math.PI) / 180),
                  18.5 * Math.sin((deg * Math.PI) / 180),
                ],
                1.2,
                12,
              ),
            ),
          ],
          z0: 0,
          z1: 1.6,
        },
        {
          outline: circle(centre, 15, 64),
          holes: [circle(centre, 13.4, 64)],
          z0: 0,
          z1: 9,
        },
      ];
  }
}

/**
 * The shapes as they lie on the bed. The right half is the left one's
 * mirror image: both print with their outside down.
 */
export function printShapes(s: ShellSizes, part: ShellPartId): Solid[] {
  const solids = shellPart(s, part);
  if (part !== 'right') return solids;
  const flip = (path: readonly Pt[]): Pt[] =>
    path.map(([x, y]): Pt => [s.lengthMm - x, y]).reverse();
  return solids.map((solid) => ({
    ...solid,
    outline: flip(solid.outline),
    holes: solid.holes.map(flip),
  }));
}

/**
 * Where a printed part goes in the finished blaster: a 4 × 4 matrix, column
 * by column (three.js reads it as it is, Blender turned on its side). Null
 * for a part that isn't in the blaster.
 */
export function placement(
  s: ShellSizes,
  part: ShellPartId,
): readonly number[] | null {
  const midY = s.heightMm / 2;
  const midZ = s.thicknessMm / 2;
  /** The part's own z (up, on the bed) runs to the front from `x`. */
  const facing = (x: number, y: number) => [
    ...[0, 0, -1, 0],
    ...[0, 1, 0, 0],
    ...[1, 0, 0, 0],
    ...[x, y, midZ, 1],
  ];
  const front = s.lengthMm - s.wallMm;
  switch (part) {
    case 'left':
      return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    case 'right':
      return [
        ...[-1, 0, 0, 0],
        ...[0, 1, 0, 0],
        ...[0, 0, -1, 0],
        ...[s.lengthMm, 0, s.thicknessMm, 1],
      ];
    case 'lens-tube':
      // Its plate is at the front: turned round, it runs to the back.
      return [
        ...[0, 0, 1, 0],
        ...[0, 1, 0, 0],
        ...[-1, 0, 0, 0],
        ...[front, midY, midZ, 1],
      ];
    case 'led-cap':
      return facing(front - s.focalMm - 4 - 3, midY);
    case 'trigger':
      return facing(s.gripMm - s.wallMm - 2, triggerY(s));
    case 'sensor-cup':
      return null;
  }
}

function area(path: readonly Pt[]): number {
  let twice = 0;
  path.forEach(([x, y], i) => {
    const [nx, ny] = path[(i + 1) % path.length];
    twice += x * ny - nx * y;
  });
  return Math.abs(twice) / 2;
}

/** Printed weight in grams, solid walls; overlaps count twice, a little. */
export function partWeightG(s: ShellSizes, part: ShellPartId): number {
  return shellPart(s, part).reduce(
    (g, solid) =>
      g +
      (area(solid.outline) - solid.holes.reduce((a, h) => a + area(h), 0)) *
        (solid.z1 - solid.z0) *
        DENSITY,
    0,
  );
}

/**
 * How wide the light is at a distance, in metres: the lens throws an image
 * of the LED, about 4 mm across. A first guess, for choosing a lens.
 */
export function beamWidthM(s: ShellSizes, distanceM: number): number {
  return s.lensMm / 1000 + (4 / s.focalMm) * distanceM;
}

export type ShellCheckId =
  | 'toy-shape'
  | 'battery-fits'
  | 'board-fits'
  | 'lens-fits'
  | 'hand-fits'
  | 'wall'
  | 'corner'
  | 'bed';

export interface ShellCheck {
  readonly id: ShellCheckId;
  readonly ok: boolean;
  /** What the size is, and what it must be, in millimetres. */
  readonly is: number;
  readonly must: number;
}

/** What the sizes allow: everything fits, prints and looks like a toy. */
export function shellChecks(s: ShellSizes, bedMm = 220): ShellCheck[] {
  const inLength = s.lengthMm - 2 * s.wallMm;
  const inHeight = s.heightMm - 2 * s.wallMm;
  const inDepth = s.thicknessMm - 2 * s.wallMm;
  const least = (id: ShellCheckId, is: number, must: number): ShellCheck => ({
    id,
    ok: is >= must,
    is: Math.round(is * 10) / 10,
    must: Math.round(must * 10) / 10,
  });
  const total = s.heightMm + s.loopMm;
  const tube = s.focalMm + 4 + 8;
  return [
    // Tall for its length, like a camera: a long thin case looks like a gun.
    least('toy-shape', total, s.lengthMm * 0.75),
    // The battery lies behind the lens tube; the board lies above it.
    least('battery-fits', inLength, tube + BAYS.battery.length),
    least(
      'board-fits',
      Math.min(
        inHeight - BAYS.battery.height - BAYS.board.height,
        inDepth - BAYS.board.depth,
      ),
      2,
    ),
    least('lens-fits', Math.min(inHeight - 6, inDepth), 2 * lensOuterR(s) + 1),
    least('hand-fits', s.loopMm - GUARD_MM - s.wallMm * 2, 80),
    least('wall', s.wallMm, 2),
    least('corner', s.cornerMm, s.wallMm + 6),
    {
      id: 'bed',
      ok: Math.max(s.lengthMm, total) <= bedMm,
      is: Math.round(Math.max(s.lengthMm, total)),
      must: bedMm,
    },
  ];
}

/** The sizes someone typed or opened from a file, kept inside the ranges. */
export function cleanSizes(input: unknown): ShellSizes {
  const from = (typeof input === 'object' && input ? input : {}) as Record<
    string,
    unknown
  >;
  const sizes: Record<string, number> = {};
  for (const [key, range] of Object.entries(SHELL_RANGES)) {
    const value = from[key];
    sizes[key] =
      typeof value === 'number' && Number.isFinite(value)
        ? Math.min(range.max, Math.max(range.min, value))
        : SHELL_START[key as ShellField];
  }
  const color = from['color'];
  return {
    ...(sizes as unknown as Record<ShellField, number>),
    color:
      typeof color === 'string' && color in SHELL_COLORS
        ? (color as ShellColor)
        : SHELL_START.color,
  };
}

/** The file Blender (and Claude in Blender) starts from. */
export interface ShellFile {
  readonly kind: 'barq-shell';
  readonly version: 1;
  readonly unit: 'mm';
  readonly sizes: ShellSizes;
  /** The colour's value, for a program without our list. */
  readonly color: string;
  readonly parts: readonly {
    readonly id: ShellPartId;
    /** Where it goes in the blaster (see `placement`). */
    readonly placement: readonly number[] | null;
    readonly solids: readonly Solid[];
  }[];
}

export function shellFile(sizes: ShellSizes): ShellFile {
  const round = (path: readonly Pt[]): Pt[] =>
    path.map(([x, y]) => [
      Math.round(x * 1000) / 1000,
      Math.round(y * 1000) / 1000,
    ]);
  return {
    kind: 'barq-shell',
    version: 1,
    unit: 'mm',
    sizes,
    color: SHELL_COLORS[sizes.color],
    parts: SHELL_PARTS.map((id) => ({
      id,
      placement: placement(sizes, id),
      solids: printShapes(sizes, id).map((solid) => ({
        ...solid,
        outline: round(solid.outline),
        holes: solid.holes.map(round),
      })),
    })),
  };
}
