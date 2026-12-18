/**
 * A paintball field, as the owner designs it (ADR-0037, paintball
 * addendum): the playing area, the netting round it, and the walls and
 * bunkers on it. Walls come in kinds (solid, with a door, with a window…)
 * and join end to end: joined walls are one structure, moved and turned
 * together, so a room or a corridor is built from them like a kit.
 *
 * It is a sketch for building and laying out a game, not an engineering
 * drawing: frames, footings and netting are the makers' and the
 * installer's to size, and the checks are guidance only.
 *
 * Lengths are metres in the field's own frame: x across the field, y along
 * it, from its centre; a piece's `turnDeg` turns its length counter-
 * clockwise from x, seen from above. The field rides on its element
 * (`CourseElement.field`), so it is saved, synced and handed over with the
 * rest of the park; where it stands on the site is the element's `at`, its
 * turn there `PaintballField.turnDeg`.
 *
 * The same kit lays out a house (`use: 'house'`, ADR-0037, house
 * addendum): the plot instead of a playing area, no netting, house-sized
 * walls, doors and windows, a roof, and checks and a list for a house.
 */

import type { CourseElement, ElementKind, Palm, PlanPoint } from './models';
import { nextCode, roundPoint } from './site-plan';

// ------------------------------------------------------------- pieces --

/** Walls: they have two ends, which join other walls'. */
export type WallKind =
  | 'solid'
  | 'door'
  | 'window'
  /** A door and a window in one wall. */
  | 'door-window'
  /** A long, low slit to shoot through. */
  | 'slot'
  /** Waist high: cover when kneeling. */
  | 'half'
  /** Netting on a frame: seen through, not shot through. */
  | 'mesh';

export const WALL_KINDS: readonly WallKind[] = [
  'solid',
  'door',
  'window',
  'door-window',
  'slot',
  'half',
  'mesh',
];

/** Bunkers and props: they stand on their own. */
export type PropKind =
  | 'barrels'
  | 'tyres'
  | 'pallets'
  /** A cable reel on its side. */
  | 'spool'
  /** Inflatable cylinder. */
  | 'can'
  /** Inflatable triangle. */
  | 'dorito'
  /** Inflatable, long and low, to crawl along. */
  | 'snake'
  /** A raised lookout with a rail. */
  | 'tower'
  | 'flag'
  /** A team's start area. */
  | 'start-box';

export const PROP_KINDS: readonly PropKind[] = [
  'barrels',
  'tyres',
  'pallets',
  'spool',
  'can',
  'dorito',
  'snake',
  'tower',
  'flag',
  'start-box',
];

export type PieceKind = WallKind | PropKind;

const WALLS: ReadonlySet<PieceKind> = new Set<PieceKind>(WALL_KINDS);

export function isWall(kind: PieceKind): kind is WallKind {
  return WALLS.has(kind);
}

/** What a wall's face is made of. */
export type WallMaterial = 'plywood' | 'osb' | 'pallet' | 'mesh';

export const WALL_MATERIALS: readonly WallMaterial[] = [
  'plywood',
  'osb',
  'pallet',
  'mesh',
];

/** A hole in a wall: a door, a window or a slot. */
/** Which end of a doorway the door hangs from: towards the wall's start or end. */
export type DoorHinge = 'start' | 'end';
/** Which face of the wall the door opens to. */
export type DoorSwing = 'front' | 'back';

export interface Opening {
  readonly widthM: number;
  readonly heightM: number;
  /** From the ground to its foot; 0 for a door. */
  readonly sillM: number;
  /** Its centre's distance from the wall's centre, along the wall. */
  readonly offsetM: number;
  /** A door's hinge side and the face it opens to; doors only. */
  readonly hinge?: DoorHinge;
  readonly swing?: DoorSwing;
}

/** A doorway: an opening from the floor. */
export function isDoorway(o: Pick<Opening, 'sillM'>): boolean {
  return o.sillM < 0.05;
}

/** The other hinge side, or the other face: what a "flip" does. */
export function flipDoor(o: Opening, what: 'hinge' | 'swing'): Opening {
  return what === 'hinge'
    ? { ...o, hinge: o.hinge === 'end' ? 'start' : 'end' }
    : { ...o, swing: o.swing === 'back' ? 'front' : 'back' };
}

export type Team = 'a' | 'b';

export interface FieldPiece {
  readonly id: string;
  readonly kind: PieceKind;
  /** Its centre, m from the field's centre. */
  readonly x: number;
  readonly y: number;
  readonly turnDeg: number;
  /** Along its length (a wall's run), m. */
  readonly lengthM: number;
  /** Across it (a wall's thickness), m. */
  readonly depthM: number;
  readonly heightM: number;
  /** A wall's holes, in order along it. */
  readonly openings: readonly Opening[];
  /** A wall's face; props ignore it. */
  readonly material: WallMaterial;
  /** A flag's or start box's team. */
  readonly team: Team | null;
}

export type WallEndName = 'start' | 'end';

export interface WallEndRef {
  readonly pieceId: string;
  readonly end: WallEndName;
}

/** Two wall ends joined: they stay together. */
export interface WallLink {
  readonly a: WallEndRef;
  readonly b: WallEndRef;
}

export type FieldStyle = 'woodsball' | 'speedball' | 'scenario';

export const FIELD_STYLES: readonly FieldStyle[] = [
  'woodsball',
  'speedball',
  'scenario',
];

/** What the layout is for: a paintball field, or a house on its plot. */
export type LayoutUse = 'paintball' | 'house';

/** A house's roof, over the walls' outline. */
export type RoofKind = 'none' | 'flat' | 'pitched';

export const ROOF_KINDS: readonly RoofKind[] = ['pitched', 'flat', 'none'];

/** A pitched roof's slope, degrees. */
export const ROOF_PITCH_DEG = 25;
/** How far a roof reaches past the walls, m. */
export const ROOF_OVERHANG_M = 0.3;

export interface PaintballField {
  /** Older fields have none: they are paintball fields. */
  readonly use: LayoutUse;
  readonly style: FieldStyle;
  /** The playing area, across (x) and along (y), m. */
  readonly widthM: number;
  readonly lengthM: number;
  /** Between the playing area and the netting, m. */
  readonly bufferM: number;
  readonly netHeightM: number;
  /** The field's turn on the site plan, counter-clockwise from east. */
  readonly turnDeg: number;
  readonly pieces: readonly FieldPiece[];
  readonly links: readonly WallLink[];
  /** A house's roof; a paintball field has `none`. */
  readonly roof: RoofKind;
}

// ------------------------------------------------------------- limits --

export const FIELD_LIMITS = {
  sizeM: { min: 10, max: 200 },
  /** A house's plot. */
  plotM: { min: 4, max: 60 },
  bufferM: { min: 0, max: 20 },
  netHeightM: { min: 0, max: 15 },
  wallLengthM: { min: 0.4, max: 6 },
  wallHeightM: { min: 0.5, max: 3.5 },
  wallDepthM: { min: 0.05, max: 0.5 },
  propM: { min: 0.3, max: 12 },
} as const;

/** Wall ends closer than this snap together, m. */
export const SNAP_M = 0.5;
/** Turns go in steps of this, degrees. */
export const TURN_STEP_DEG = 15;
/** At most this many pieces on one field. */
export const FIELD_MAX_PIECES = 400;
/** A door narrower than this is tight for a player in kit, m. */
export const DOOR_MIN_WIDTH_M = 0.8;
/** A door lower than this makes players duck, m. */
export const DOOR_MIN_HEIGHT_M = 1.8;
/** A house's doors: at least this high to walk through upright, m. */
export const HOUSE_DOOR_MIN_HEIGHT_M = 2;
/** A wall standing alone taller than this needs bracing, m. */
export const FREESTANDING_MAX_M = 2;
/** Netting lower than this is worth checking with the supplier, m. */
export const NET_CHECK_M = 5;
/** Less than this between play and netting is worth checking, m. */
export const BUFFER_CHECK_M = 2;
/** A building board, m (1220 × 2440 mm). */
export const BOARD_W_M = 1.22;
export const BOARD_H_M = 2.44;
/** A pallet's face, m (EUR pallet on its side). */
export const PALLET_W_M = 1.2;
export const PALLET_H_M = 0.8;
/** Frame posts no farther apart than this, m. */
export const POST_GAP_M = 1.2;
/** Net posts no farther apart than this, m. */
export const NET_POST_GAP_M = 4;

// ----------------------------------------------------------- defaults --

interface PieceDefaults {
  readonly lengthM: number;
  readonly depthM: number;
  readonly heightM: number;
  readonly openings: readonly Opening[];
  readonly material: WallMaterial;
}

const WALL_H = 2;
const WALL_D = 0.12;

/** A ready-made piece of each kind, as the tray drops it. */
export const PIECE_DEFAULTS: Readonly<Record<PieceKind, PieceDefaults>> = {
  solid: wallDefaults(2.4, []),
  door: wallDefaults(2.4, [
    { widthM: 0.9, heightM: 1.9, sillM: 0, offsetM: 0 },
  ]),
  window: wallDefaults(2.4, [
    { widthM: 0.8, heightM: 0.6, sillM: 1, offsetM: 0 },
  ]),
  'door-window': wallDefaults(3.6, [
    { widthM: 0.9, heightM: 1.9, sillM: 0, offsetM: -0.9 },
    { widthM: 0.8, heightM: 0.6, sillM: 1, offsetM: 0.9 },
  ]),
  slot: wallDefaults(2.4, [
    { widthM: 1.6, heightM: 0.2, sillM: 1.15, offsetM: 0 },
  ]),
  half: { ...wallDefaults(2.4, []), heightM: 1.1 },
  mesh: { ...wallDefaults(2.4, []), material: 'mesh', depthM: 0.06 },
  barrels: propDefaults(1.2, 0.6, 0.9),
  tyres: propDefaults(1.4, 0.7, 1.0),
  pallets: propDefaults(1.2, 1.0, 1.2),
  spool: propDefaults(1.0, 1.4, 1.4),
  can: propDefaults(1.2, 1.2, 1.5),
  dorito: propDefaults(1.4, 1.2, 1.1),
  snake: propDefaults(6, 1.0, 0.9),
  tower: propDefaults(2.4, 2.4, 3.2),
  flag: propDefaults(0.6, 0.6, 2.5),
  'start-box': propDefaults(3, 2, 1.2),
};

const HOUSE_WALL_H = 2.5;

/** A house's walls: longer, taller, with a house's doors and windows. */
const HOUSE_WALLS: Readonly<Record<WallKind, PieceDefaults>> = {
  solid: wallDefaults(3.6, [], HOUSE_WALL_H),
  door: wallDefaults(
    3.6,
    [{ widthM: 0.9, heightM: 2.04, sillM: 0, offsetM: 0 }],
    HOUSE_WALL_H,
  ),
  window: wallDefaults(
    3.6,
    [{ widthM: 1.2, heightM: 1.2, sillM: 0.9, offsetM: 0 }],
    HOUSE_WALL_H,
  ),
  'door-window': wallDefaults(
    4.8,
    [
      { widthM: 0.9, heightM: 2.04, sillM: 0, offsetM: -1.2 },
      { widthM: 1.2, heightM: 1.2, sillM: 0.9, offsetM: 1 },
    ],
    HOUSE_WALL_H,
  ),
  // A high strip window, for a bathroom or a store.
  slot: wallDefaults(
    3.6,
    [{ widthM: 1.6, heightM: 0.4, sillM: 1.7, offsetM: 0 }],
    HOUSE_WALL_H,
  ),
  half: { ...wallDefaults(3.6, [], HOUSE_WALL_H), heightM: 1.1 },
  mesh: {
    ...wallDefaults(3.6, [], HOUSE_WALL_H),
    material: 'mesh',
    depthM: 0.06,
  },
};

/** What the tray drops for `kind`, on a field or in a house. */
export function pieceDefaults(
  kind: PieceKind,
  use: LayoutUse = 'paintball',
): PieceDefaults {
  return use === 'house' && isWall(kind)
    ? HOUSE_WALLS[kind]
    : PIECE_DEFAULTS[kind];
}

function wallDefaults(
  lengthM: number,
  openings: readonly Opening[],
  heightM = WALL_H,
): PieceDefaults {
  return {
    lengthM,
    depthM: WALL_D,
    heightM,
    openings,
    material: 'plywood',
  };
}

function propDefaults(
  lengthM: number,
  depthM: number,
  heightM: number,
): PieceDefaults {
  return { lengthM, depthM, heightM, openings: [], material: 'plywood' };
}

/** A new field: 40 × 30 m, its netting round it, nothing on it yet. */
export function defaultField(style: FieldStyle = 'woodsball'): PaintballField {
  return {
    use: 'paintball',
    roof: 'none',
    style,
    widthM: style === 'speedball' ? 36 : 40,
    lengthM: style === 'speedball' ? 45 : 60,
    bufferM: 3,
    netHeightM: 6,
    turnDeg: 0,
    pieces: [],
    links: [],
  };
}

/** A new house: a 12 × 10 m plot, a pitched roof, no walls yet. */
export function defaultHouse(): PaintballField {
  return {
    use: 'house',
    roof: 'pitched',
    style: 'woodsball',
    widthM: 12,
    lengthM: 10,
    bufferM: 0,
    netHeightM: 0,
    turnDeg: 0,
    pieces: [],
    links: [],
  };
}

/** A piece of `kind` at a place, ready-made (house-sized in a house). */
export function newPiece(
  id: string,
  kind: PieceKind,
  at: PlanPoint,
  turnDeg = 0,
  team: Team | null = null,
  use: LayoutUse = 'paintball',
): FieldPiece {
  const d = pieceDefaults(kind, use);
  return normalizePiece({
    id,
    kind,
    x: at.x,
    y: at.y,
    turnDeg,
    lengthM: d.lengthM,
    depthM: d.depthM,
    heightM: d.heightM,
    openings: d.openings,
    material: d.material,
    team: kind === 'flag' || kind === 'start-box' ? (team ?? 'a') : null,
  });
}

/** The next free id for a piece on this field ("p-12"). */
export function pieceId(field: PaintballField): string {
  let top = 0;
  for (const p of field.pieces) {
    const n = /^p-(\d+)$/.exec(p.id)?.[1];
    if (n) top = Math.max(top, Number(n));
  }
  return `p-${top + 1}`;
}

// -------------------------------------------------------- tidying up --

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
// `+ 0` turns -0 into 0.
const round2 = (v: number) => Math.round(v * 100) / 100 + 0;
const finite = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** A turn in degrees, from 0 to under 360. */
export function normTurnDeg(deg: number): number {
  const d = ((finite(deg, 0) % 360) + 360) % 360;
  return Math.round(d * 10) / 10 === 360 ? 0 : Math.round(d * 10) / 10;
}

/**
 * Keeps an opening inside its wall: no wider or taller than the wall
 * leaves room for, its foot on or above the ground, and not past an end.
 */
export function fitOpening(
  o: Partial<Opening>,
  wall: Pick<FieldPiece, 'lengthM' | 'heightM'>,
): Opening {
  const rim = 0.1;
  const widthM = round2(
    clamp(finite(o.widthM, 0.8), 0.1, Math.max(0.1, wall.lengthM - 2 * rim)),
  );
  const heightM = round2(
    clamp(finite(o.heightM, 0.6), 0.1, Math.max(0.1, wall.heightM - rim)),
  );
  const sillM = round2(
    clamp(finite(o.sillM, 0), 0, Math.max(0, wall.heightM - rim - heightM)),
  );
  const reach = Math.max(0, wall.lengthM / 2 - rim - widthM / 2);
  const offsetM = round2(clamp(finite(o.offsetM, 0), -reach, reach));
  if (!isDoorway({ sillM })) return { widthM, heightM, sillM, offsetM };
  return {
    widthM,
    heightM,
    sillM,
    offsetM,
    hinge: o.hinge === 'end' ? 'end' : 'start',
    swing: o.swing === 'front' ? 'front' : 'back',
  };
}

/** A piece with its sizes in bounds and its openings inside it. */
export function normalizePiece(p: FieldPiece): FieldPiece {
  const wall = isWall(p.kind);
  const lim = FIELD_LIMITS;
  const lengthM = round2(
    wall
      ? clamp(finite(p.lengthM, 2.4), lim.wallLengthM.min, lim.wallLengthM.max)
      : clamp(finite(p.lengthM, 1), lim.propM.min, lim.propM.max),
  );
  const heightM = round2(
    wall
      ? clamp(finite(p.heightM, 2), lim.wallHeightM.min, lim.wallHeightM.max)
      : clamp(finite(p.heightM, 1), lim.propM.min, lim.propM.max),
  );
  const depthM = round2(
    wall
      ? clamp(finite(p.depthM, WALL_D), lim.wallDepthM.min, lim.wallDepthM.max)
      : clamp(finite(p.depthM, 1), lim.propM.min, lim.propM.max),
  );
  const sized = { lengthM, heightM };
  return {
    ...p,
    x: round2(finite(p.x, 0)),
    y: round2(finite(p.y, 0)),
    turnDeg: normTurnDeg(p.turnDeg),
    lengthM,
    heightM,
    depthM,
    openings: wall
      ? (p.openings ?? []).slice(0, 4).map((o) => fitOpening(o, sized))
      : [],
    material: WALL_MATERIALS.includes(p.material) ? p.material : 'plywood',
    team: p.team === 'a' || p.team === 'b' ? p.team : null,
  };
}

/**
 * A field as saved, made safe to draw: sizes in bounds, pieces tidied,
 * links only between walls that still exist, one link per end.
 */
export function normalizeField(
  f: Partial<PaintballField> | null | undefined,
): PaintballField {
  const use: LayoutUse = f?.use === 'house' ? 'house' : 'paintball';
  const base = use === 'house' ? defaultHouse() : defaultField(f?.style);
  const lim = FIELD_LIMITS;
  const size = use === 'house' ? lim.plotM : lim.sizeM;
  const pieces = (f?.pieces ?? [])
    .filter(
      (p) =>
        p && (WALLS.has(p.kind) || PROP_KINDS.includes(p.kind as PropKind)),
    )
    .slice(0, FIELD_MAX_PIECES)
    .map(normalizePiece);
  const walls = new Set(pieces.filter((p) => isWall(p.kind)).map((p) => p.id));
  const used = new Set<string>();
  const links: WallLink[] = [];
  for (const l of f?.links ?? []) {
    const ka = endKey(l.a);
    const kb = endKey(l.b);
    if (!walls.has(l.a.pieceId) || !walls.has(l.b.pieceId)) continue;
    if (l.a.pieceId === l.b.pieceId || used.has(ka) || used.has(kb)) continue;
    used.add(ka);
    used.add(kb);
    links.push({ a: l.a, b: l.b });
  }
  return {
    use,
    roof: ROOF_KINDS.includes(f?.roof as RoofKind)
      ? (f?.roof as RoofKind)
      : base.roof,
    style: FIELD_STYLES.includes(f?.style as FieldStyle)
      ? (f?.style as FieldStyle)
      : base.style,
    widthM: round2(clamp(finite(f?.widthM, base.widthM), size.min, size.max)),
    lengthM: round2(
      clamp(finite(f?.lengthM, base.lengthM), size.min, size.max),
    ),
    bufferM: round2(
      clamp(finite(f?.bufferM, base.bufferM), lim.bufferM.min, lim.bufferM.max),
    ),
    netHeightM: round2(
      clamp(
        finite(f?.netHeightM, base.netHeightM),
        lim.netHeightM.min,
        lim.netHeightM.max,
      ),
    ),
    turnDeg: normTurnDeg(f?.turnDeg ?? 0),
    pieces,
    links,
  };
}

function endKey(e: WallEndRef): string {
  return `${e.pieceId}:${e.end}`;
}

// ---------------------------------------------------------- geometry --

const RAD = Math.PI / 180;

/** A unit step along a piece's length. */
export function pieceAxis(p: Pick<FieldPiece, 'turnDeg'>): PlanPoint {
  return { x: Math.cos(p.turnDeg * RAD), y: Math.sin(p.turnDeg * RAD) };
}

/** Where a wall's end is, in the field's frame. */
export function wallEnd(p: FieldPiece, end: WallEndName): PlanPoint {
  const u = pieceAxis(p);
  const s = end === 'start' ? -0.5 : 0.5;
  return {
    x: round2(p.x + u.x * p.lengthM * s),
    y: round2(p.y + u.y * p.lengthM * s),
  };
}

/** A piece's footprint: its four corners, counter-clockwise. */
export function footprint(p: FieldPiece): PlanPoint[] {
  const u = pieceAxis(p);
  const v = { x: -u.y, y: u.x };
  const hl = p.lengthM / 2;
  const hd = p.depthM / 2;
  return [
    [-hl, -hd],
    [hl, -hd],
    [hl, hd],
    [-hl, hd],
  ].map(([a, b]) => ({
    x: p.x + u.x * a + v.x * b,
    y: p.y + u.y * a + v.y * b,
  }));
}

/** Two convex outlines overlap (separating axis), by more than `slack` m. */
export function outlinesOverlap(
  a: readonly PlanPoint[],
  b: readonly PlanPoint[],
  slack = 0.02,
): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const n = { x: q.y - p.y, y: p.x - q.x };
      const len = Math.hypot(n.x, n.y) || 1;
      const axis = { x: n.x / len, y: n.y / len };
      const span = (poly2: readonly PlanPoint[]) => {
        let min = Infinity;
        let max = -Infinity;
        for (const c of poly2) {
          const d = c.x * axis.x + c.y * axis.y;
          min = Math.min(min, d);
          max = Math.max(max, d);
        }
        return { min, max };
      };
      const sa = span(a);
      const sb = span(b);
      if (sa.max - slack <= sb.min || sb.max - slack <= sa.min) return false;
    }
  }
  return true;
}

/** The pieces joined to `id`, it included: what moves with it. */
export function structureOf(field: PaintballField, id: string): Set<string> {
  const out = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const l of field.links) {
      const a = out.has(l.a.pieceId);
      const b = out.has(l.b.pieceId);
      if (a !== b) {
        out.add(a ? l.b.pieceId : l.a.pieceId);
        grew = true;
      }
    }
  }
  return out;
}

/** Each structure (walls joined together, or a piece alone), by piece id. */
export function structures(field: PaintballField): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of field.pieces) {
    if (out.has(p.id)) continue;
    for (const id of structureOf(field, p.id)) out.set(id, p.id);
  }
  return out;
}

function isLinked(field: PaintballField, e: WallEndRef): boolean {
  const k = endKey(e);
  return field.links.some((l) => endKey(l.a) === k || endKey(l.b) === k);
}

/** Wall ends nothing is joined to. */
export function freeEnds(field: PaintballField): WallEndRef[] {
  const out: WallEndRef[] = [];
  for (const p of field.pieces) {
    if (!isWall(p.kind)) continue;
    for (const end of ['start', 'end'] as const) {
      const ref = { pieceId: p.id, end };
      if (!isLinked(field, ref)) out.push(ref);
    }
  }
  return out;
}

function withPieces(
  field: PaintballField,
  change: (p: FieldPiece) => FieldPiece,
  ids: ReadonlySet<string>,
): PaintballField {
  return {
    ...field,
    pieces: field.pieces.map((p) => (ids.has(p.id) ? change(p) : p)),
  };
}

/** Shifts pieces by a step, m. */
export function shiftPieces(
  field: PaintballField,
  ids: ReadonlySet<string>,
  dx: number,
  dy: number,
): PaintballField {
  return withPieces(
    field,
    (p) => ({ ...p, x: round2(p.x + dx), y: round2(p.y + dy) }),
    ids,
  );
}

/**
 * Where a wall end of the moved pieces would join a free end of the
 * others: the nearest pair within `SNAP_M`, and the step that brings them
 * together. Null when nothing is near.
 */
export function findSnap(
  field: PaintballField,
  moved: ReadonlySet<string>,
): { from: WallEndRef; to: WallEndRef; dx: number; dy: number } | null {
  const byId = new Map(field.pieces.map((p) => [p.id, p]));
  const free = freeEnds(field);
  const mine = free.filter((e) => moved.has(e.pieceId));
  const theirs = free.filter((e) => !moved.has(e.pieceId));
  let best: {
    from: WallEndRef;
    to: WallEndRef;
    dx: number;
    dy: number;
  } | null = null;
  let bestD = SNAP_M;
  for (const m of mine) {
    const pm = wallEnd(byId.get(m.pieceId) as FieldPiece, m.end);
    for (const t of theirs) {
      const pt = wallEnd(byId.get(t.pieceId) as FieldPiece, t.end);
      const d = Math.hypot(pt.x - pm.x, pt.y - pm.y);
      if (d <= bestD) {
        bestD = d;
        best = { from: m, to: t, dx: pt.x - pm.x, dy: pt.y - pm.y };
      }
    }
  }
  return best;
}

/**
 * The wall whose face a wall's end stands against (a T-join: an inner
 * wall meeting an outer one), within `slack` m. Ends at the other wall's
 * own ends are left to `findSnap`.
 */
export function buttsAgainst(
  field: PaintballField,
  piece: FieldPiece,
  end: WallEndName,
  slack = 0.08,
): FieldPiece | null {
  const p = wallEnd(piece, end);
  for (const w of field.pieces) {
    if (w.id === piece.id || !isWall(w.kind)) continue;
    // Where two walls meet in line counts too: the end is still braced.
    const f = faceDistance(w, p, -0.01);
    if (f && Math.abs(f.gap) <= slack) return w;
  }
  return null;
}

/** Where a point is against a wall's face: the gap to it, and its side. */
function faceDistance(
  w: FieldPiece,
  p: PlanPoint,
  endMargin = 0.15,
): { gap: number; side: number; n: PlanPoint } | null {
  const u = pieceAxis(w);
  const n = { x: -u.y, y: u.x };
  const dx = p.x - w.x;
  const dy = p.y - w.y;
  const along = dx * u.x + dy * u.y;
  const across = dx * n.x + dy * n.y;
  // Not at its ends (unless asked): there the walls join end to end.
  if (Math.abs(along) > w.lengthM / 2 - endMargin) return null;
  const side = across >= 0 ? 1 : -1;
  return { gap: Math.abs(across) - w.depthM / 2, side, n };
}

/**
 * Where a free end of the moved walls would stand against another wall's
 * face, within `SNAP_M`, about square to it: the step that puts it there.
 */
export function findButt(
  field: PaintballField,
  moved: ReadonlySet<string>,
): { pieceId: string; against: string; dx: number; dy: number } | null {
  let best: {
    pieceId: string;
    against: string;
    dx: number;
    dy: number;
  } | null = null;
  let bestD = SNAP_M;
  const others = field.pieces.filter((p) => isWall(p.kind) && !moved.has(p.id));
  for (const e of freeEnds(field)) {
    if (!moved.has(e.pieceId)) continue;
    const m = field.pieces.find((p) => p.id === e.pieceId) as FieldPiece;
    const pm = wallEnd(m, e.end);
    const um = pieceAxis(m);
    for (const w of others) {
      const uw = pieceAxis(w);
      // Square-ish to it: a wall along another doesn't butt it.
      if (Math.abs(um.x * uw.x + um.y * uw.y) > 0.5) continue;
      const f = faceDistance(w, pm);
      if (!f || Math.abs(f.gap) > bestD) continue;
      bestD = Math.abs(f.gap);
      const step = -f.gap * f.side;
      best = {
        pieceId: m.id,
        against: w.id,
        dx: round2(f.n.x * step),
        dy: round2(f.n.y * step),
      };
    }
  }
  return best;
}

export interface MoveResult {
  readonly field: PaintballField;
  /** The join made on the way, if the move ended at another wall's end. */
  readonly joined: WallLink | null;
  /** The wall a moved wall's end now stands against (a T-join), if any. */
  readonly butts?: string | null;
}

/**
 * Moves a piece, and every wall joined to it, so it is centred at `to`;
 * then, if one of their free ends lands near another wall's free end,
 * pulls them together and joins them.
 */
export function movePiece(
  field: PaintballField,
  id: string,
  to: PlanPoint,
  snap = true,
): MoveResult {
  const piece = field.pieces.find((p) => p.id === id);
  if (!piece) return { field, joined: null };
  const group = structureOf(field, id);
  let next = shiftPieces(field, group, to.x - piece.x, to.y - piece.y);
  if (!snap) return { field: next, joined: null };
  const s = findSnap(next, group);
  if (!s) {
    const b = findButt(next, group);
    if (!b) return { field: next, joined: null };
    return {
      field: shiftPieces(next, group, b.dx, b.dy),
      joined: null,
      butts: b.against,
    };
  }
  next = shiftPieces(next, group, s.dx, s.dy);
  const link = { a: s.from, b: s.to };
  return { field: { ...next, links: [...next.links, link] }, joined: link };
}

/** Where a step of a piece's centre would put it; for a live drag. */
export function previewMove(
  field: PaintballField,
  id: string,
  to: PlanPoint,
): { field: PaintballField; snapped: boolean } {
  const r = movePiece(field, id, to);
  return { field: r.field, snapped: !!r.joined || !!r.butts };
}

/** Turns a point about a centre, degrees counter-clockwise. */
function turnAbout(p: PlanPoint, c: PlanPoint, deg: number): PlanPoint {
  const a = deg * RAD;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return {
    x: round2(c.x + dx * Math.cos(a) - dy * Math.sin(a)),
    y: round2(c.y + dx * Math.sin(a) + dy * Math.cos(a)),
  };
}

/** Turns a piece, and every wall joined to it, about its centre. */
export function turnPiece(
  field: PaintballField,
  id: string,
  byDeg: number,
): PaintballField {
  const piece = field.pieces.find((p) => p.id === id);
  if (!piece) return field;
  const group = structureOf(field, id);
  const c = { x: piece.x, y: piece.y };
  return withPieces(
    field,
    (p) => {
      const at = turnAbout(p, c, byDeg);
      return { ...p, ...at, turnDeg: normTurnDeg(p.turnDeg + byDeg) };
    },
    group,
  );
}

/** Takes a piece off its joins: it then moves alone. */
export function unlinkPiece(field: PaintballField, id: string): PaintballField {
  return {
    ...field,
    links: field.links.filter((l) => l.a.pieceId !== id && l.b.pieceId !== id),
  };
}

/** Takes a piece off the field, and its joins with it. */
export function removePiece(field: PaintballField, id: string): PaintballField {
  const unlinked = unlinkPiece(field, id);
  return { ...unlinked, pieces: unlinked.pieces.filter((p) => p.id !== id) };
}

/** Replaces one piece, tidied; joined walls keep their ends together. */
export function updatePiece(
  field: PaintballField,
  next: FieldPiece,
): PaintballField {
  const before = field.pieces.find((p) => p.id === next.id);
  if (!before) return field;
  const tidy = normalizePiece(
    isWall(next.kind) ? next : { ...next, openings: [] },
  );
  // A wall that got longer or shorter keeps the end that is joined (its
  // start, when both are) where it was.
  let placed = tidy;
  if (isWall(tidy.kind) && tidy.lengthM !== before.lengthM) {
    const keep: WallEndName = isLinked(field, {
      pieceId: tidy.id,
      end: 'start',
    })
      ? 'start'
      : isLinked(field, { pieceId: tidy.id, end: 'end' })
        ? 'end'
        : 'start';
    const anchor = wallEnd(before, keep);
    const u = pieceAxis(tidy);
    const s = keep === 'start' ? 0.5 : -0.5;
    placed = {
      ...tidy,
      x: round2(anchor.x + u.x * tidy.lengthM * s),
      y: round2(anchor.y + u.y * tidy.lengthM * s),
    };
  }
  let out: PaintballField = {
    ...field,
    pieces: field.pieces.map((p) => (p.id === placed.id ? placed : p)),
  };
  // A join whose ends drifted apart (a length change at the joined end) is
  // dropped rather than left pretending.
  out = {
    ...out,
    links: out.links.filter((l) => {
      const a = out.pieces.find((p) => p.id === l.a.pieceId);
      const b = out.pieces.find((p) => p.id === l.b.pieceId);
      if (!a || !b || !isWall(a.kind) || !isWall(b.kind)) return false;
      const ea = wallEnd(a, l.a.end);
      const eb = wallEnd(b, l.b.end);
      return Math.hypot(ea.x - eb.x, ea.y - eb.y) < 0.05;
    }),
  };
  return out;
}

/** Which way a new wall leaves the end it is added to. */
export type ExtendTurn = 'straight' | 'left' | 'right';

export const EXTEND_TURNS: readonly ExtendTurn[] = [
  'straight',
  'left',
  'right',
];

/**
 * Adds a wall of `kind` from a free end of a wall, going straight on or
 * turning a right angle, and joins them. Null when that end is taken or
 * the piece isn't a wall.
 */
export function extendWall(
  field: PaintballField,
  from: WallEndRef,
  kind: WallKind,
  turn: ExtendTurn,
  id = pieceId(field),
  lengthM?: number,
): { field: PaintballField; piece: FieldPiece } | null {
  const wall = field.pieces.find((p) => p.id === from.pieceId);
  if (!wall || !isWall(wall.kind) || isLinked(field, from)) return null;
  const at = wallEnd(wall, from.end);
  // Leaving the end, outwards: along the wall from its end, backwards from
  // its start.
  const out = from.end === 'end' ? wall.turnDeg : wall.turnDeg + 180;
  const dir = out + (turn === 'left' ? 90 : turn === 'right' ? -90 : 0);
  const made = newPiece(id, kind, at, dir, null, field.use);
  const base = normalizePiece({ ...made, lengthM: lengthM ?? made.lengthM });
  const u = pieceAxis(base);
  const piece = normalizePiece({
    ...base,
    heightM: kind === 'half' ? base.heightM : wall.heightM,
    material:
      kind === 'mesh'
        ? 'mesh'
        : wall.material === 'mesh'
          ? 'plywood'
          : wall.material,
    x: at.x + (u.x * base.lengthM) / 2,
    y: at.y + (u.y * base.lengthM) / 2,
  });
  return {
    field: {
      ...field,
      pieces: [...field.pieces, piece],
      links: [
        ...field.links,
        { a: from, b: { pieceId: piece.id, end: 'start' } },
      ],
    },
    piece,
  };
}

/** A copy of a piece (and the walls joined to it) beside it. */
export function duplicatePiece(
  field: PaintballField,
  id: string,
): { field: PaintballField; ids: string[] } {
  const group = structureOf(field, id);
  const pieces = field.pieces.filter((p) => group.has(p.id));
  if (pieces.length === 0) return { field, ids: [] };
  const xs = pieces.flatMap((p) => footprint(p).map((c) => c.x));
  const step = round2(Math.max(...xs) - Math.min(...xs) + 1);
  const map = new Map<string, string>();
  let next = field;
  for (const p of pieces) {
    const nid = pieceId(next);
    map.set(p.id, nid);
    next = {
      ...next,
      pieces: [...next.pieces, { ...p, id: nid, x: round2(p.x + step) }],
    };
  }
  const links = field.links
    .filter((l) => group.has(l.a.pieceId) && group.has(l.b.pieceId))
    .map((l) => ({
      a: { ...l.a, pieceId: map.get(l.a.pieceId) as string },
      b: { ...l.b, pieceId: map.get(l.b.pieceId) as string },
    }));
  return {
    field: { ...next, links: [...next.links, ...links] },
    ids: [...map.values()],
  };
}

// ---------------------------------------------------------- templates --

export type StructureTemplateId =
  | 'room'
  | 'corner'
  | 'corridor'
  | 'bunker-line'
  | 'fort'
  | 'house-room'
  | 'partition';

/** What a paintball field's tray offers to stamp. */
export const STRUCTURE_TEMPLATES: readonly StructureTemplateId[] = [
  'room',
  'corner',
  'corridor',
  'bunker-line',
  'fort',
];

/** What a house's tray offers: a room, an inner wall with a door, a corner. */
export const HOUSE_STRUCTURES: readonly StructureTemplateId[] = [
  'house-room',
  'partition',
  'corner',
];

/** The ready-made structures for a layout's use. */
export function structuresFor(use: LayoutUse): readonly StructureTemplateId[] {
  return use === 'house' ? HOUSE_STRUCTURES : STRUCTURE_TEMPLATES;
}

/**
 * One wall of a template: what it is, how it turns from the last, and its
 * length when not the kind's own.
 */
interface Run {
  readonly kind: WallKind;
  readonly turn: ExtendTurn;
  readonly lengthM?: number;
}

const CLOSED: ReadonlySet<StructureTemplateId> = new Set<StructureTemplateId>([
  'room',
  'fort',
  'house-room',
]);

const RUNS: Readonly<Record<StructureTemplateId, readonly Run[]>> = {
  // A room: four walls round, a door in one, windows in two.
  room: [
    { kind: 'door', turn: 'straight' },
    { kind: 'window', turn: 'left' },
    { kind: 'solid', turn: 'left' },
    { kind: 'window', turn: 'left' },
  ],
  corner: [
    { kind: 'slot', turn: 'straight' },
    { kind: 'window', turn: 'left' },
  ],
  corridor: [
    { kind: 'solid', turn: 'straight' },
    { kind: 'window', turn: 'straight' },
    { kind: 'solid', turn: 'straight' },
  ],
  'bunker-line': [
    { kind: 'half', turn: 'straight' },
    { kind: 'slot', turn: 'straight' },
    { kind: 'half', turn: 'straight' },
  ],
  // A fort: a room with a door on two sides and a slot on each other.
  fort: [
    { kind: 'door', turn: 'straight' },
    { kind: 'slot', turn: 'left' },
    { kind: 'door', turn: 'left' },
    { kind: 'slot', turn: 'left' },
  ],
  // A room of a house, 3.6 m square: a door, two windows.
  'house-room': [
    { kind: 'door', turn: 'straight' },
    { kind: 'window', turn: 'left' },
    { kind: 'solid', turn: 'left' },
    { kind: 'window', turn: 'left' },
  ],
  // An inner wall with a door, to butt between two outer walls.
  partition: [{ kind: 'door', turn: 'straight' }],
};

/**
 * Builds a template's walls, joined, its first wall's centre at `at`. A
 * closed shape (the room, the fort) also joins its last wall to its first.
 */
export function stampTemplate(
  field: PaintballField,
  template: StructureTemplateId,
  at: PlanPoint,
  turnDeg = 0,
): { field: PaintballField; ids: string[] } {
  return stampRuns(field, RUNS[template], at, turnDeg, CLOSED.has(template));
}

/**
 * Builds walls one after another, each joined to the last, the first
 * one's centre at `at`; `closed` joins the last back to the first when
 * they meet.
 */
function stampRuns(
  field: PaintballField,
  runs: readonly Run[],
  at: PlanPoint,
  turnDeg: number,
  closed: boolean,
): { field: PaintballField; ids: string[] } {
  const made = newPiece(
    pieceId(field),
    runs[0].kind,
    at,
    turnDeg,
    null,
    field.use,
  );
  const first = normalizePiece({
    ...made,
    lengthM: runs[0].lengthM ?? made.lengthM,
  });
  let next: PaintballField = { ...field, pieces: [...field.pieces, first] };
  const ids = [first.id];
  let last = first;
  for (const run of runs.slice(1)) {
    const r = extendWall(
      next,
      { pieceId: last.id, end: 'end' },
      run.kind,
      run.turn,
      pieceId(next),
      run.lengthM,
    );
    if (!r) break;
    next = r.field;
    last = r.piece;
    ids.push(last.id);
  }
  if (closed && ids.length > 2) {
    const a = wallEnd(last, 'end');
    const b = wallEnd(first, 'start');
    if (Math.hypot(a.x - b.x, a.y - b.y) < 0.05) {
      next = {
        ...next,
        links: [
          ...next.links,
          {
            a: { pieceId: last.id, end: 'end' },
            b: { pieceId: first.id, end: 'start' },
          },
        ],
      };
    }
  }
  return { field: next, ids };
}

export type FieldTemplateId = 'empty' | 'village' | 'speedball';

export const FIELD_TEMPLATES: readonly FieldTemplateId[] = [
  'empty',
  'village',
  'speedball',
];

/**
 * A field to start from: empty, a small village of rooms and cover, or a
 * mirrored speedball layout of inflatables. Both teams get a start box and
 * a flag at their end.
 */
export function fieldFromTemplate(template: FieldTemplateId): PaintballField {
  if (template === 'empty') return defaultField('woodsball');
  const style: FieldStyle = template === 'speedball' ? 'speedball' : 'scenario';
  let f = defaultField(style);
  const add = (
    kind: PieceKind,
    x: number,
    y: number,
    turn = 0,
    team: Team | null = null,
  ) => {
    f = {
      ...f,
      pieces: [...f.pieces, newPiece(pieceId(f), kind, { x, y }, turn, team)],
    };
  };
  const ends = f.lengthM / 2 - 3;
  add('start-box', 0, -ends, 0, 'a');
  add('start-box', 0, ends, 0, 'b');
  add('flag', 0, -ends + 3, 0, 'a');
  add('flag', 0, ends - 3, 0, 'b');
  if (template === 'speedball') {
    // Mirrored about the middle: what one team has, the other has too.
    const half: [PieceKind, number, number, number][] = [
      ['snake', -12, -6, 90],
      ['can', 6, -12, 0],
      ['dorito', -5, -14, 0],
      ['dorito', 10, -4, 0],
      ['can', 0, -6, 0],
    ];
    for (const [kind, x, y, turn] of half) {
      add(kind, x, y, turn);
      add(kind, -x, -y, normTurnDeg(turn + 180));
    }
    add('tower', 0, 0, 0);
    return f;
  }
  f = stampTemplate(f, 'room', { x: -10, y: -6 }).field;
  f = stampTemplate(f, 'room', { x: 8, y: 8 }, 90).field;
  f = stampTemplate(f, 'corridor', { x: 0, y: 0 }, 90).field;
  f = stampTemplate(f, 'corner', { x: 12, y: -14 }).field;
  f = stampTemplate(f, 'corner', { x: -12, y: 14 }, 180).field;
  add('barrels', -4, -14);
  add('barrels', 4, 14);
  add('tyres', 14, 0, 90);
  add('tyres', -14, 0, 90);
  add('pallets', -6, 6, 45);
  add('pallets', 6, -6, 45);
  add('spool', 0, -18);
  add('spool', 0, 18);
  add('tower', -15, -20);
  add('tower', 15, 20);
  return f;
}

export type HouseTemplateId = 'house-empty' | 'house-cabin' | 'house-two-rooms';

export const HOUSE_TEMPLATES: readonly HouseTemplateId[] = [
  'house-empty',
  'house-cabin',
  'house-two-rooms',
];

/**
 * A house to start from: an empty plot, a one-room cabin (4.8 × 3.6 m,
 * a door and three windows), or two rooms (7.2 × 4.8 m) with an inner
 * wall and a door between them. Walls are centred on the lines given.
 */
export function houseFromTemplate(template: HouseTemplateId): PaintballField {
  let f = defaultHouse();
  if (template === 'house-empty') return f;
  if (template === 'house-cabin') {
    return stampRuns(
      f,
      [
        { kind: 'door', turn: 'straight', lengthM: 4.8 },
        { kind: 'window', turn: 'left', lengthM: 3.6 },
        { kind: 'window', turn: 'left', lengthM: 4.8 },
        { kind: 'window', turn: 'left', lengthM: 3.6 },
      ],
      { x: 0, y: -1.8 },
      0,
      true,
    ).field;
  }
  f = stampRuns(
    f,
    [
      { kind: 'door', turn: 'straight', lengthM: 3.6 },
      { kind: 'window', turn: 'straight', lengthM: 3.6 },
      { kind: 'window', turn: 'left', lengthM: 4.8 },
      { kind: 'window', turn: 'left', lengthM: 3.6 },
      { kind: 'solid', turn: 'straight', lengthM: 3.6 },
      { kind: 'window', turn: 'left', lengthM: 4.8 },
    ],
    { x: -1.8, y: -2.4 },
    0,
    true,
  ).field;
  // The inner wall, its ends against the inner faces of the long walls.
  const inner = normalizePiece({
    ...newPiece(pieceId(f), 'door', { x: 0, y: 0 }, 90, null, 'house'),
    lengthM: 4.8 - WALL_D,
  });
  return { ...f, pieces: [...f.pieces, inner] };
}

/** A layout to start from, for a field or a house. */
export function layoutFromTemplate(
  template: FieldTemplateId | HouseTemplateId,
): PaintballField {
  return (HOUSE_TEMPLATES as readonly string[]).includes(template)
    ? houseFromTemplate(template as HouseTemplateId)
    : fieldFromTemplate(template as FieldTemplateId);
}

/**
 * The walls' outline in the layout's frame, square to it: where a
 * house's floor and roof go. Null with no walls.
 */
export function wallsBox(
  field: PaintballField,
): { minX: number; maxX: number; minY: number; maxY: number } | null {
  const corners = field.pieces
    .filter((p) => isWall(p.kind))
    .flatMap((p) => footprint(p));
  if (corners.length === 0) return null;
  return {
    minX: round2(Math.min(...corners.map((c) => c.x))),
    maxX: round2(Math.max(...corners.map((c) => c.x))),
    minY: round2(Math.min(...corners.map((c) => c.y))),
    maxY: round2(Math.max(...corners.map((c) => c.y))),
  };
}

/** A house's roof: over the walls, at their tallest. Null with none. */
export function houseRoof(field: PaintballField): {
  readonly kind: 'flat' | 'pitched';
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  /** Where it sits, on the walls, m. */
  readonly eavesM: number;
  /** The ridge above the eaves (0 when flat), m. */
  readonly riseM: number;
  /** The ridge runs along x (true) or y. */
  readonly alongX: boolean;
  readonly areaM2: number;
} | null {
  if (field.use !== 'house' || field.roof === 'none') return null;
  const box = wallsBox(field);
  if (!box) return null;
  const o = ROOF_OVERHANG_M;
  const minX = box.minX - o;
  const maxX = box.maxX + o;
  const minY = box.minY - o;
  const maxY = box.maxY + o;
  const w = maxX - minX;
  const l = maxY - minY;
  const alongX = w >= l;
  const span = alongX ? l : w;
  const pitched = field.roof === 'pitched';
  const slope = ROOF_PITCH_DEG * RAD;
  const eavesM = Math.max(
    ...field.pieces.filter((p) => isWall(p.kind)).map((p) => p.heightM),
  );
  return {
    kind: pitched ? 'pitched' : 'flat',
    minX: round2(minX),
    maxX: round2(maxX),
    minY: round2(minY),
    maxY: round2(maxY),
    eavesM,
    riseM: pitched ? round2((span / 2) * Math.tan(slope)) : 0,
    alongX,
    areaM2: Math.round(((w * l) / (pitched ? Math.cos(slope) : 1)) * 10) / 10,
  };
}

// ------------------------------------------------------------- checks --

export type FieldCheckId =
  | 'outside'
  | 'overlap'
  | 'door-narrow'
  | 'door-low'
  | 'freestanding'
  | 'net-low'
  | 'buffer-small'
  | 'start-boxes'
  | 'no-door'
  | 'empty';

export interface FieldCheck {
  readonly id: FieldCheckId;
  readonly level: 'bad' | 'warn' | 'info' | 'ok';
  /** The pieces it is about, to select them. */
  readonly pieceIds: readonly string[];
  /** A number to show, if any (a count, a height). */
  readonly value: number | null;
}

/**
 * What to look at before building or playing: pieces off the playing
 * area or on top of each other, tight doors, tall walls standing alone,
 * low netting. Guidance only: the netting, the walls' frames and the rules
 * of play are for the netting supplier, the builder and the insurer.
 */
export function fieldChecks(field: PaintballField): FieldCheck[] {
  const out: FieldCheck[] = [];
  const house = field.use === 'house';
  const doorMin = house ? HOUSE_DOOR_MIN_HEIGHT_M : DOOR_MIN_HEIGHT_M;
  const hw = field.widthM / 2;
  const hl = field.lengthM / 2;
  if (field.pieces.length === 0) {
    out.push({ id: 'empty', level: 'info', pieceIds: [], value: null });
  }
  const outside = field.pieces.filter((p) =>
    footprint(p).some(
      (c) => Math.abs(c.x) > hw + 0.01 || Math.abs(c.y) > hl + 0.01,
    ),
  );
  if (outside.length) {
    out.push({
      id: 'outside',
      level: 'bad',
      pieceIds: outside.map((p) => p.id),
      value: outside.length,
    });
  }
  const shapes = field.pieces.map((p) => ({ p, f: footprint(p) }));
  const overlapping = new Set<string>();
  for (let i = 0; i < shapes.length; i++) {
    for (let j = i + 1; j < shapes.length; j++) {
      const a = shapes[i];
      const b = shapes[j];
      if (joined(field, a.p.id, b.p.id)) continue;
      if (outlinesOverlap(a.f, b.f, 0.05)) {
        overlapping.add(a.p.id);
        overlapping.add(b.p.id);
      }
    }
  }
  if (overlapping.size) {
    out.push({
      id: 'overlap',
      level: 'warn',
      pieceIds: [...overlapping],
      value: overlapping.size,
    });
  }
  const doors = field.pieces.filter(
    (p) => p.kind === 'door' || p.kind === 'door-window',
  );
  const doorOpenings = doors.flatMap((p) =>
    p.openings.filter((o) => o.sillM < 0.05).map((o) => ({ p, o })),
  );
  const narrow = doorOpenings.filter((d) => d.o.widthM < DOOR_MIN_WIDTH_M);
  if (narrow.length) {
    out.push({
      id: 'door-narrow',
      level: 'warn',
      pieceIds: narrow.map((d) => d.p.id),
      value: DOOR_MIN_WIDTH_M,
    });
  }
  const low = doorOpenings.filter((d) => d.o.heightM < doorMin);
  if (low.length) {
    out.push({
      id: 'door-low',
      level: house ? 'warn' : 'info',
      pieceIds: low.map((d) => d.p.id),
      value: doorMin,
    });
  }
  // Alone: joined to nothing, and neither end against another wall.
  const alone = field.pieces.filter(
    (p) =>
      isWall(p.kind) &&
      p.heightM > FREESTANDING_MAX_M &&
      structureOf(field, p.id).size === 1 &&
      !buttsAgainst(field, p, 'start') &&
      !buttsAgainst(field, p, 'end'),
  );
  if (alone.length) {
    out.push({
      id: 'freestanding',
      level: 'warn',
      pieceIds: alone.map((p) => p.id),
      value: FREESTANDING_MAX_M,
    });
  }
  if (house) {
    const walls = field.pieces.filter((p) => isWall(p.kind));
    if (walls.length > 0 && doorOpenings.length === 0) {
      out.push({ id: 'no-door', level: 'warn', pieceIds: [], value: null });
    }
    return out;
  }
  out.push(
    field.netHeightM < NET_CHECK_M
      ? { id: 'net-low', level: 'warn', pieceIds: [], value: NET_CHECK_M }
      : { id: 'net-low', level: 'ok', pieceIds: [], value: field.netHeightM },
  );
  if (field.bufferM < BUFFER_CHECK_M) {
    out.push({
      id: 'buffer-small',
      level: 'warn',
      pieceIds: [],
      value: BUFFER_CHECK_M,
    });
  }
  const boxes = field.pieces.filter((p) => p.kind === 'start-box');
  const teams = new Set(boxes.map((p) => p.team));
  if (!(teams.has('a') && teams.has('b'))) {
    out.push({
      id: 'start-boxes',
      level: 'info',
      pieceIds: boxes.map((p) => p.id),
      value: boxes.length,
    });
  }
  return out;
}

function joined(field: PaintballField, a: string, b: string): boolean {
  return field.links.some(
    (l) =>
      (l.a.pieceId === a && l.b.pieceId === b) ||
      (l.a.pieceId === b && l.b.pieceId === a),
  );
}

// ---------------------------------------------------------- materials --

export interface FieldMaterials {
  /** Building boards for the wall faces (plywood or OSB), one skin. */
  readonly boards: number;
  /** Pallets for pallet walls. */
  readonly pallets: number;
  /** Mesh for mesh walls, m². */
  readonly meshM2: number;
  /** Wall frame posts. */
  readonly posts: number;
  /** Rails between them, m. */
  readonly railM: number;
  readonly openings: number;
  /** Props by kind, as counted on the field. */
  readonly props: Readonly<Partial<Record<PropKind, number>>>;
  /** Drums in the barrel stacks, tyres in the tyre stacks. */
  readonly drums: number;
  readonly tyres: number;
  /** Netting round the field, m², and its posts. */
  readonly netM2: number;
  readonly netPosts: number;
  /** Length of walls, m. */
  readonly wallM: number;
  /** Doors (openings from the floor) and windows. */
  readonly doors: number;
  readonly windows: number;
  /** A house's roof and floor, m² (0 for a field). */
  readonly roofM2: number;
  readonly floorM2: number;
}

/**
 * About what the field takes to build: boards, frames, props and the
 * netting round it. An estimate for ordering, with 10 % on the boards for
 * cuts; the builder's take-off is what counts.
 */
export function fieldMaterials(field: PaintballField): FieldMaterials {
  let boardArea = 0;
  let pallets = 0;
  let meshM2 = 0;
  let posts = 0;
  let railM = 0;
  let openings = 0;
  let wallM = 0;
  let drums = 0;
  let tyres = 0;
  let doors = 0;
  const house = field.use === 'house';
  // A house's walls are boarded inside and out.
  const skins = house ? 2 : 1;
  const props: Partial<Record<PropKind, number>> = {};
  for (const p of field.pieces) {
    if (isWall(p.kind)) {
      wallM += p.lengthM;
      const holes = p.openings.reduce((a, o) => a + o.widthM * o.heightM, 0);
      const face = Math.max(0, p.lengthM * p.heightM - holes);
      openings += p.openings.length;
      doors += p.openings.filter((o) => o.sillM < 0.05).length;
      if (p.material === 'pallet') {
        pallets +=
          Math.ceil(p.lengthM / PALLET_W_M) * Math.ceil(p.heightM / PALLET_H_M);
      } else if (p.material === 'mesh') {
        meshM2 += face;
      } else {
        boardArea += face * skins;
      }
      posts += Math.ceil(p.lengthM / POST_GAP_M) + 1;
      // Top and bottom rails, a middle one on tall walls, and one over and
      // under each hole.
      const rails = p.heightM > 1.5 ? 3 : 2;
      railM +=
        p.lengthM * rails + p.openings.reduce((a, o) => a + 2 * o.widthM, 0);
    } else {
      const kind = p.kind as PropKind;
      props[kind] = (props[kind] ?? 0) + 1;
      if (kind === 'barrels') {
        drums +=
          Math.ceil(p.lengthM / 0.6) *
          Math.ceil(p.depthM / 0.6) *
          Math.max(1, Math.round(p.heightM / 0.9));
      }
      if (kind === 'tyres') {
        tyres +=
          Math.ceil(p.lengthM / 0.7) *
          Math.ceil(p.depthM / 0.7) *
          Math.ceil(p.heightM / 0.25);
      }
      if (kind === 'pallets') {
        pallets += Math.ceil(p.heightM / 0.15) * Math.ceil(p.lengthM / 1.2);
      }
    }
  }
  // Posts shared at a join are counted once.
  posts -= field.links.length;
  const perimeter = house
    ? 0
    : 2 * (field.widthM + field.lengthM + 4 * field.bufferM);
  const box = house ? wallsBox(field) : null;
  return {
    boards: Math.ceil((boardArea * 1.1) / (BOARD_W_M * BOARD_H_M)),
    pallets,
    meshM2: Math.round(meshM2 * 10) / 10,
    posts: Math.max(0, posts),
    railM: Math.round(railM * 10) / 10,
    openings,
    props,
    drums,
    tyres,
    netM2: Math.round(perimeter * field.netHeightM),
    netPosts: field.netHeightM > 0 ? Math.ceil(perimeter / NET_POST_GAP_M) : 0,
    wallM: Math.round(wallM * 10) / 10,
    doors,
    windows: openings - doors,
    roofM2: houseRoof(field)?.areaM2 ?? 0,
    floorM2: box
      ? Math.round((box.maxX - box.minX) * (box.maxY - box.minY) * 10) / 10
      : 0,
  };
}

// --------------------------------------------------------- on the site --

/** The field's outline on the site plan, its netting included. */
export function fieldOutline(
  field: PaintballField,
  at: PlanPoint,
): PlanPoint[] {
  const hw = field.widthM / 2 + field.bufferM;
  const hl = field.lengthM / 2 + field.bufferM;
  return [
    [-hw, -hl],
    [hw, -hl],
    [hw, hl],
    [-hw, hl],
  ].map(([x, y]) => fieldToPlan(field, at, { x, y }));
}

/** A point in the field's frame, on the site plan. */
export function fieldToPlan(
  field: Pick<PaintballField, 'turnDeg'>,
  at: PlanPoint,
  p: PlanPoint,
): PlanPoint {
  const a = field.turnDeg * RAD;
  return {
    x: at.x + p.x * Math.cos(a) - p.y * Math.sin(a),
    y: at.y + p.x * Math.sin(a) + p.y * Math.cos(a),
  };
}

/** A point on the site plan, in the field's frame. */
export function planToField(
  field: Pick<PaintballField, 'turnDeg'>,
  at: PlanPoint,
  p: PlanPoint,
): PlanPoint {
  const a = -field.turnDeg * RAD;
  const dx = p.x - at.x;
  const dy = p.y - at.y;
  return {
    x: dx * Math.cos(a) - dy * Math.sin(a),
    y: dx * Math.sin(a) + dy * Math.cos(a),
  };
}

/**
 * A new paintball field (ADR-0037, paintball addendum), from a template,
 * standing clear of what is on the plan, near its middle.
 */
export function newPaintballField(
  id: string,
  elements: readonly CourseElement[],
  palms: readonly Palm[],
  template: FieldTemplateId = 'empty',
  at: PlanPoint | null = null,
): CourseElement {
  return newLayout(id, 'paintball-field', elements, palms, template, at);
}

/** A new house on its plot (ADR-0037, house addendum), from a template. */
export function newHouse(
  id: string,
  elements: readonly CourseElement[],
  palms: readonly Palm[],
  template: HouseTemplateId = 'house-cabin',
  at: PlanPoint | null = null,
): CourseElement {
  return newLayout(id, 'house', elements, palms, template, at);
}

/**
 * An element's layout, made safe to draw: a house's is a house even
 * before it has one saved.
 */
export function layoutOf(
  e: Pick<CourseElement, 'kind' | 'field'>,
): PaintballField {
  return normalizeField(
    e.kind === 'house' ? { ...e.field, use: 'house' } : e.field,
  );
}

/** The element kinds that carry a layout of walls and pieces. */
export const LAYOUT_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'paintball-field',
  'house',
]);

/** How far a layout reaches from its centre, any way it is turned, m. */
function reach(f: PaintballField): number {
  return Math.hypot(f.widthM / 2 + f.bufferM, f.lengthM / 2 + f.bufferM);
}

/**
 * The nearest spot to `want`, in rings round it, where a disc of radius
 * `r` keeps 2 m clear of every disc taken.
 */
function clearSpot(
  want: PlanPoint,
  taken: readonly { p: PlanPoint; r: number }[],
  r: number,
): PlanPoint {
  const clear = (q: PlanPoint) =>
    taken.every((t) => Math.hypot(q.x - t.p.x, q.y - t.p.y) >= r + t.r + 2);
  if (clear(want)) return want;
  const step = Math.max(2, r / 2);
  for (let ring = 1; ring <= 40; ring++) {
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      const q = {
        x: want.x + ring * step * Math.cos(a),
        y: want.y + ring * step * Math.sin(a),
      };
      if (clear(q)) return roundPoint(q);
    }
  }
  return want;
}

function newLayout(
  id: string,
  kind: 'paintball-field' | 'house',
  elements: readonly CourseElement[],
  palms: readonly Palm[],
  template: FieldTemplateId | HouseTemplateId,
  at: PlanPoint | null,
): CourseElement {
  const field = layoutFromTemplate(template);
  // What is on the site, as discs: a point for most things, a field's or
  // a house's whole outline for those, so a new one lands clear of them.
  const taken: { p: PlanPoint; r: number }[] = [
    ...palms.map((p) => ({ p: p.at, r: 0 })),
    ...elements.map((e) => ({
      p: e.at,
      r: LAYOUT_KINDS.has(e.kind) ? reach(layoutOf(e)) : 0,
    })),
  ].filter((t): t is { p: PlanPoint; r: number } => !!t.p);
  const own = reach(field);
  const centre =
    at ??
    (taken.length
      ? {
          x: Math.max(...taken.map((t) => t.p.x + t.r)) + own + 5,
          y: taken.reduce((a, t) => a + t.p.y, 0) / taken.length,
        }
      : { x: 0, y: 0 });
  return {
    id,
    code: nextCode(kind, elements),
    name: '',
    kind,
    stage: 'planned',
    palmIds: [],
    at: at ? roundPoint(at) : clearSpot(roundPoint(centre), taken, own),
    fromId: null,
    toId: null,
    plan: [],
    note: '',
    photoIds: [],
    field,
  };
}
