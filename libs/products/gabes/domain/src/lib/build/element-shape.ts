/**
 * How big a building, a gate or a game's structure is, and which way it
 * faces (ADR-0037, sizes and turns addendum, and the 3D data addendum). A
 * toilet block, a kitchen, a gate or a tower is not one size: the owner
 * sets its width, depth and height (only the ones its kind has), and
 * turns it so its door or its ladder faces the path. Anything standing on
 * its own can be turned. The 3D park and the plan draw it at that size.
 *
 * Plan axes: x east, y north, metres; a turn is degrees counter-clockwise
 * seen from above, 0 with its front (its door) facing south, towards the
 * bottom of the plan.
 */

import type {
  CourseElement,
  ElementKind,
  ElementSize,
  PlanPoint,
} from './models';

/** The kinds whose size the owner sets. */
export type SizedKind =
  | 'toilet'
  | 'kitchen'
  | 'meeting-room'
  | 'cinema'
  | 'main-gate'
  | 'side-gate'
  | 'tower'
  | 'platform'
  | 'stairs'
  | 'ladder'
  | 'pole';

export const SIZED_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'toilet',
  'kitchen',
  'meeting-room',
  'cinema',
  'main-gate',
  'side-gate',
  'tower',
  'platform',
  'stairs',
  'ladder',
  'pole',
]);

/** One side of a size. */
export type SizeDim = 'widthM' | 'depthM' | 'heightM';

/**
 * Which sides of each kind the owner sets; the others keep their default.
 * A tower's height is its deck's; a platform's deck height comes from its
 * fixing on the palm, so only its deck is sized; stairs' depth is how far
 * they run along the ground, their height how high they climb.
 */
export const SIZE_DIMS: Readonly<Record<SizedKind, readonly SizeDim[]>> = {
  toilet: ['widthM', 'depthM', 'heightM'],
  kitchen: ['widthM', 'depthM', 'heightM'],
  'meeting-room': ['widthM', 'depthM', 'heightM'],
  // Its height is the screen's top.
  cinema: ['widthM', 'depthM', 'heightM'],
  'main-gate': ['widthM', 'heightM'],
  'side-gate': ['widthM', 'heightM'],
  tower: ['widthM', 'depthM', 'heightM'],
  platform: ['widthM', 'depthM'],
  stairs: ['widthM', 'depthM', 'heightM'],
  ladder: ['widthM', 'heightM'],
  pole: ['heightM'],
};

/** What each sized kind is until the owner says otherwise, m. */
export const SIZE_DEFAULTS: Readonly<Record<SizedKind, ElementSize>> = {
  toilet: { widthM: 2.6, depthM: 1.8, heightM: 2.4 },
  kitchen: { widthM: 4, depthM: 3, heightM: 2.8 },
  'meeting-room': { widthM: 6, depthM: 4.5, heightM: 3 },
  cinema: { widthM: 10, depthM: 12, heightM: 4.5 },
  'main-gate': { widthM: 5, depthM: 0.5, heightM: 3.2 },
  'side-gate': { widthM: 1.2, depthM: 0.2, heightM: 1.6 },
  tower: { widthM: 2.4, depthM: 2.4, heightM: 4 },
  platform: { widthM: 3, depthM: 3, heightM: 4 },
  stairs: { widthM: 1, depthM: 3.6, heightM: 3.4 },
  ladder: { widthM: 0.5, depthM: 0.2, heightM: 3.5 },
  pole: { widthM: 0.35, depthM: 0.35, heightM: 8 },
};

/** The bounds of each size, m (only the sides a kind has can be set). */
export const SIZE_LIMITS = {
  widthM: { min: 0.3, max: 30 },
  depthM: { min: 0.2, max: 30 },
  heightM: { min: 1.5, max: 15 },
} as const;

/** Kinds with a front: a door, a gate's leaves, a ladder or the stairs' foot. */
const FRONT_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'cinema',
  'toilet',
  'kitchen',
  'meeting-room',
  'main-gate',
  'side-gate',
  'tower',
  'stairs',
  'ladder',
]);

/** Gates: width and height only. */
export const GATE_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'main-gate',
  'side-gate',
]);

/** Lines and fences run from point to point: they have no turn of their own. */
const UNTURNED: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'fence',
  'zipline',
  'cable-span',
  'bridge',
  'net',
  'plank-steps',
  'hanging-beams',
  'hanging-logs',
  'barrel',
  'trunk-guard',
]);

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const round2 = (v: number) => Math.round(v * 100) / 100 + 0;
const finite = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** A turn in degrees, from 0 to under 360, to a tenth. */
export function facingDeg(deg: unknown): number {
  const d = ((finite(deg, 0) % 360) + 360) % 360;
  const r = Math.round(d * 10) / 10;
  return r === 360 ? 0 : r;
}

/**
 * A size in its bounds, from what was saved or the kind's default; a side
 * its kind doesn't set keeps the default.
 */
export function normalizeSize(
  kind: SizedKind,
  s: Partial<ElementSize> | null | undefined,
): ElementSize {
  const d = SIZE_DEFAULTS[kind];
  const dims = SIZE_DIMS[kind];
  const side = (k: SizeDim): number =>
    dims.includes(k)
      ? round2(
          clamp(finite(s?.[k], d[k]), SIZE_LIMITS[k].min, SIZE_LIMITS[k].max),
        )
      : d[k];
  return {
    widthM: side('widthM'),
    depthM: side('depthM'),
    heightM: side('heightM'),
  };
}

/** The sides of an element's size the owner sets (none for most kinds). */
export function sizeDims(kind: ElementKind): readonly SizeDim[] {
  return SIZED_KINDS.has(kind) ? SIZE_DIMS[kind as SizedKind] : [];
}

/** An element's size, if its kind has one. */
export function sizeOf(
  e: Pick<CourseElement, 'kind' | 'size'>,
): ElementSize | null {
  return SIZED_KINDS.has(e.kind)
    ? normalizeSize(e.kind as SizedKind, e.size)
    : null;
}

/** Whether an element can be turned: it stands on its own, not a line. */
export function canTurn(e: Pick<CourseElement, 'kind' | 'at'>): boolean {
  return !!e.at && !UNTURNED.has(e.kind);
}

/** Which way it faces, degrees. */
export function turnOf(e: Pick<CourseElement, 'turnDeg'>): number {
  return facingDeg(e.turnDeg ?? 0);
}

/** The element turned by `byDeg` (counter-clockwise). */
export function turnElement(e: CourseElement, byDeg: number): CourseElement {
  return { ...e, turnDeg: facingDeg(turnOf(e) + byDeg) };
}

/** The element with a new size, kept in bounds. */
export function resizeElement(
  e: CourseElement,
  size: Partial<ElementSize>,
): CourseElement {
  if (!SIZED_KINDS.has(e.kind)) return e;
  const now = normalizeSize(e.kind as SizedKind, e.size);
  return {
    ...e,
    size: normalizeSize(e.kind as SizedKind, { ...now, ...size }),
  };
}

/**
 * A sized element's outline on the plan, counter-clockwise, turned about
 * its centre `at`. Null for a kind with no size.
 */
export function shapeOutline(
  e: Pick<CourseElement, 'kind' | 'size' | 'turnDeg'>,
  at: PlanPoint,
): PlanPoint[] | null {
  const s = sizeOf(e);
  if (!s) return null;
  const a = (turnOf(e) * Math.PI) / 180;
  const c = Math.cos(a);
  const n = Math.sin(a);
  const hw = s.widthM / 2;
  const hd = s.depthM / 2;
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([x, y]) => ({
    x: round2(at.x + x * c - y * n),
    y: round2(at.y + x * n + y * c),
  }));
}

/** Where its front (its door) is, on the plan: the middle of that side. */
export function frontOf(
  e: Pick<CourseElement, 'kind' | 'size' | 'turnDeg'>,
  at: PlanPoint,
): PlanPoint | null {
  const s = sizeOf(e);
  if (!s || !FRONT_KINDS.has(e.kind)) return null;
  const a = (turnOf(e) * Math.PI) / 180;
  const hd = s.depthM / 2;
  return {
    x: round2(at.x + hd * Math.sin(a)),
    y: round2(at.y - hd * Math.cos(a)),
  };
}
