/**
 * The phone's measuring tools, as maths (ADR-0037). The angles come from
 * the browser's `deviceorientation` event (beta and gamma, the same on
 * every platform), turned into the "up" direction in the phone's own axes:
 * x to the right of the screen, y to its top, z out of the screen.
 */

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export interface Up {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Up in phone axes from beta (front-back tilt) and gamma (left-right), with
 * the W3C order Z-X'-Y'': up = (−sin γ·cos β, sin β, cos γ·cos β).
 */
export function upVector(betaDeg: number, gammaDeg: number): Up {
  const b = betaDeg * RAD;
  const g = gammaDeg * RAD;
  return {
    x: -Math.sin(g) * Math.cos(b),
    y: Math.sin(b),
    z: Math.cos(g) * Math.cos(b),
  };
}

function asinDeg(v: number): number {
  return Math.asin(Math.max(-1, Math.min(1, v))) * DEG;
}

/** Phone lying on its back: tilt along its length and across it, degrees. */
export function levelAngles(up: Up): { along: number; across: number } {
  return { along: asinDeg(up.y), across: asinDeg(-up.x) };
}

/** How far the phone's length is from vertical: a trunk's lean, degrees. */
export function leanFromVertical(up: Up): number {
  return Math.acos(Math.max(-1, Math.min(1, up.y))) * DEG;
}

/** Elevation of the line along the phone's top edge, degrees. */
export function edgeElevation(up: Up): number {
  return asinDeg(up.y);
}

/** Elevation of the back camera's line of sight, degrees. */
export function cameraElevation(up: Up): number {
  return asinDeg(-up.z);
}

/**
 * Flip test: read the angle, turn the phone end for end on the same spot,
 * read again. The sensor's own error is the average; the true angle is
 * half the difference.
 */
export function flipCalibration(
  first: number,
  turned: number,
): { offset: number; angle: number } {
  return { offset: (first + turned) / 2, angle: (first - turned) / 2 };
}

/** Steadies a shaky reading: each new value moves the average a little. */
export function smooth(
  previous: number | null,
  next: number,
  weight = 0.2,
): number {
  return previous === null ? next : previous + weight * (next - previous);
}

/** Spread of recent readings: under ~0.1° means the phone is held still. */
export function spread(values: readonly number[]): number {
  if (values.length < 2) return Number.POSITIVE_INFINITY;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return Math.sqrt(
    values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1),
  );
}

// ------------------------------------------------------------- height --

export interface HeightInputs {
  /** Taped horizontal distance to the trunk, m. */
  readonly distanceM: number;
  /** Elevation to the top (or the attachment), degrees. */
  readonly topDeg: number;
  /** Elevation to the foot, degrees (negative: looking down). */
  readonly footDeg: number;
  /** How far off each angle may be, degrees. */
  readonly angleErrorDeg: number;
  /** How far off the tape may be, m. */
  readonly distanceErrorM: number;
}

/**
 * Two sightings from a taped distance: H = d · (tan top − tan foot). Eye
 * height drops out. The error adds both angles' and the tape's.
 */
export function heightFromAngles(
  i: HeightInputs,
): { heightM: number; errorM: number } | null {
  if (!(i.distanceM > 0)) return null;
  if (Math.abs(i.topDeg) >= 89 || Math.abs(i.footDeg) >= 89) return null;
  if (i.topDeg <= i.footDeg) return null;
  const t = Math.tan(i.topDeg * RAD);
  const f = Math.tan(i.footDeg * RAD);
  const sec2 = (a: number) => 1 / Math.cos(a * RAD) ** 2;
  const dTheta = i.angleErrorDeg * RAD;
  return {
    heightM: i.distanceM * (t - f),
    errorM:
      i.distanceM * (sec2(i.topDeg) + sec2(i.footDeg)) * dTheta +
      Math.abs(t - f) * i.distanceErrorM,
  };
}

/**
 * No tape: standing on level ground, the eye height and the angle down to
 * the foot give the distance, d = eye / tan(−foot). Near the horizon a
 * small angle error makes a big distance error, so a foot less than 3°
 * below gives none.
 */
export function distanceFromEyeHeight(
  eyeM: number,
  footDeg: number,
  angleErrorDeg: number,
): { distanceM: number; errorM: number } | null {
  if (!(eyeM > 0) || !(footDeg <= -3) || footDeg <= -89) return null;
  const f = -footDeg * RAD;
  return {
    distanceM: eyeM / Math.tan(f),
    errorM: (eyeM / Math.sin(f) ** 2) * angleErrorDeg * RAD,
  };
}

// ------------------------------------------------------------- compass --

/**
 * The compass heading from an orientation event: Safari on iPhone gives
 * `webkitCompassHeading` (clockwise from north); others give an absolute
 * alpha (counter-clockwise). Null when the phone gives neither.
 */
export function headingOf(event: {
  readonly webkitCompassHeading?: number | null;
  readonly alpha: number | null;
  readonly absolute: boolean;
}): number | null {
  if (
    typeof event.webkitCompassHeading === 'number' &&
    Number.isFinite(event.webkitCompassHeading)
  ) {
    return ((event.webkitCompassHeading % 360) + 360) % 360;
  }
  if (event.absolute && event.alpha !== null) {
    return (360 - event.alpha + 360) % 360;
  }
  return null;
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type CompassPoint = (typeof POINTS)[number];

/** The nearest of the eight compass points. */
export function compassPoint(deg: number): CompassPoint {
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return POINTS[i] as CompassPoint;
}

// ----------------------------------------------------------------- GPS --

const EARTH_M = 6_371_000;

export interface LatLon {
  readonly lat: number;
  readonly lon: number;
}

/** Distance along the ground between two points, m (haversine). */
export function distanceM(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial compass bearing from a to b, degrees. */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
  const x =
    Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) -
    Math.sin(a.lat * RAD) *
      Math.cos(b.lat * RAD) *
      Math.cos((b.lon - a.lon) * RAD);
  return (Math.atan2(y, x) * DEG + 360) % 360;
}

/**
 * Pins on a small map: metres east and north of the first pin, for drawing
 * the site without a map service.
 */
export function localXY(origin: LatLon, p: LatLon): { x: number; y: number } {
  return {
    x: (p.lon - origin.lon) * RAD * EARTH_M * Math.cos(origin.lat * RAD),
    y: (p.lat - origin.lat) * RAD * EARTH_M,
  };
}
