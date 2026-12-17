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
 */

import type { CourseElement, Palm, PlanPoint } from './models';
import { freeSpot, nextCode, roundPoint } from './site-plan';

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
export interface Opening {
  readonly widthM: number;
  readonly heightM: number;
  /** From the ground to its foot; 0 for a door. */
  readonly sillM: number;
  /** Its centre's distance from the wall's centre, along the wall. */
  readonly offsetM: number;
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

export interface PaintballField {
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
}

// ------------------------------------------------------------- limits --

export const FIELD_LIMITS = {
  sizeM: { min: 10, max: 200 },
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

function wallDefaults(
  lengthM: number,
  openings: readonly Opening[],
): PieceDefaults {
  return {
    lengthM,
    depthM: WALL_D,
    heightM: WALL_H,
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

/** A piece of `kind` at a place, ready-made. */
export function newPiece(
  id: string,
  kind: PieceKind,
  at: PlanPoint,
  turnDeg = 0,
  team: Team | null = null,
): FieldPiece {
  const d = PIECE_DEFAULTS[kind];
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
  return { widthM, heightM, sillM, offsetM };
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
  const base = defaultField(f?.style);
  const lim = FIELD_LIMITS;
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
    style: FIELD_STYLES.includes(f?.style as FieldStyle)
      ? (f?.style as FieldStyle)
      : base.style,
    widthM: round2(
      clamp(finite(f?.widthM, base.widthM), lim.sizeM.min, lim.sizeM.max),
    ),
    lengthM: round2(
      clamp(finite(f?.lengthM, base.lengthM), lim.sizeM.min, lim.sizeM.max),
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

export interface MoveResult {
  readonly field: PaintballField;
  /** The join made on the way, if the move ended at another wall's end. */
  readonly joined: WallLink | null;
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
  if (!s) return { field: next, joined: null };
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
  return { field: r.field, snapped: !!r.joined };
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
): { field: PaintballField; piece: FieldPiece } | null {
  const wall = field.pieces.find((p) => p.id === from.pieceId);
  if (!wall || !isWall(wall.kind) || isLinked(field, from)) return null;
  const at = wallEnd(wall, from.end);
  // Leaving the end, outwards: along the wall from its end, backwards from
  // its start.
  const out = from.end === 'end' ? wall.turnDeg : wall.turnDeg + 180;
  const dir = out + (turn === 'left' ? 90 : turn === 'right' ? -90 : 0);
  const base = newPiece(id, kind, at, dir);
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
  'room' | 'corner' | 'corridor' | 'bunker-line' | 'fort';

export const STRUCTURE_TEMPLATES: readonly StructureTemplateId[] = [
  'room',
  'corner',
  'corridor',
  'bunker-line',
  'fort',
];

/** One wall of a template: what it is, and how it turns from the last. */
interface Run {
  readonly kind: WallKind;
  readonly turn: ExtendTurn;
}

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
  const runs = RUNS[template];
  const first = newPiece(pieceId(field), runs[0].kind, at, turnDeg);
  let next: PaintballField = { ...field, pieces: [...field.pieces, first] };
  const ids = [first.id];
  let last = first;
  for (const run of runs.slice(1)) {
    const r = extendWall(
      next,
      { pieceId: last.id, end: 'end' },
      run.kind,
      run.turn,
    );
    if (!r) break;
    next = r.field;
    last = r.piece;
    ids.push(last.id);
  }
  const closed = template === 'room' || template === 'fort';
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
  const low = doorOpenings.filter((d) => d.o.heightM < DOOR_MIN_HEIGHT_M);
  if (low.length) {
    out.push({
      id: 'door-low',
      level: 'info',
      pieceIds: low.map((d) => d.p.id),
      value: DOOR_MIN_HEIGHT_M,
    });
  }
  const alone = field.pieces.filter(
    (p) =>
      isWall(p.kind) &&
      p.heightM > FREESTANDING_MAX_M &&
      structureOf(field, p.id).size === 1,
  );
  if (alone.length) {
    out.push({
      id: 'freestanding',
      level: 'warn',
      pieceIds: alone.map((p) => p.id),
      value: FREESTANDING_MAX_M,
    });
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
  const props: Partial<Record<PropKind, number>> = {};
  for (const p of field.pieces) {
    if (isWall(p.kind)) {
      wallM += p.lengthM;
      const holes = p.openings.reduce((a, o) => a + o.widthM * o.heightM, 0);
      const face = Math.max(0, p.lengthM * p.heightM - holes);
      openings += p.openings.length;
      if (p.material === 'pallet') {
        pallets +=
          Math.ceil(p.lengthM / PALLET_W_M) * Math.ceil(p.heightM / PALLET_H_M);
      } else if (p.material === 'mesh') {
        meshM2 += face;
      } else {
        boardArea += face;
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
  const perimeter = 2 * (field.widthM + field.lengthM + 4 * field.bufferM);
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
  const field = fieldFromTemplate(template);
  const taken = [
    ...palms.map((p) => p.at),
    ...elements.map((e) => e.at),
  ].filter((p): p is PlanPoint => !!p);
  const centre =
    at ??
    (taken.length
      ? {
          x:
            Math.max(...taken.map((p) => p.x)) +
            field.widthM / 2 +
            field.bufferM +
            5,
          y: taken.reduce((a, p) => a + p.y, 0) / taken.length,
        }
      : { x: 0, y: 0 });
  const gap = Math.max(field.widthM, field.lengthM) / 2 + field.bufferM;
  return {
    id,
    code: nextCode('paintball-field', elements),
    name: '',
    kind: 'paintball-field',
    stage: 'planned',
    palmIds: [],
    at: at ? roundPoint(at) : freeSpot(roundPoint(centre), taken, gap),
    fromId: null,
    toId: null,
    plan: [],
    note: '',
    photoIds: [],
    field,
  };
}
