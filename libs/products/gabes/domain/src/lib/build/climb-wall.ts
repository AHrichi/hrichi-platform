/**
 * A climbing wall, as the owner designs it (ADR-0037, climbing wall
 * addendum): its face, the T-nut grid in it, and the holds bolted to it.
 * It is a sketch for building and route setting, not an engineering
 * drawing: the frame, the anchors and the auto-belay are the makers' and
 * the installer's to size. Lengths are metres on the wall's face, x from
 * its left edge seen from the front, y up from its foot; hold sizes are
 * centimetres, as the hold makers give them.
 *
 * The wall rides on its element (`CourseElement.wall`), so it is saved,
 * synced and handed over with the rest of the course. Where it stands is
 * the element's: on a tower (`fromId`) or on its own (`at`).
 */

import type { CourseElement, ElementKind, Palm, PlanPoint } from './models';
import { freeSpot, nextCode, roundPoint } from './site-plan';

export type HoldKind =
  | 'jug'
  | 'crimp'
  | 'sloper'
  | 'pinch'
  | 'pocket'
  | 'foot'
  | 'large'
  | 'volume'
  /** One of the owner's own shapes (`ClimbWall.shapes`). */
  | 'custom';

/** The ready-made holds, in the order the tray shows them. */
export const HOLD_KINDS: readonly Exclude<HoldKind, 'custom'>[] = [
  'jug',
  'crimp',
  'sloper',
  'pinch',
  'pocket',
  'foot',
  'large',
  'volume',
];

export type HoldSize = 'xs' | 's' | 'm' | 'l' | 'xl';

export const HOLD_SIZES: readonly HoldSize[] = ['xs', 's', 'm', 'l', 'xl'];

/** About how wide a hold of each size is, cm (makers' usual ranges). */
export const HOLD_SIZE_CM: Readonly<Record<HoldSize, number>> = {
  xs: 6,
  s: 10,
  m: 15,
  l: 24,
  xl: 40,
};

/** Width over height of each ready-made hold. */
const KIND_ASPECT: Readonly<Record<Exclude<HoldKind, 'custom'>, number>> = {
  jug: 1.25,
  crimp: 2.6,
  sloper: 1.15,
  pinch: 0.55,
  pocket: 1.1,
  foot: 1,
  large: 1.4,
  volume: 1.15,
};

/** The size a ready-made hold starts at. */
export const KIND_SIZE: Readonly<
  Record<Exclude<HoldKind, 'custom'>, HoldSize>
> = {
  jug: 'm',
  crimp: 's',
  sloper: 'l',
  pinch: 'm',
  pocket: 'm',
  foot: 'xs',
  large: 'xl',
  volume: 'xl',
};

/** The outline of one of the owner's own shapes. */
export type ShapeBase =
  'circle' | 'oval' | 'rect' | 'triangle' | 'polygon' | 'crescent' | 'drop';

export const SHAPE_BASES: readonly ShapeBase[] = [
  'circle',
  'oval',
  'rect',
  'triangle',
  'polygon',
  'crescent',
  'drop',
];

/** A simple shape the owner made: a hold or a volume the library lacks. */
export interface HoldShape {
  readonly id: string;
  readonly name: string;
  readonly base: ShapeBase;
  readonly widthCm: number;
  readonly heightCm: number;
  /** Corners of a polygon, 5 to 8. */
  readonly sides: number;
  /** How round the corners are, 0 (sharp) to 1. */
  readonly round: number;
  /** A volume: bolted with two bolts, holds can go on it. */
  readonly volume: boolean;
}

/** The colours holds are sold in: a route is set in one of them. */
export type RouteColour =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'black'
  | 'white';

/**
 * Hold colours, as drawn. These are the holds' colours, data like a
 * sign's print colours, not the app's look, so they are not tokens.
 */
export const ROUTE_COLOURS: Readonly<Record<RouteColour, string>> = {
  red: '#D7263D',
  orange: '#F46036',
  yellow: '#F2C14E',
  green: '#2E933C',
  blue: '#1B6CA8',
  purple: '#7B4B94',
  pink: '#E86FA8',
  black: '#262626',
  white: '#F4F4F4',
};

/** A hold that is on no route yet. */
export const LOOSE_HOLD_COLOUR = '#9AA1AA';

export const ROUTE_COLOUR_LIST = Object.keys(ROUTE_COLOURS) as RouteColour[];

export interface WallRoute {
  readonly id: string;
  readonly name: string;
  readonly colour: RouteColour;
  /** As the park writes it: "4a", "5c", "kids"… */
  readonly grade: string;
}

export interface WallHold {
  readonly id: string;
  readonly kind: HoldKind;
  /** The owner's shape, for a custom hold. */
  readonly shapeId?: string | null;
  /** Its centre on the face, m. */
  readonly x: number;
  readonly y: number;
  /** Turned clockwise, degrees. */
  readonly turn: number;
  readonly size: HoldSize;
  readonly routeId: string | null;
  readonly role?: 'start' | 'top' | null;
  /** Fixed with screws, not a bolt in a T-nut (foot chips, mostly). */
  readonly screwOn?: boolean;
}

/** How a climber on it is protected. */
export type WallProtection = 'auto-belay' | 'top-rope' | 'boulder';

export const WALL_PROTECTIONS: readonly WallProtection[] = [
  'auto-belay',
  'top-rope',
  'boulder',
];

/** T-nuts in rows and columns, or each row shifted half a step. */
export type GridPattern = 'square' | 'staggered';

/** The side of the tower the wall is on. */
export type WallFace = 'n' | 'e' | 's' | 'w';

export const WALL_FACES: readonly WallFace[] = ['n', 'e', 's', 'w'];

export interface ClimbWall {
  readonly widthM: number;
  readonly heightM: number;
  /** 0: upright; more: leaning out over the climber (overhang). */
  readonly angleDeg: number;
  /** T-nut spacing, m. */
  readonly gridM: number;
  readonly pattern: GridPattern;
  readonly protection: WallProtection;
  readonly face: WallFace;
  readonly holds: readonly WallHold[];
  readonly routes: readonly WallRoute[];
  readonly shapes: readonly HoldShape[];
}

/** Plywood sheets, as sold: 1.22 × 2.44 m (4 × 8 ft). */
export const SHEET_W_M = 1.22;
export const SHEET_H_M = 2.44;

/** A bouldering wall (no rope) stays this low (EN 12572-2). */
export const BOULDER_MAX_M = 4.5;
/** About one rope line this often, across the wall. */
export const LANE_M = 1.5;
/** A reach a child can make between two holds, m. */
export const CHILD_REACH_M = 0.9;
/** A start hold within reach from the ground, m. */
export const START_MAX_M = 1.5;

/**
 * Holds on one wall at most: a wall rides on one saved record, which the
 * server keeps under 64 kB.
 */
export const WALL_MAX_HOLDS = 300;

/** A short id for a hold, a route or a shape, unique on its wall. */
export function wallId(wall: ClimbWall, prefix: 'h' | 'r' | 's'): string {
  const taken = new Set([
    ...wall.holds.map((h) => h.id),
    ...wall.routes.map((r) => r.id),
    ...wall.shapes.map((s) => s.id),
  ]);
  for (;;) {
    const id = prefix + Math.random().toString(36).slice(2, 8);
    if (!taken.has(id)) return id;
  }
}

export const WALL_LIMITS = {
  widthM: [1, 20],
  heightM: [1, 25],
  angleDeg: [-20, 45],
  gridM: [0.1, 0.5],
  shapeCm: [3, 150],
} as const;

/** A wall to start from: a tower face with an auto-belay. */
export function defaultWall(): ClimbWall {
  return {
    widthM: 3,
    heightM: 6,
    angleDeg: 0,
    gridM: 0.2,
    pattern: 'square',
    protection: 'auto-belay',
    face: 's',
    holds: [],
    routes: [],
    shapes: [],
  };
}

function clamp(n: unknown, [lo, hi]: readonly [number, number], or: number) {
  const v = typeof n === 'number' && Number.isFinite(n) ? n : or;
  return Math.min(hi, Math.max(lo, v));
}

function one<T extends string>(v: unknown, all: readonly T[], or: T): T {
  return all.includes(v as T) ? (v as T) : or;
}

/** A wall as saved, whatever an older or a broken record holds. */
export function normalizeWall(
  w: Partial<ClimbWall> | null | undefined,
): ClimbWall {
  const d = defaultWall();
  if (!w) return d;
  const shapes = (w.shapes ?? []).map(normalizeShape);
  const routes = (w.routes ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name ?? ''),
    colour: one(r.colour, ROUTE_COLOUR_LIST, 'red'),
    grade: String(r.grade ?? ''),
  }));
  const routeIds = new Set(routes.map((r) => r.id));
  const shapeIds = new Set(shapes.map((s) => s.id));
  const holds = (w.holds ?? [])
    .filter((h) => h.kind !== 'custom' || shapeIds.has(h.shapeId ?? ''))
    .map((h) => ({
      id: String(h.id),
      kind: one<HoldKind>(h.kind, [...HOLD_KINDS, 'custom'], 'jug'),
      ...(h.kind === 'custom' ? { shapeId: h.shapeId ?? null } : {}),
      x: Number(h.x) || 0,
      y: Number(h.y) || 0,
      turn: holdTurn(Number(h.turn) || 0),
      size: one(h.size, HOLD_SIZES, 'm'),
      routeId: h.routeId && routeIds.has(h.routeId) ? h.routeId : null,
      ...(h.role === 'start' || h.role === 'top' ? { role: h.role } : {}),
      ...(h.screwOn ? { screwOn: true } : {}),
    }))
    .slice(0, WALL_MAX_HOLDS);
  return {
    widthM: clamp(w.widthM, WALL_LIMITS.widthM, d.widthM),
    heightM: clamp(w.heightM, WALL_LIMITS.heightM, d.heightM),
    angleDeg: clamp(w.angleDeg, WALL_LIMITS.angleDeg, d.angleDeg),
    gridM: clamp(w.gridM, WALL_LIMITS.gridM, d.gridM),
    pattern: one(w.pattern, ['square', 'staggered'], d.pattern),
    protection: one(w.protection, WALL_PROTECTIONS, d.protection),
    face: one(w.face, WALL_FACES, d.face),
    holds,
    routes,
    shapes,
  };
}

export function normalizeShape(s: Partial<HoldShape>): HoldShape {
  return {
    id: String(s.id),
    name: String(s.name ?? ''),
    base: one(s.base, SHAPE_BASES, 'oval'),
    widthCm: clamp(s.widthCm, WALL_LIMITS.shapeCm, 20),
    heightCm: clamp(s.heightCm, WALL_LIMITS.shapeCm, 15),
    sides: Math.round(clamp(s.sides, [5, 8], 6)),
    round: clamp(s.round, [0, 1], 0.3),
    volume: !!s.volume,
  };
}

/** Degrees in [0, 360). */
export function holdTurn(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360;
}

// ---------------------------------------------------------------- grid --

/** The first T-nut is half a step in from each edge. */
function rowOffset(wall: ClimbWall, row: number): number {
  return wall.pattern === 'staggered' && row % 2 === 1 ? wall.gridM / 2 : 0;
}

/** How many T-nut columns and rows fit on the face. */
export function wallGridSize(wall: ClimbWall): { cols: number; rows: number } {
  const g = wall.gridM;
  return {
    cols: Math.max(1, Math.floor((wall.widthM + 1e-9) / g)),
    rows: Math.max(1, Math.floor((wall.heightM + 1e-9) / g)),
  };
}

/** How many T-nuts the face takes. */
export function tnutCount(wall: ClimbWall): number {
  const { cols, rows } = wallGridSize(wall);
  let n = 0;
  for (let r = 0; r < rows; r++) {
    const off = rowOffset(wall, r);
    n += off > 0 ? Math.max(0, cols - 1) : cols;
  }
  return n;
}

/** Every T-nut, for drawing; none past `max` (a huge fine grid). */
export function gridPoints(
  wall: ClimbWall,
  max = 4000,
): readonly { x: number; y: number }[] {
  if (tnutCount(wall) > max) return [];
  const { cols, rows } = wallGridSize(wall);
  const g = wall.gridM;
  const out: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r++) {
    const off = rowOffset(wall, r);
    const n = off > 0 ? cols - 1 : cols;
    for (let c = 0; c < n; c++) {
      out.push({ x: g / 2 + off + c * g, y: g / 2 + r * g });
    }
  }
  return out;
}

/** The T-nut nearest a point on the face. */
export function snapToGrid(
  wall: ClimbWall,
  p: { x: number; y: number },
): { x: number; y: number } {
  const { cols, rows } = wallGridSize(wall);
  const g = wall.gridM;
  const row = Math.min(rows - 1, Math.max(0, Math.round((p.y - g / 2) / g)));
  const off = rowOffset(wall, row);
  const n = off > 0 ? cols - 1 : cols;
  const col = Math.min(
    Math.max(0, n - 1),
    Math.max(0, Math.round((p.x - g / 2 - off) / g)),
  );
  return round2({ x: g / 2 + off + col * g, y: g / 2 + row * g });
}

function round2(p: { x: number; y: number }): { x: number; y: number } {
  return { x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 };
}

/** On a T-nut, to the centimetre. */
export function onGrid(wall: ClimbWall, p: { x: number; y: number }): boolean {
  const s = snapToGrid(wall, p);
  return Math.hypot(s.x - p.x, s.y - p.y) < 0.01;
}

/** Where the plywood sheets meet, m: the seams to draw. */
export function sheetSeams(wall: ClimbWall): {
  readonly xs: readonly number[];
  readonly ys: readonly number[];
} {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let x = SHEET_W_M; x < wall.widthM - 0.01; x += SHEET_W_M) xs.push(x);
  for (let y = SHEET_H_M; y < wall.heightM - 0.01; y += SHEET_H_M) ys.push(y);
  return { xs, ys };
}

// --------------------------------------------------------------- holds --

/** A hold's width and height before it is turned, cm. */
export function holdBox(
  hold: Pick<WallHold, 'kind' | 'size' | 'shapeId'>,
  shapes: readonly HoldShape[] = [],
): { w: number; h: number } {
  if (hold.kind === 'custom') {
    const s = shapes.find((x) => x.id === hold.shapeId);
    return s ? { w: s.widthCm, h: s.heightCm } : { w: 15, h: 15 };
  }
  const base = HOLD_SIZE_CM[hold.size] * (hold.kind === 'volume' ? 1.5 : 1);
  const a = KIND_ASPECT[hold.kind];
  return a >= 1 ? { w: base, h: base / a } : { w: base * a, h: base };
}

/** Half its longest side, m: near enough for spacing and edges. */
export function holdRadiusM(
  hold: Pick<WallHold, 'kind' | 'size' | 'shapeId'>,
  shapes: readonly HoldShape[] = [],
): number {
  const b = holdBox(hold, shapes);
  return Math.max(b.w, b.h) / 200;
}

export function isVolume(
  hold: Pick<WallHold, 'kind' | 'shapeId'>,
  shapes: readonly HoldShape[] = [],
): boolean {
  if (hold.kind === 'volume') return true;
  if (hold.kind !== 'custom') return false;
  return !!shapes.find((s) => s.id === hold.shapeId)?.volume;
}

const f = (n: number) => String(Math.round(n * 100) / 100);

/** A closed path through points, corners rounded by `r` (0..1). */
function roundedPolygon(pts: readonly [number, number][], r: number): string {
  if (r <= 0) {
    return `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
  }
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const prev = pts[(i + n - 1) % n];
    const next = pts[(i + 1) % n];
    const cut = (a: [number, number], t: number): [number, number] => [
      p[0] + (a[0] - p[0]) * t,
      p[1] + (a[1] - p[1]) * t,
    ];
    const t = Math.min(0.5, r * 0.5);
    const a = cut(prev, t);
    const b = cut(next, t);
    d += `${i === 0 ? 'M' : 'L'}${f(a[0])} ${f(a[1])}Q${f(p[0])} ${f(p[1])} ${f(b[0])} ${f(b[1])}`;
  }
  return `${d}Z`;
}

function ellipse(rx: number, ry: number): string {
  return `M${f(-rx)} 0A${f(rx)} ${f(ry)} 0 1 0 ${f(rx)} 0A${f(rx)} ${f(ry)} 0 1 0 ${f(-rx)} 0Z`;
}

/**
 * An outline for one of the owner's shapes, cm, centred on 0, y down (as
 * drawn).
 */
export function shapePath(
  s: Pick<HoldShape, 'base' | 'widthCm' | 'heightCm' | 'sides' | 'round'>,
): string {
  const rx = s.widthCm / 2;
  const ry = s.heightCm / 2;
  switch (s.base) {
    case 'circle': {
      const r = Math.min(rx, ry);
      return ellipse(r, r);
    }
    case 'oval':
      return ellipse(rx, ry);
    case 'rect':
      return roundedPolygon(
        [
          [-rx, -ry],
          [rx, -ry],
          [rx, ry],
          [-rx, ry],
        ],
        s.round,
      );
    case 'triangle':
      return roundedPolygon(
        [
          [0, -ry],
          [rx, ry],
          [-rx, ry],
        ],
        s.round,
      );
    case 'polygon': {
      const pts: [number, number][] = [];
      for (let i = 0; i < s.sides; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / s.sides;
        pts.push([rx * Math.cos(a), ry * Math.sin(a)]);
      }
      return roundedPolygon(pts, s.round);
    }
    case 'crescent':
      // A moon: the outer arc, then a shallower inner arc back.
      return `M${f(-rx)} ${f(ry * 0.35)}A${f(rx)} ${f(ry)} 0 0 1 ${f(rx)} ${f(ry * 0.35)}A${f(rx * 1.1)} ${f(ry * 0.75)} 0 0 0 ${f(-rx)} ${f(ry * 0.35)}Z`;
    case 'drop':
      // Round below, coming to a point above.
      return `M0 ${f(-ry)}C${f(rx * 0.55)} ${f(-ry * 0.35)} ${f(rx)} ${f(ry * 0.1)} ${f(rx)} ${f(ry * 0.4)}A${f(rx)} ${f(ry * 0.6)} 0 0 1 ${f(-rx)} ${f(ry * 0.4)}C${f(-rx)} ${f(ry * 0.1)} ${f(-rx * 0.55)} ${f(-ry * 0.35)} 0 ${f(-ry)}Z`;
  }
}

/** A ready-made hold's outline, cm, centred on 0, y down. */
export function holdPath(
  hold: Pick<WallHold, 'kind' | 'size' | 'shapeId'>,
  shapes: readonly HoldShape[] = [],
): string {
  const { w, h } = holdBox(hold, shapes);
  const rx = w / 2;
  const ry = h / 2;
  switch (hold.kind) {
    case 'custom': {
      const s = shapes.find((x) => x.id === hold.shapeId);
      return s ? shapePath(s) : ellipse(rx, ry);
    }
    case 'jug':
      // A bucket: a flat lip at the top to pull on.
      return `M${f(-rx)} ${f(-ry * 0.6)}L${f(rx)} ${f(-ry * 0.6)}Q${f(rx)} ${f(ry)} 0 ${f(ry)}Q${f(-rx)} ${f(ry)} ${f(-rx)} ${f(-ry * 0.6)}Z`;
    case 'crimp':
      return roundedPolygon(
        [
          [-rx, -ry],
          [rx, -ry],
          [rx * 0.85, ry],
          [-rx * 0.85, ry],
        ],
        0.5,
      );
    case 'sloper':
      return `M${f(-rx)} ${f(ry)}Q${f(-rx)} ${f(-ry)} 0 ${f(-ry)}Q${f(rx)} ${f(-ry)} ${f(rx)} ${f(ry)}Z`;
    case 'pinch':
      return roundedPolygon(
        [
          [-rx, -ry],
          [rx, -ry * 0.8],
          [rx, ry * 0.8],
          [-rx, ry],
        ],
        0.8,
      );
    case 'pocket':
      // A ring: the hole the fingers go in.
      return `${ellipse(rx, ry)}${ellipse(rx * 0.45, ry * 0.4)}`;
    case 'foot':
      return roundedPolygon(
        [
          [0, -ry],
          [rx, -ry * 0.2],
          [rx * 0.6, ry],
          [-rx * 0.6, ry],
          [-rx, -ry * 0.2],
        ],
        0.6,
      );
    case 'large':
      return roundedPolygon(
        [
          [-rx * 0.2, -ry],
          [rx * 0.8, -ry * 0.7],
          [rx, ry * 0.2],
          [rx * 0.4, ry],
          [-rx * 0.7, ry * 0.8],
          [-rx, -ry * 0.1],
        ],
        0.7,
      );
    case 'volume':
      return roundedPolygon(
        [
          [0, -ry],
          [rx, ry],
          [-rx, ry],
        ],
        0.12,
      );
  }
}

// -------------------------------------------------------------- routes --

/** A route's holds, from the ground up. */
export function routeHolds(wall: ClimbWall, routeId: string): WallHold[] {
  return wall.holds
    .filter((h) => h.routeId === routeId)
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

/** How many rope lines the wall has room for. */
export function laneCount(wall: ClimbWall): number {
  return Math.max(1, Math.floor(wall.widthM / LANE_M + 1e-9));
}

/** The next colour no route uses yet. */
export function nextRouteColour(wall: ClimbWall): RouteColour {
  const used = new Set(wall.routes.map((r) => r.colour));
  return ROUTE_COLOUR_LIST.find((c) => !used.has(c)) ?? 'red';
}

/**
 * A first route up the wall, to edit: a hold about every 40 cm, zigzag
 * up its lane, two starts at the bottom and a top. Easy on purpose, for
 * the park's beginners and children.
 */
export function starterRoute(
  wall: ClimbWall,
  route: WallRoute,
  newId: () => string,
): ClimbWall {
  const lanes = laneCount(wall);
  const lane = Math.min(lanes - 1, wall.routes.length);
  const laneW = wall.widthM / lanes;
  const centre = laneW * (lane + 0.5);
  const holds: WallHold[] = [];
  const step = 0.4;
  let i = 0;
  for (let y = 0.5; y <= wall.heightM - 0.3; y += step, i++) {
    const swing = (i % 2 === 0 ? -1 : 1) * Math.min(0.3, laneW / 4);
    const at = snapToGrid(wall, { x: centre + swing, y });
    if (holds.some((h) => h.x === at.x && h.y === at.y)) continue;
    holds.push({
      id: newId(),
      kind: i % 3 === 2 ? 'foot' : 'jug',
      x: at.x,
      y: at.y,
      turn: 0,
      size: i % 3 === 2 ? 'xs' : 'm',
      routeId: route.id,
    });
  }
  const last = holds.length - 1;
  const marked = holds.map((h, n) =>
    n < 2 && h.kind !== 'foot'
      ? { ...h, role: 'start' as const }
      : n === last
        ? {
            ...h,
            kind: 'jug' as const,
            size: 'l' as const,
            role: 'top' as const,
          }
        : h,
  );
  return {
    ...wall,
    routes: [...wall.routes, route],
    holds: [...wall.holds, ...marked],
  };
}

// -------------------------------------------------------------- checks --

export type WallCheckId =
  | 'empty'
  | 'off-wall'
  | 'overlap'
  | 'off-grid'
  | 'boulder-high'
  | 'steep'
  | 'no-start'
  | 'start-high'
  | 'no-top'
  | 'reach'
  | 'lanes'
  | 'shared-lane'
  | 'loose';

export interface WallCheck {
  readonly id: WallCheckId;
  readonly level: 'bad' | 'warn' | 'info';
  /** The holds it is about, to show them. */
  readonly holdIds: readonly string[];
  readonly routeId?: string;
  /** A number the message gives: a height, a gap, a count. */
  readonly value?: number;
}

/**
 * What the drawing shows that doesn't look right, worst first. Reminders
 * from the norms and the usual practice, not a sign-off: the installer
 * and the makers' instructions decide.
 */
export function wallChecks(wall: ClimbWall): WallCheck[] {
  const out: WallCheck[] = [];
  const { holds, shapes } = wall;
  if (holds.length === 0) {
    out.push({ id: 'empty', level: 'info', holdIds: [] });
  }
  if (wall.protection === 'boulder' && wall.heightM > BOULDER_MAX_M) {
    out.push({
      id: 'boulder-high',
      level: 'bad',
      holdIds: [],
      value: BOULDER_MAX_M,
    });
  }
  const off = holds.filter((h) => {
    const r = holdRadiusM(h, shapes) * 0.6;
    return (
      h.x - r < 0 ||
      h.x + r > wall.widthM ||
      h.y - r < 0 ||
      h.y + r > wall.heightM
    );
  });
  if (off.length) {
    out.push({ id: 'off-wall', level: 'bad', holdIds: off.map((h) => h.id) });
  }
  const overlap = new Set<string>();
  for (let i = 0; i < holds.length; i++) {
    for (let j = i + 1; j < holds.length; j++) {
      const a = holds[i];
      const b = holds[j];
      // Holds go on a volume: that is not an overlap.
      if (isVolume(a, shapes) !== isVolume(b, shapes)) continue;
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap < (holdRadiusM(a, shapes) + holdRadiusM(b, shapes)) * 0.8) {
        overlap.add(a.id);
        overlap.add(b.id);
      }
    }
  }
  if (overlap.size) {
    out.push({ id: 'overlap', level: 'warn', holdIds: [...overlap] });
  }
  const offIds = new Set(off.map((h) => h.id));
  const offGrid = holds.filter(
    (h) => !h.screwOn && !offIds.has(h.id) && !onGrid(wall, h),
  );
  if (offGrid.length) {
    out.push({
      id: 'off-grid',
      level: 'warn',
      holdIds: offGrid.map((h) => h.id),
    });
  }
  if (wall.angleDeg > 15) {
    out.push({ id: 'steep', level: 'warn', holdIds: [], value: wall.angleDeg });
  }
  const ranges: { id: string; lo: number; hi: number }[] = [];
  for (const route of wall.routes) {
    const rh = routeHolds(wall, route.id);
    if (rh.length === 0) continue;
    const starts = rh.filter((h) => h.role === 'start');
    if (starts.length === 0) {
      out.push({
        id: 'no-start',
        level: 'warn',
        holdIds: [],
        routeId: route.id,
      });
    } else {
      const low = Math.min(...starts.map((h) => h.y));
      if (low > START_MAX_M) {
        out.push({
          id: 'start-high',
          level: 'warn',
          holdIds: starts.map((h) => h.id),
          routeId: route.id,
          value: low,
        });
      }
    }
    if (!rh.some((h) => h.role === 'top')) {
      out.push({ id: 'no-top', level: 'warn', holdIds: [], routeId: route.id });
    }
    // Hands only: feet chips don't count as a reach.
    const hands = rh.filter((h) => h.kind !== 'foot');
    let worst = 0;
    let pair: string[] = [];
    for (let i = 1; i < hands.length; i++) {
      const gap = hands[i].y - hands[i - 1].y;
      if (gap > worst) {
        worst = gap;
        pair = [hands[i - 1].id, hands[i].id];
      }
    }
    if (worst > CHILD_REACH_M) {
      out.push({
        id: 'reach',
        level: 'info',
        holdIds: pair,
        routeId: route.id,
        value: Math.round(worst * 100) / 100,
      });
    }
    ranges.push({
      id: route.id,
      lo: Math.min(...rh.map((h) => h.x)),
      hi: Math.max(...rh.map((h) => h.x)),
    });
  }
  if (wall.protection !== 'boulder') {
    const lanes = laneCount(wall);
    if (ranges.length > lanes) {
      out.push({ id: 'lanes', level: 'warn', holdIds: [], value: lanes });
    }
    ranges.sort((a, b) => a.lo - b.lo);
    for (let i = 1; i < ranges.length; i++) {
      if (ranges[i].lo < ranges[i - 1].hi) {
        out.push({
          id: 'shared-lane',
          level: 'warn',
          holdIds: [],
          routeId: ranges[i].id,
        });
      }
    }
  }
  const loose = holds.filter((h) => !h.routeId && !isVolume(h, shapes));
  if (loose.length && wall.routes.length) {
    out.push({ id: 'loose', level: 'info', holdIds: loose.map((h) => h.id) });
  }
  const order = { bad: 0, warn: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

// ----------------------------------------------------------- materials --

export interface WallMaterials {
  /** 18 mm plywood sheets, 1.22 × 2.44 m. */
  readonly sheets: number;
  readonly areaM2: number;
  readonly tnuts: number;
  /** M10 bolts for the holds (two for a volume). */
  readonly bolts: number;
  /** Wood screws for the screw-on holds (three each). */
  readonly screws: number;
  readonly holds: Readonly<Record<HoldSize, number>>;
  readonly volumes: number;
  /** Auto-belays or top anchors: one per route, at least one. */
  readonly ropeLines: number;
}

export function wallMaterials(wall: ClimbWall): WallMaterials {
  const holds: Record<HoldSize, number> = { xs: 0, s: 0, m: 0, l: 0, xl: 0 };
  let volumes = 0;
  let bolts = 0;
  let screws = 0;
  for (const h of wall.holds) {
    if (isVolume(h, wall.shapes)) {
      volumes += 1;
      bolts += 2;
      continue;
    }
    holds[h.size] += 1;
    if (h.screwOn) screws += 3;
    else bolts += 1;
  }
  return {
    sheets:
      Math.ceil(wall.widthM / SHEET_W_M - 1e-9) *
      Math.ceil(wall.heightM / SHEET_H_M - 1e-9),
    areaM2: Math.round(wall.widthM * wall.heightM * 100) / 100,
    tnuts: tnutCount(wall),
    bolts,
    screws,
    holds,
    volumes,
    ropeLines:
      wall.protection === 'boulder' ? 0 : Math.max(1, wall.routes.length),
  };
}

// -------------------------------------------------------- where it is --

/** What a wall can be fixed to. */
export const WALL_MOUNT_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'tower',
]);

/** How far from its tower's centre a wall is drawn on the plan, m. */
export const WALL_PLAN_GAP_M = 1.5;

/** A step of `m` metres out from a tower towards a side (y is north). */
export function faceOffset(face: WallFace, m: number): PlanPoint {
  switch (face) {
    case 'n':
      return { x: 0, y: m };
    case 'e':
      return { x: m, y: 0 };
    case 's':
      return { x: 0, y: -m };
    case 'w':
      return { x: -m, y: 0 };
  }
}

/** The tower a wall is fixed to, if it is on one that still exists. */
export function wallTower(
  wall: Pick<CourseElement, 'kind' | 'fromId'>,
  elements: ReadonlyMap<string, CourseElement>,
): CourseElement | null {
  if (wall.kind !== 'climbing-wall' || !wall.fromId) return null;
  const t = elements.get(wall.fromId);
  return t && WALL_MOUNT_KINDS.has(t.kind) ? t : null;
}

/**
 * Fixes a wall to a tower (it then moves with it) or stands it on its
 * own at `at`, beside where it was.
 */
export function mountWall(
  element: CourseElement,
  mount: { readonly towerId: string } | { readonly at: PlanPoint | null },
): CourseElement {
  if ('towerId' in mount) {
    return { ...element, fromId: mount.towerId, at: null, palmIds: [] };
  }
  return { ...element, fromId: null, at: mount.at };
}

/**
 * A new climbing wall (ADR-0037, climbing wall addendum): on the first
 * tower, which it then moves with, or, with no tower yet, standing on its
 * own near the middle of what is on the plan, clear of it.
 */
export function newClimbWall(
  id: string,
  elements: readonly CourseElement[],
  palms: readonly Palm[],
): CourseElement {
  const base = {
    id,
    code: nextCode('climbing-wall', elements),
    name: '',
    kind: 'climbing-wall' as const,
    stage: 'planned' as const,
    palmIds: [],
    toId: null,
    plan: [],
    note: '',
    photoIds: [],
    wall: defaultWall(),
  };
  const tower = elements.find((e) => WALL_MOUNT_KINDS.has(e.kind));
  if (tower) return { ...base, fromId: tower.id, at: null };
  const taken = [
    ...palms.map((p) => p.at),
    ...elements.map((e) => e.at),
  ].filter((p): p is PlanPoint => !!p);
  const centre = taken.length
    ? {
        x: taken.reduce((a, p) => a + p.x, 0) / taken.length,
        y: taken.reduce((a, p) => a + p.y, 0) / taken.length,
      }
    : { x: 0, y: 0 };
  return { ...base, fromId: null, at: freeSpot(roundPoint(centre), taken, 3) };
}
