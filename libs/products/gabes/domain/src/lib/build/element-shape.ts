/**
 * How big a building or a gate is, and which way it faces (ADR-0037,
 * sizes and turns addendum). A toilet block, a kitchen or a gate is not
 * one size: the owner sets its width, depth and height, and turns it so
 * its door faces the path. Anything standing on its own can be turned.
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
  'toilet' | 'kitchen' | 'meeting-room' | 'main-gate' | 'side-gate';

export const SIZED_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'toilet',
  'kitchen',
  'meeting-room',
  'main-gate',
  'side-gate',
]);

/** What each sized kind is until the owner says otherwise, m. */
export const SIZE_DEFAULTS: Readonly<Record<SizedKind, ElementSize>> = {
  toilet: { widthM: 2.6, depthM: 1.8, heightM: 2.4 },
  kitchen: { widthM: 4, depthM: 3, heightM: 2.8 },
  'meeting-room': { widthM: 6, depthM: 4.5, heightM: 3 },
  'main-gate': { widthM: 5, depthM: 0.5, heightM: 3.2 },
  'side-gate': { widthM: 1.2, depthM: 0.2, heightM: 1.6 },
};

/** The bounds of each size, m: a gate has no depth to set. */
export const SIZE_LIMITS = {
  widthM: { min: 0.8, max: 30 },
  depthM: { min: 0.2, max: 30 },
  heightM: { min: 1.5, max: 8 },
} as const;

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

/** A size in its bounds, from what was saved or the kind's default. */
export function normalizeSize(
  kind: SizedKind,
  s: Partial<ElementSize> | null | undefined,
): ElementSize {
  const d = SIZE_DEFAULTS[kind];
  const lim = SIZE_LIMITS;
  return {
    widthM: round2(
      clamp(finite(s?.widthM, d.widthM), lim.widthM.min, lim.widthM.max),
    ),
    depthM: GATE_KINDS.has(kind)
      ? d.depthM
      : round2(
          clamp(finite(s?.depthM, d.depthM), lim.depthM.min, lim.depthM.max),
        ),
    heightM: round2(
      clamp(finite(s?.heightM, d.heightM), lim.heightM.min, lim.heightM.max),
    ),
  };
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
  if (!s) return null;
  const a = (turnOf(e) * Math.PI) / 180;
  const hd = s.depthM / 2;
  return {
    x: round2(at.x + hd * Math.sin(a)),
    y: round2(at.y - hd * Math.cos(a)),
  };
}
