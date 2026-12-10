import { localXY } from './measure';
import type { CourseElement, ElementKind, Palm, PlanPoint } from './models';

/**
 * The park's site plan (ADR-0037): palms and course elements placed in
 * metres, x to the east and y to the north. Places come from a drag on the
 * plan, from a camera sighting off a palm already placed, or from GPS. It
 * is a sketch to plan and build by, not a survey.
 */

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/**
 * The compass direction the back camera looks, degrees clockwise from
 * north, from an absolute orientation (alpha measured from north). The
 * camera looks down the phone's −z axis; with the W3C Z-X'-Y'' angles its
 * east and north parts are:
 *   east  = −cos α sin γ − sin α sin β cos γ
 *   north = −sin α sin γ + cos α sin β cos γ
 * Null when the camera points straight up or down.
 */
export function cameraHeading(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number,
): number | null {
  const a = alphaDeg * RAD;
  const b = betaDeg * RAD;
  const g = gammaDeg * RAD;
  const east =
    -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const north =
    -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  if (Math.hypot(east, north) < 1e-3) return null;
  // Upright, facing north: α 0 gives (0, 1). Turned to face east, α is 270
  // (it grows counter-clockwise) and this gives (1, 0): a heading of 90.
  return (((Math.atan2(east, north) * DEG) % 360) + 360) % 360;
}

/** The point a distance away along a compass bearing. */
export function fromSighting(
  from: PlanPoint,
  distanceM: number,
  bearingDeg: number,
): PlanPoint {
  const b = bearingDeg * RAD;
  return {
    x: from.x + distanceM * Math.sin(b),
    y: from.y + distanceM * Math.cos(b),
  };
}

export function distanceBetween(a: PlanPoint, b: PlanPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Compass bearing from one point to another, degrees from north. */
export function bearingBetween(a: PlanPoint, b: PlanPoint): number {
  return (((Math.atan2(b.x - a.x, b.y - a.y) * DEG) % 360) + 360) % 360;
}

export interface Sighted {
  readonly distanceM: number;
  /** How far off the distance may be, m. */
  readonly errorM: number;
  readonly headingDeg: number;
}

/**
 * The distance between two things sighted from one spot, by the law of
 * cosines, with its ±: each distance's own error, and a compass error on
 * the angle between them (a phone compass is good to a few degrees).
 */
export function spanFromSightings(
  a: Sighted,
  b: Sighted,
  headingErrorDeg: number,
): { spanM: number; errorM: number } {
  const theta = (b.headingDeg - a.headingDeg) * RAD;
  const span = Math.sqrt(
    Math.max(
      0,
      a.distanceM ** 2 +
        b.distanceM ** 2 -
        2 * a.distanceM * b.distanceM * Math.cos(theta),
    ),
  );
  if (span < 1e-6) {
    return { spanM: 0, errorM: a.errorM + b.errorM };
  }
  const dA = Math.abs(a.distanceM - b.distanceM * Math.cos(theta)) / span;
  const dB = Math.abs(b.distanceM - a.distanceM * Math.cos(theta)) / span;
  const dTheta = Math.abs(a.distanceM * b.distanceM * Math.sin(theta)) / span;
  return {
    spanM: span,
    errorM: dA * a.errorM + dB * b.errorM + dTheta * headingErrorDeg * RAD * 2,
  };
}

/**
 * An element's line on the plan: its own point first (a tower, or where a
 * zip line starts), then each palm it hangs on, in order. `complete` is
 * false while any of them isn't placed yet.
 */
export function elementPath(
  element: CourseElement,
  palms: ReadonlyMap<string, Palm>,
): { points: PlanPoint[]; complete: boolean } {
  const points: PlanPoint[] = [];
  let complete = true;
  if (element.at) points.push(element.at);
  for (const id of element.palmIds) {
    const at = palms.get(id)?.at;
    if (at) points.push(at);
    else complete = false;
  }
  return { points, complete: complete && points.length > 0 };
}

/** The length along a line of points, m. */
export function pathLength(points: readonly PlanPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceBetween(points[i - 1], points[i]);
  }
  return total;
}

/** The box around some points, or null for none. */
export function planBounds(
  points: readonly PlanPoint[],
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (points.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

/** The nearest of some points within a distance, for snapping. */
export function nearest<T extends { readonly at: PlanPoint }>(
  p: PlanPoint,
  candidates: readonly T[],
  withinM: number,
): T | null {
  let best: T | null = null;
  let bestD = withinM;
  for (const c of candidates) {
    const d = distanceBetween(p, c.at);
    if (d <= bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

/**
 * Places for the palms that have a GPS fix but no place on the plan. A palm
 * with both a place and a fix ties GPS to the plan; with none, the first
 * palm with a fix goes at the origin (only while the plan is empty, so a
 * hand-drawn plan is never shifted). GPS is good to a few metres.
 */
export function gpsLayout(palms: readonly Palm[]): Map<string, PlanPoint> {
  const out = new Map<string, PlanPoint>();
  const fixed = palms.filter((p) => p.lat !== null && p.lon !== null);
  const anchor = fixed.find((p) => p.at);
  let origin: { lat: number; lon: number };
  let shift: PlanPoint;
  if (anchor?.at) {
    origin = { lat: anchor.lat as number, lon: anchor.lon as number };
    shift = anchor.at;
  } else {
    if (palms.some((p) => p.at)) return out;
    const first = fixed[0];
    if (!first) return out;
    origin = { lat: first.lat as number, lon: first.lon as number };
    shift = { x: 0, y: 0 };
  }
  for (const p of fixed) {
    if (p.at) continue;
    const xy = localXY(origin, { lat: p.lat as number, lon: p.lon as number });
    out.set(p.id, { x: shift.x + xy.x, y: shift.y + xy.y });
  }
  return out;
}

/** Rounds a plan point to the nearest 10 cm. */
export function roundPoint(p: PlanPoint): PlanPoint {
  return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
}

/** The letters a new element's code starts with, by kind. */
const PREFIX: Record<ElementKind, string> = {
  tower: 'T',
  platform: 'PF',
  'cable-span': 'C',
  zipline: 'Z',
  bridge: 'B',
  net: 'N',
  ladder: 'L',
  pole: 'PO',
  'ground-anchor': 'GA',
  other: 'X',
};

/** The next free code for a kind, e.g. "Z-03". */
export function nextCode(
  kind: ElementKind,
  elements: readonly CourseElement[],
): string {
  const prefix = PREFIX[kind];
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let top = 0;
  for (const e of elements) {
    const n = pattern.exec(e.code)?.[1];
    if (n) top = Math.max(top, Number(n));
  }
  return `${prefix}-${String(top + 1).padStart(2, '0')}`;
}
