/**
 * The park in three dimensions (ADR-0037, 3D addendum): what the 3D view
 * draws, worked out from the build log's state, with no WebGL in sight so
 * it can be tested. Places are the site plan's (x east, y north, metres);
 * `z` is the height above the ground.
 *
 * Heights come from what was recorded (a palm's height, where a line is
 * fixed on it) and otherwise from plain defaults, so a sketch looks like a
 * park long before every height is measured. It is a picture to plan
 * with, not a survey.
 */

import {
  type ClimbWall,
  LOOSE_HOLD_COLOUR,
  ROUTE_COLOURS,
  type WallFace,
  WALL_MOUNT_KINDS,
} from './climb-wall';
import { fenceCorners } from './fence';
import { canTurn, sizeOf, turnOf } from './element-shape';
import {
  type CourseElement,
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
  /** Trunk diameter, m. */
  readonly trunkM: number;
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
  /** A building's or gate's size, when its kind has one. */
  readonly size: ElementSize | null;
}

/** A game from one end to another: a zip line, a bridge… */
export interface LineItem {
  readonly type: 'line';
  readonly id: string;
  readonly code: string;
  readonly kind: ElementKind;
  readonly points: readonly Point3[];
  readonly complete: boolean;
}

export interface FenceItem {
  readonly type: 'fence';
  readonly id: string;
  readonly code: string;
  readonly points: readonly PlanPoint[];
  readonly heightM: number;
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
}

export interface FieldItem {
  readonly type: 'field';
  /** A paintball field, or a house: the same layout of walls. */
  readonly kind: 'paintball-field' | 'house';
  readonly id: string;
  readonly code: string;
  readonly at: PlanPoint;
  readonly field: PaintballField;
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
    if (e.kind === 'tower') return TOWER_DECK_M;
    if (e.kind === 'platform') {
      const palm = e.palmIds[0];
      return (palm ? attachHeight(e, palm) : null) ?? PLATFORM_DECK_M;
    }
    return 0;
  };

  for (const p of palms) {
    if (!p.at) continue;
    items.push({
      type: 'palm',
      id: p.id,
      code: p.code,
      at: p.at,
      heightM: p.heightM && p.heightM > 1 ? p.heightM : PALM_HEIGHT_M,
      trunkM:
        p.circumferenceBaseCm && p.circumferenceBaseCm > 10
          ? p.circumferenceBaseCm / 100 / Math.PI
          : PALM_TRUNK_M,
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
        points: lineHeights(e, path.points, deckOf),
        complete: path.complete && path.points.length > 1,
      });
      continue;
    }
    const palmId = e.palmIds[0];
    const at = e.at ?? (palmId ? palmMap.get(palmId)?.at : null);
    if (!at) continue;
    const roundPalm = !e.at && !!palmId;
    items.push({
      type: 'spot',
      id: e.id,
      code: e.code,
      kind: e.kind,
      at,
      deckM: e.kind === 'tower' || e.kind === 'platform' ? deckOf(e.id) : null,
      roundPalm,
      movable: !!e.at,
      turnDeg: canTurn({ kind: e.kind, at: e.at }) ? turnOf(e) : 0,
      size: sizeOf(e),
    });
  }
  return { items, bounds: boundsOf(items) };
}

/** Each point of a line, with its height. */
export function lineHeights(
  e: CourseElement,
  points: readonly PlanPoint[],
  deckOf: (id: string) => number | null,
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
    if (kind === 'p') return attachHeight(e, id);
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
    out.push({ x: points[i].x, y: points[i].y, z: Math.round(z * 100) / 100 });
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
  const o = onTower ? towards(face, TOWER_HALF_M) : { x: 0, y: 0 };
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
