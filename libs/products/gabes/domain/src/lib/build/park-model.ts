/**
 * The park in three dimensions (ADR-0037, 3D addendum): what the 3D view
 * draws, worked out from the build log's state, with no WebGL in sight so
 * it can be tested. Places are the site plan's (x east, y north, metres);
 * `z` is the height above the ground.
 *
 * Heights and sizes come from what was recorded (a palm's height, girth,
 * lean and crown, where a line is fixed on it, a tower's or a building's
 * size and turn, each element's stage) and otherwise from plain defaults,
 * so a sketch looks like a park long before every height is measured. It
 * is a picture to plan with, not a survey.
 */

import {
  type ClimbWall,
  LOOSE_HOLD_COLOUR,
  ROUTE_COLOURS,
  type WallFace,
  WALL_MOUNT_KINDS,
} from './climb-wall';
import { fenceCorners } from './fence';
import { type CinemaSeating, seatingOf } from './cinema-element';
import { canTurn, sizeOf, turnOf } from './element-shape';
import {
  type CourseElement,
  type CrownState,
  type ElementKind,
  type ElementSize,
  type Palm,
  type PlanPoint,
  SITE_KINDS,
} from './models';
import { layoutOf, type PaintballField } from './paintball';
import {
  distanceBetween,
  elementPath,
  freeSpot,
  LINE_KINDS,
  nearest,
  nextCode,
  roundPoint,
  spotPlaces,
} from './site-plan';

export interface Point3 {
  readonly x: number;
  readonly y: number;
  /** Above the ground, m. */
  readonly z: number;
}

/** A palm's trunk and crown. */
export interface PalmItem {
  readonly type: 'palm';
  readonly id: string;
  readonly code: string;
  readonly at: PlanPoint;
  readonly heightM: number;
  /** Trunk diameter at its foot, m. */
  readonly trunkM: number;
  /** The trunk's diameter where it was measured at the fixing, when it was. */
  readonly girthAt: { readonly zM: number; readonly trunkM: number } | null;
  /** How far it leans from upright, degrees (0: upright or not measured). */
  readonly leanDeg: number;
  /** The compass direction it leans towards, degrees (0 north, 90 east). */
  readonly leanTowardDeg: number;
  readonly crown: CrownState;
  readonly signed: boolean;
}

/** Something standing in one place: a tower, a building, a gate… */
export interface SpotItem {
  readonly type: 'spot';
  readonly id: string;
  readonly code: string;
  readonly kind: ElementKind;
  readonly at: PlanPoint;
  /** A tower's or platform's deck height, m. */
  readonly deckM: number | null;
  /** Built round a palm (a platform, a trunk guard): drawn round it. */
  readonly roundPalm: boolean;
  /** Can be moved by dragging (it stands on its own). */
  readonly movable: boolean;
  /** Which way it faces, degrees counter-clockwise (0: front to the south). */
  readonly turnDeg: number;
  /** Its size, when its kind has one (`element-shape.ts`). */
  readonly size: ElementSize | null;
  /** The cinema's chairs (`cinema-element.ts`); null for anything else. */
  readonly seating: CinemaSeating | null;
  /** The foot of the palm it is built round, m across; null on its own. */
  readonly palmTrunkM: number | null;
  /** Still only planned: drawn see-through. */
  readonly planned: boolean;
}

/** A game from one end to another: a zip line, a bridge… */
export interface LineItem {
  readonly type: 'line';
  readonly id: string;
  readonly code: string;
  readonly kind: ElementKind;
  readonly points: readonly Point3[];
  readonly complete: boolean;
  readonly planned: boolean;
}

export interface FenceItem {
  readonly type: 'fence';
  readonly id: string;
  readonly code: string;
  readonly points: readonly PlanPoint[];
  readonly heightM: number;
  readonly planned: boolean;
}

/** A climbing wall, its holds in their colours. */
export interface WallItem {
  readonly type: 'wall';
  readonly id: string;
  readonly code: string;
  /** The middle of its foot. */
  readonly at: PlanPoint;
  /** Where the climbing face looks, degrees counter-clockwise from east. */
  readonly faceDeg: number;
  readonly widthM: number;
  readonly heightM: number;
  readonly angleDeg: number;
  /** On the face: u across from the left seen from the front, v up; m. */
  readonly holds: readonly {
    u: number;
    v: number;
    r: number;
    colour: string;
  }[];
  readonly onTower: boolean;
  readonly planned: boolean;
}

export interface FieldItem {
  readonly type: 'field';
  /** A paintball field, or a house: the same layout of walls. */
  readonly kind: 'paintball-field' | 'house';
  readonly id: string;
  readonly code: string;
  readonly at: PlanPoint;
  readonly field: PaintballField;
  readonly planned: boolean;
}

export type ParkItem =
  PalmItem | SpotItem | LineItem | FenceItem | WallItem | FieldItem;

export interface ParkModel {
  readonly items: readonly ParkItem[];
  /** The ground to draw: everything, with a margin. */
  readonly bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

/** A tower's deck, when nothing says otherwise, m. */
export const TOWER_DECK_M = 4;
/** A platform's deck round a palm, when nothing says otherwise, m. */
export const PLATFORM_DECK_M = 4;
/** A palm's height, when it isn't measured, m. */
export const PALM_HEIGHT_M = 9;
/** A palm's trunk, when it isn't measured, m across. */
export const PALM_TRUNK_M = 0.4;
/** A zip line's cable over the deck it leaves from, m. */
export const ZIP_OVER_DECK_M = 2.2;
/** A zip line drops about this much per metre, when nothing says. */
export const ZIP_SLOPE = 0.06;
/** A zip line's cable at its foot, at least, m. */
export const ZIP_END_M = 2.5;
/** A fence's height, m. */
export const FENCE_M = 1.2;
/** How far out from a tower's middle a wall on its side stands, m. */
export const TOWER_HALF_M = 1.3;
/** A lean beyond this is a typing slip, not a palm, degrees. */
export const MAX_LEAN_DEG = 30;

const FACE_DEG: Readonly<Record<WallFace, number>> = {
  e: 0,
  n: 90,
  w: 180,
  s: 270,
};

/** A step towards a face, m. */
function towards(face: WallFace, m: number): PlanPoint {
  const a = (FACE_DEG[face] * Math.PI) / 180;
  return { x: Math.cos(a) * m, y: Math.sin(a) * m };
}

function attachHeight(e: CourseElement, palmId: string): number | null {
  const a = e.attachments?.find((x) => x.palmId === palmId && x.heightM);
  return a?.heightM ?? null;
}

const positive = (v: number | null | undefined): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

/** How much a palm leans, degrees, kept to what a palm can do. */
export function leanOf(p: Pick<Palm, 'leanDeg'>): number {
  const d = positive(p.leanDeg);
  return d === null ? 0 : Math.min(MAX_LEAN_DEG, d);
}

/**
 * Where a palm's trunk is at a height, on the plan: a leaning trunk is
 * off its foot by the height times the lean's tangent, towards where it
 * leans (compass degrees: 0 north, +y; 90 east, +x).
 */
export function trunkAt(
  p: Pick<Palm, 'leanDeg' | 'leanTowardDeg'> & { at: PlanPoint },
  zM: number,
): PlanPoint {
  const lean = leanOf(p);
  if (lean === 0 || zM <= 0) return p.at;
  const off = zM * Math.tan((lean * Math.PI) / 180);
  const t = ((p.leanTowardDeg ?? 0) * Math.PI) / 180;
  return {
    x: Math.round((p.at.x + off * Math.sin(t)) * 100) / 100,
    y: Math.round((p.at.y + off * Math.cos(t)) * 100) / 100,
  };
}

/** A palm's trunk diameter from a circumference, m; null if not measured. */
function diameterOf(cm: number | null | undefined): number | null {
  const c = positive(cm);
  return c !== null && c > 10 ? c / 100 / Math.PI : null;
}

/** Where an element is fixed on a palm: what was recorded, else the palm's. */
function fixHeight(e: CourseElement, palm: Palm | undefined): number | null {
  if (!palm) return null;
  return attachHeight(e, palm.id) ?? positive(palm.attachHeightM);
}

/**
 * Everything on the plan, ready to draw in 3D. Elements and palms not on
 * the plan yet are left out; a line with an end not placed yet is drawn to
 * the ends it has.
 */
export function parkModel(
  palms: readonly Palm[],
  elements: readonly CourseElement[],
  signed: ReadonlySet<string> = new Set(),
): ParkModel {
  const items: ParkItem[] = [];
  const palmMap = new Map(palms.map((p) => [p.id, p]));
  const byId = new Map(elements.map((e) => [e.id, e]));
  const spots = spotPlaces(elements, palmMap);
  const deckOf = (id: string): number | null => {
    const e = byId.get(id);
    if (!e) return null;
    if (e.kind === 'tower') return sizeOf(e)?.heightM ?? TOWER_DECK_M;
    if (e.kind === 'platform') {
      const palm = e.palmIds[0];
      return (palm ? fixHeight(e, palmMap.get(palm)) : null) ?? PLATFORM_DECK_M;
    }
    return 0;
  };

  for (const p of palms) {
    if (!p.at) continue;
    const heightM = p.heightM && p.heightM > 1 ? p.heightM : PALM_HEIGHT_M;
    const fixAt = positive(p.attachHeightM);
    const fixTrunk = diameterOf(p.circumferenceAttachCm);
    items.push({
      type: 'palm',
      id: p.id,
      code: p.code,
      at: p.at,
      heightM,
      trunkM: diameterOf(p.circumferenceBaseCm) ?? PALM_TRUNK_M,
      girthAt:
        fixAt !== null && fixTrunk !== null && fixAt < heightM
          ? { zM: fixAt, trunkM: fixTrunk }
          : null,
      leanDeg: leanOf(p),
      leanTowardDeg: p.leanTowardDeg ?? 0,
      crown: p.crown ?? 'unknown',
      signed: signed.has(p.id),
    });
  }

  for (const e of elements) {
    if (e.kind === 'fence') {
      const points = elementPath(e, palmMap, spots).points;
      if (points.length > 1) {
        items.push({
          type: 'fence',
          id: e.id,
          code: e.code,
          points,
          heightM: FENCE_M,
          planned: e.stage === 'planned',
        });
      }
      continue;
    }
    if (e.kind === 'paintball-field' || e.kind === 'house') {
      if (!e.at) continue;
      items.push({
        type: 'field',
        kind: e.kind,
        id: e.id,
        code: e.code,
        at: e.at,
        field: layoutOf(e),
        planned: e.stage === 'planned',
      });
      continue;
    }
    if (e.kind === 'climbing-wall') {
      const w = wallItem(e, byId, spots);
      if (w) items.push(w);
      continue;
    }
    if (LINE_KINDS.has(e.kind)) {
      const path = elementPath(e, palmMap, spots);
      if (path.points.length === 0) continue;
      items.push({
        type: 'line',
        id: e.id,
        code: e.code,
        kind: e.kind,
        points: lineHeights(e, path.points, deckOf, (id) => palmMap.get(id)),
        complete: path.complete && path.points.length > 1,
        planned: e.stage === 'planned',
      });
      continue;
    }
    const palmId = e.palmIds[0];
    const palm = palmId ? palmMap.get(palmId) : undefined;
    const roundPalm = !e.at && !!palm?.at;
    const deckM =
      e.kind === 'tower' || e.kind === 'platform' ? deckOf(e.id) : null;
    // Round a leaning palm, a platform sits where the trunk is at its deck.
    const at =
      e.at ??
      (palm?.at
        ? trunkAt(
            { ...palm, at: palm.at },
            e.kind === 'platform' ? (deckM ?? 0) : 0,
          )
        : null);
    if (!at) continue;
    items.push({
      type: 'spot',
      id: e.id,
      code: e.code,
      kind: e.kind,
      at,
      deckM,
      roundPalm,
      movable: !!e.at,
      turnDeg: canTurn({ kind: e.kind, at: e.at }) ? turnOf(e) : 0,
      size: sizeOf(e),
      seating: seatingOf(e),
      palmTrunkM: roundPalm
        ? (diameterOf(palm?.circumferenceBaseCm) ?? PALM_TRUNK_M)
        : null,
      planned: e.stage === 'planned',
    });
  }
  return { items, bounds: boundsOf(items) };
}

/**
 * Each point of a line, with its height: where it is fixed on each palm
 * (the element's fixing, else the palm's measured fixing height), on a
 * leaning palm where the trunk is at that height.
 */
export function lineHeights(
  e: CourseElement,
  points: readonly PlanPoint[],
  deckOf: (id: string) => number | null,
  palmOf: (id: string) => Palm | undefined = () => undefined,
): Point3[] {
  const zip = e.kind === 'zipline';
  const ids: (string | null)[] = [];
  if (e.fromId || e.at) ids.push(e.fromId ? `e:${e.fromId}` : null);
  for (const id of e.palmIds) ids.push(`p:${id}`);
  if (e.toId) ids.push(`e:${e.toId}`);
  const heights: (number | null)[] = points.map((_, i) => {
    const ref = ids[i];
    if (!ref) return null;
    const [kind, id] = [ref.slice(0, 1), ref.slice(2)];
    if (kind === 'p') return attachHeight(e, id) ?? fixHeight(e, palmOf(id));
    const deck = deckOf(id);
    if (deck === null) return null;
    return zip && i === 0 ? deck + ZIP_OVER_DECK_M : deck + (zip ? 1.5 : 0);
  });
  const out: Point3[] = [];
  let travelled = 0;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) travelled += distanceBetween(points[i - 1], points[i]);
    let z = heights[i];
    if (z === null) {
      if (i === 0) z = zip ? TOWER_DECK_M + ZIP_OVER_DECK_M : PLATFORM_DECK_M;
      else if (zip) {
        const start = out[0].z;
        z = Math.max(ZIP_END_M, start - travelled * ZIP_SLOPE);
      } else z = out[i - 1].z;
    }
    const ref = ids[i];
    const palm = ref?.startsWith('p:') ? palmOf(ref.slice(2)) : undefined;
    const p = palm?.at ? trunkAt({ ...palm, at: palm.at }, z) : points[i];
    out.push({ x: p.x, y: p.y, z: Math.round(z * 100) / 100 });
  }
  return out;
}

function wallItem(
  e: CourseElement,
  byId: ReadonlyMap<string, CourseElement>,
  spots: ReadonlyMap<string, PlanPoint>,
): WallItem | null {
  const wall: ClimbWall | undefined = e.wall;
  const face = wall?.face ?? 's';
  const tower = e.fromId ? byId.get(e.fromId) : undefined;
  const onTower = !e.at && !!tower && WALL_MOUNT_KINDS.has(tower.kind);
  const base = onTower ? spots.get(tower.id) : e.at;
  if (!base) return null;
  // On the side of a tower of the size it was given.
  const ts = tower ? sizeOf(tower) : null;
  const half = ts ? Math.max(ts.widthM, ts.depthM) / 2 + 0.1 : TOWER_HALF_M;
  const o = onTower ? towards(face, half) : { x: 0, y: 0 };
  const colours = new Map(
    (wall?.routes ?? []).map((r) => [r.id, ROUTE_COLOURS[r.colour]]),
  );
  const widthM = wall?.widthM ?? 2.4;
  return {
    type: 'wall',
    id: e.id,
    code: e.code,
    at: { x: base.x + o.x, y: base.y + o.y },
    faceDeg: FACE_DEG[face],
    widthM,
    heightM: wall?.heightM ?? 3,
    angleDeg: wall?.angleDeg ?? 0,
    holds: (wall?.holds ?? []).map((h) => ({
      u: h.x,
      v: h.y,
      r: SIZE_R[h.size] ?? 0.07,
      colour: (h.routeId && colours.get(h.routeId)) || LOOSE_HOLD_COLOUR,
    })),
    onTower,
    planned: e.stage === 'planned',
  };
}

const SIZE_R: Readonly<Record<string, number>> = {
  xs: 0.03,
  s: 0.05,
  m: 0.075,
  l: 0.12,
  xl: 0.2,
};

function boundsOf(items: readonly ParkItem[]): ParkModel['bounds'] {
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (p: PlanPoint, r = 0) => {
    xs.push(p.x - r, p.x + r);
    ys.push(p.y - r, p.y + r);
  };
  for (const it of items) {
    switch (it.type) {
      case 'palm':
      case 'spot':
      case 'wall':
        add(it.at, 3);
        break;
      case 'line':
        it.points.forEach((p) => add(p, 2));
        break;
      case 'fence':
        it.points.forEach((p) => add(p, 1));
        break;
      case 'field': {
        const r =
          Math.hypot(it.field.widthM, it.field.lengthM) / 2 + it.field.bufferM;
        add(it.at, r);
        break;
      }
    }
  }
  if (xs.length === 0) return { minX: -20, minY: -20, maxX: 20, maxY: 20 };
  const pad = 10;
  return {
    minX: Math.min(...xs) - pad,
    minY: Math.min(...ys) - pad,
    maxX: Math.max(...xs) + pad,
    maxY: Math.max(...ys) + pad,
  };
}

// ------------------------------------------------- adding from 3D --

/** What can be dropped into the 3D park. */
export type ParkDrop =
  | { readonly type: 'kind'; readonly kind: ElementKind }
  | { readonly type: 'new-palm' };

/** How near a palm or tower a drop must land to go on it, m. */
export const DROP_SNAP_M = 2.5;

/**
 * The element a drop in the 3D park makes, as the site plan makes it: a
 * line or platform dropped by a palm starts there, a line by a tower
 * starts at the tower, a climbing wall by a tower goes on its side; the
 * rest stand on their own, clear of what is already there.
 */
export function elementForDrop(
  id: string,
  kind: ElementKind,
  want: PlanPoint,
  palms: readonly Palm[],
  elements: readonly CourseElement[],
  extra: Partial<CourseElement> = {},
): CourseElement {
  const at = roundPoint(want);
  const site = SITE_KINDS.has(kind);
  const placed = palms.filter((p): p is Palm & { at: PlanPoint } => !!p.at);
  const palmMap = new Map(palms.map((p) => [p.id, p]));
  const spots = spotPlaces(elements, palmMap);
  const palm = site ? null : nearest(at, placed, DROP_SNAP_M);
  const tower = site
    ? null
    : nearest(
        at,
        [...spots].map(([sid, p]) => ({ id: sid, at: p })),
        DROP_SNAP_M,
      );
  const line = LINE_KINDS.has(kind);
  const wall = kind === 'climbing-wall';
  const mount =
    wall && tower ? elements.find((e) => e.id === tower.id) : undefined;
  const onTower = !!mount && WALL_MOUNT_KINDS.has(mount.kind);
  const onPalm =
    !!palm && (line || kind === 'platform' || kind === 'trunk-guard');
  const free = !onPalm && !(line && tower) && !onTower;
  const taken = [...placed.map((p) => p.at), ...[...spots.values()]];
  const gap = kind === 'paintball-field' ? 12 : kind === 'house' ? 6 : 2.5;
  const spot = free ? freeSpot(at, taken, gap) : at;
  return {
    id,
    code: nextCode(kind, elements),
    name: '',
    kind,
    stage: 'planned',
    palmIds: onPalm && palm ? [palm.id] : [],
    at: free ? roundPoint(spot) : null,
    fromId: !onPalm && (line || onTower) && tower ? tower.id : null,
    toId: null,
    ...(kind === 'fence' ? { corners: [] } : {}),
    plan: [],
    note: '',
    photoIds: [],
    ...extra,
  };
}

/** Moves something that stands on its own; a fence moves with its corners. */
export function moveElementTo(e: CourseElement, to: PlanPoint): CourseElement {
  const at = roundPoint(to);
  if (e.kind === 'fence' && e.at) {
    const dx = at.x - e.at.x;
    const dy = at.y - e.at.y;
    return {
      ...e,
      at,
      corners: fenceCorners(e)
        .slice(1)
        .map((c) => roundPoint({ x: c.x + dx, y: c.y + dy })),
    };
  }
  return { ...e, at };
}
