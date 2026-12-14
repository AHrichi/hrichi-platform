import type { CourseElement, Palm, PlanPoint } from './models';
import { localXY } from './measure';

/**
 * Fences drawn on the plan, and GPS fixes taken more than once
 * (ADR-0037). A fence is its start (`at`, or the element it starts at)
 * and its corners in order; corner 0 is the start.
 */

const round = (v: number) => Math.round(v * 100) / 100;
const roundPoint = (p: PlanPoint): PlanPoint => ({
  x: round(p.x),
  y: round(p.y),
});

/** The area inside a closed outline, m² (corners in order, either way). */
export function polygonArea(points: readonly PlanPoint[]): number {
  const ring =
    points.length > 1 &&
    points[0].x === points.at(-1)?.x &&
    points[0].y === points.at(-1)?.y
      ? points.slice(0, -1)
      : points;
  if (ring.length < 3) return 0;
  let twice = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

/** A fence's corners, its start first, or [] before it is placed. */
export function fenceCorners(fence: CourseElement): PlanPoint[] {
  return fence.at ? [fence.at, ...(fence.corners ?? [])] : [];
}

/** The fence with corner `index` (0 = its start) moved to `p`. */
export function moveCorner(
  fence: CourseElement,
  index: number,
  p: PlanPoint,
): CourseElement {
  const at = roundPoint(p);
  if (index === 0) return { ...fence, at, fromId: null };
  const corners = [...(fence.corners ?? [])];
  if (index - 1 >= corners.length) return fence;
  corners[index - 1] = at;
  return { ...fence, corners };
}

/**
 * The fence without corner `index`. Taking away the start makes the next
 * corner the start; a fence left with fewer than three corners can't stay
 * closed.
 */
export function removeCornerAt(
  fence: CourseElement,
  index: number,
): CourseElement {
  const all = fenceCorners(fence);
  if (index < 0 || index >= all.length) return fence;
  const rest = all.filter((_, i) => i !== index);
  const [first, ...corners] = rest;
  return {
    ...fence,
    at: first ?? null,
    fromId: index === 0 ? null : (fence.fromId ?? null),
    corners,
    closed: rest.length > 2 ? fence.closed : false,
  };
}

/** The fence with a corner put in after corner `index`. */
export function insertCorner(
  fence: CourseElement,
  index: number,
  p: PlanPoint,
): CourseElement {
  const corners = [...(fence.corners ?? [])];
  corners.splice(Math.max(0, index), 0, roundPoint(p));
  return { ...fence, corners };
}

/** The element without the palm, or itself when it doesn't hang on it. */
export function withoutPalm(
  element: CourseElement,
  palmId: string,
): CourseElement {
  return element.palmIds.includes(palmId)
    ? { ...element, palmIds: element.palmIds.filter((id) => id !== palmId) }
    : element;
}

/** What depends on a palm: the elements hanging on it. */
export function palmUsers(
  palm: Palm,
  elements: Iterable<CourseElement>,
): CourseElement[] {
  return [...elements].filter((e) => e.palmIds.includes(palm.id));
}

export interface Fix {
  readonly lat: number;
  readonly lon: number;
  /** About one standard deviation, m. */
  readonly accuracyM: number;
}

export interface MergedFix extends Fix {
  readonly fixes: number;
  /** How far the new fix was from the earlier one, m. */
  readonly apartM: number | null;
  /** The new fix was too far from the earlier one, so it replaced it. */
  readonly replaced: boolean;
}

/**
 * A new GPS fix combined with the earlier one of the same spot. Fixes
 * taken at different times see the satellites from other angles, so
 * their errors partly cancel: each is weighted by 1/σ². When the two
 * disagree by more than three times their combined spread, one of them
 * is wrong (or the thing moved), so the new one replaces the old.
 */
export function mergeFix(
  earlier: (Fix & { readonly fixes?: number }) | null,
  next: Fix,
): MergedFix {
  if (!earlier) return { ...next, fixes: 1, apartM: null, replaced: false };
  const xy = localXY(
    { lat: earlier.lat, lon: earlier.lon },
    { lat: next.lat, lon: next.lon },
  );
  const apartM = Math.hypot(xy.x, xy.y);
  const spread = Math.hypot(earlier.accuracyM, next.accuracyM);
  if (apartM > 3 * spread) {
    return { ...next, fixes: 1, apartM, replaced: true };
  }
  const w1 = 1 / earlier.accuracyM ** 2;
  const w2 = 1 / next.accuracyM ** 2;
  return {
    lat: (earlier.lat * w1 + next.lat * w2) / (w1 + w2),
    lon: (earlier.lon * w1 + next.lon * w2) / (w1 + w2),
    accuracyM: Math.sqrt(1 / (w1 + w2)),
    fixes: (earlier.fixes ?? 1) + 1,
    apartM,
    replaced: false,
  };
}

/** The fix a palm or element has, if it has one with its accuracy. */
export function fixOf(x: {
  readonly lat?: number | null;
  readonly lon?: number | null;
  readonly accuracyM?: number | null;
  readonly fixes?: number;
}): (Fix & { fixes: number }) | null {
  if (x.lat == null || x.lon == null || x.accuracyM == null) return null;
  return {
    lat: x.lat,
    lon: x.lon,
    accuracyM: x.accuracyM,
    fixes: x.fixes ?? 1,
  };
}

/** A fix this rough misplaces things: worth taking again, m. */
export const ROUGH_FIX_M = 6;
