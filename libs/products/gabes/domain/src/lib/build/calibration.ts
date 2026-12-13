/**
 * Calibrating the phone's compass against a direction that is known
 * without it (ADR-0037): the shadow of something plumb, which points
 * exactly away from the sun, or the line between two palms whose GPS
 * positions are on the plan. The difference is saved on the phone and
 * added to every heading it reads afterwards. Both references are true
 * north, so the correction takes in the magnetic declination too.
 */

const RAD = Math.PI / 180;

/** An angle in [0, 360). */
export function normDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** The turn from `from` to `to`, in (-180, 180]. */
export function turnDeg(from: number, to: number): number {
  const d = normDeg(to - from);
  return d > 180 ? d - 360 : d;
}

/**
 * The mean of some headings, taking the wrap at north into account
 * (359° and 1° average to 0°, not 180°), and the largest distance of any
 * of them from it: how steadily the phone was held.
 */
export function headingMean(
  degs: readonly number[],
): { meanDeg: number; spreadDeg: number } | null {
  if (degs.length === 0) return null;
  let x = 0;
  let y = 0;
  for (const d of degs) {
    x += Math.cos(d * RAD);
    y += Math.sin(d * RAD);
  }
  if (Math.hypot(x, y) < 1e-9) return null;
  const meanDeg = normDeg(Math.atan2(y, x) / RAD);
  const spreadDeg = Math.max(...degs.map((d) => Math.abs(turnDeg(meanDeg, d))));
  return { meanDeg, spreadDeg };
}

/** The correction to add to what the phone reads to get the true heading. */
export function compassCorrection(trueDeg: number, readDeg: number): number {
  return turnDeg(readDeg, trueDeg);
}

/** A heading read by the phone, corrected. */
export function correctedHeading(
  readDeg: number,
  correctionDeg: number,
): number {
  return normDeg(readDeg + correctionDeg);
}

/**
 * Where the sun is (NOAA's approximation, good to a fraction of a degree
 * between 1950 and 2050): azimuth clockwise from true north, altitude
 * above the horizon, in degrees.
 */
export function sunPosition(
  at: Date,
  latDeg: number,
  lonDeg: number,
): { azimuthDeg: number; altitudeDeg: number } {
  const jd = at.getTime() / 86_400_000 + 2_440_587.5;
  const t = (jd - 2_451_545) / 36_525;
  const l0 = normDeg(280.46646 + t * (36_000.76983 + t * 0.0003032));
  const m = 357.52911 + t * (35_999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c =
    Math.sin(m * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * m * RAD) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * m * RAD) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps0 =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD));
  const yy = Math.tan((eps / 2) * RAD) ** 2;
  // Equation of time, minutes.
  const eot =
    (4 / RAD) *
    (yy * Math.sin(2 * l0 * RAD) -
      2 * e * Math.sin(m * RAD) +
      4 * e * yy * Math.sin(m * RAD) * Math.cos(2 * l0 * RAD) -
      0.5 * yy * yy * Math.sin(4 * l0 * RAD) -
      1.25 * e * e * Math.sin(2 * m * RAD));
  const minutes =
    at.getUTCHours() * 60 + at.getUTCMinutes() + at.getUTCSeconds() / 60;
  const solar = (((minutes + eot + 4 * lonDeg) % 1440) + 1440) % 1440;
  const hourAngle = (solar / 4 - 180) * RAD;
  const lat = latDeg * RAD;
  const cosZen =
    Math.sin(lat) * Math.sin(decl) +
    Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
  const zen = Math.acos(Math.min(1, Math.max(-1, cosZen)));
  const azimuth =
    Math.atan2(
      Math.sin(hourAngle),
      Math.cos(hourAngle) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat),
    ) /
      RAD +
    180;
  return { azimuthDeg: normDeg(azimuth), altitudeDeg: 90 - zen / RAD };
}

/**
 * Sun heights at which a shadow is a good reference: high enough for a
 * sharp shadow, low enough for a long one.
 */
export const SHADOW_SUN = { minDeg: 10, maxDeg: 75 } as const;

/** Which way a plumb shadow points: away from the sun. */
export function shadowBearing(sunAzimuthDeg: number): number {
  return normDeg(sunAzimuthDeg + 180);
}

/**
 * How far off a direction between two GPS positions can be: their
 * position errors side by side over the distance between them, degrees.
 */
export function gpsLineErrorDeg(
  distanceM: number,
  errorAM: number,
  errorBM: number,
): number {
  if (!(distanceM > 0)) return 180;
  return Math.atan2(errorAM + errorBM, distanceM) / RAD;
}

/** The largest reference error a calibration is saved with. */
export const MAX_REFERENCE_ERROR_DEG = 5;
/** Held steadier than this while it reads, or it asks again. */
export const MAX_SPREAD_DEG = 4;
