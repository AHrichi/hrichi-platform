/**
 * Zipline planning maths (architecture review §4): the rider is a point
 * load, each side of the rider is a parabola under the cable's own weight,
 * and the cable may stretch (EA). It is the same model as
 * docs/gabes-adventure/zipline_check.py, and the tests pin the same numbers.
 *
 * A PLANNING ESTIMATE, NOT A DESIGN CHECK. It has no dynamic, braking or
 * wind load, and no safety factor of its own: the venue enters those with
 * their source. An engineer and a certified inspector verify the real line.
 */

export const G = 9.81;

export interface ZiplineLine {
  /** Horizontal distance between the two attachments, m. */
  readonly spanM: number;
  /** Height of the high attachment (tower) above its ground, m. */
  readonly highM: number;
  /** How much lower the low attachment (palm) is, m. */
  readonly dropM: number;
  /** Cable weight, N/m. */
  readonly cableNPerM: number;
  /** Axial stiffness from the rope's datasheet, N. `Infinity` for a stiff rope. */
  readonly eaN: number;
}

export interface RiderAt {
  /** Horizontal distance from the tower, m. */
  readonly xM: number;
  /** Rider, trolley and harness, kg. */
  readonly massKg: number;
}

export interface CableState {
  readonly xM: number;
  /** Rider's depth below the straight chord, m. */
  readonly depthM: number;
  /** Horizontal component of the tension, N. */
  readonly horizontalN: number;
  /** Tension in the cable at the tower, N (the largest on a sloped line). */
  readonly atTowerN: number;
  /** Tension at the palm, N. */
  readonly atPalmN: number;
  /** Height of the cable at the rider, m above the tower's ground. */
  readonly riderHeightM: number;
  /** Cable slope at the tower (negative going down). */
  readonly towerSlope: number;
  /** Cable slope arriving at the palm (positive: it rises into the palm). */
  readonly palmSlope: number;
}

/**
 * The plan's mid-span shortcut, T = (P·L/4 + w·L²/8)/s. With s measured
 * below the chord it is exact for the horizontal component (see
 * `horizontalTension`); what it can't tell is s itself.
 */
export function midSpanTension(
  line: Pick<ZiplineLine, 'spanM' | 'cableNPerM'>,
  massKg: number,
  sagM: number,
): number {
  const p = massKg * G;
  return (
    ((p * line.spanM) / 4 + (line.cableNPerM * line.spanM ** 2) / 8) / sagM
  );
}

/** Exact horizontal tension for a rider at `x` hanging `depth` below the chord. */
export function horizontalTension(
  line: ZiplineLine,
  rider: RiderAt,
  depthM: number,
): number {
  const a = rider.xM;
  const b = line.spanM - a;
  const p = rider.massKg * G;
  return ((p * a * b) / line.spanM + (line.cableNPerM * a * b) / 2) / depthM;
}

interface Shape {
  readonly h: number;
  readonly yr: number;
  readonly slope1: (x: number) => number;
  readonly slope2: (x: number) => number;
}

function shape(line: ZiplineLine, rider: RiderAt, depthM: number): Shape {
  const a = rider.xM;
  const b = line.spanM - a;
  const yA = line.highM;
  const yB = line.highM - line.dropM;
  const h = horizontalTension(line, rider, depthM);
  const yr = yA + ((yB - yA) * a) / line.spanM - depthM;
  const w = line.cableNPerM;
  return {
    h,
    yr,
    slope1: (x) => (yr - yA) / a + (w / (2 * h)) * (2 * x - a),
    slope2: (x) => (yB - yr) / b + (w / (2 * h)) * (2 * x - b),
  };
}

const STEPS = 400;

/** Unstretched length that gives this loaded shape. */
function unstretchedLength(
  line: ZiplineLine,
  rider: RiderAt,
  depthM: number,
): number {
  const s = shape(line, rider, depthM);
  let arc = 0;
  let stretch = 0;
  for (const [slope, span] of [
    [s.slope1, rider.xM],
    [s.slope2, line.spanM - rider.xM],
  ] as const) {
    const dx = span / STEPS;
    for (let i = 0; i < STEPS; i++) {
      const y = slope((i + 0.5) * dx);
      arc += Math.sqrt(1 + y * y) * dx;
      // T ds / EA, with T = H·sqrt(1 + y'²) and ds = sqrt(1 + y'²) dx.
      stretch += ((s.h * (1 + y * y)) / line.eaN) * dx;
    }
  }
  return arc - stretch;
}

/** The cable length that sags `sagM` below the chord with this rider at mid-span. */
export function fitLength(
  line: ZiplineLine,
  massKg: number,
  sagM: number,
): number {
  return unstretchedLength(line, { xM: line.spanM / 2, massKg }, sagM);
}

/** Where the cable sits, and its tensions, with the rider at `x`. */
export function cableState(
  line: ZiplineLine,
  lengthM: number,
  rider: RiderAt,
): CableState {
  let lo = 1e-4;
  // A deep sag on a long span can pass 10 m: search down to the span itself.
  let hi = Math.max(10, line.spanM);
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (unstretchedLength(line, rider, mid) > lengthM) hi = mid;
    else lo = mid;
  }
  const depthM = (lo + hi) / 2;
  const s = shape(line, rider, depthM);
  const towerSlope = s.slope1(0);
  const palmSlope = s.slope2(line.spanM - rider.xM);
  return {
    xM: rider.xM,
    depthM,
    horizontalN: s.h,
    atTowerN: s.h * Math.sqrt(1 + towerSlope ** 2),
    atPalmN: s.h * Math.sqrt(1 + palmSlope ** 2),
    riderHeightM: s.yr,
    towerSlope,
    palmSlope,
  };
}

/** The cable's horizontal tension with no rider: the pre-tension to measure. */
export function preTension(line: ZiplineLine, lengthM: number): number {
  const steps = 800;
  const unstretched = (h: number) => {
    const dx = line.spanM / steps;
    let arc = 0;
    let stretch = 0;
    for (let i = 0; i < steps; i++) {
      const x = (i + 0.5) * dx;
      const y =
        -line.dropM / line.spanM +
        (line.cableNPerM / (2 * h)) * (2 * x - line.spanM);
      arc += Math.sqrt(1 + y * y) * dx;
      stretch += ((h * (1 + y * y)) / line.eaN) * dx;
    }
    return arc - stretch;
  };
  let lo = 1;
  let hi = 1e7;
  for (let i = 0; i < 200; i++) {
    const mid = Math.sqrt(lo * hi);
    if (unstretched(mid) > lengthM) lo = mid;
    else hi = mid;
  }
  return Math.sqrt(lo * hi);
}

/** The rider moved along the line; the worst case is the largest `atTowerN`. */
export function sweep(
  line: ZiplineLine,
  lengthM: number,
  massKg: number,
  fractions: readonly number[] = [
    0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95,
  ],
): CableState[] {
  return fractions.map((f) =>
    cableState(line, lengthM, { xM: f * line.spanM, massKg }),
  );
}

/** Frictionless top speed for a drop, m/s: an upper bound for brake planning. */
export function speedUpperBound(dropM: number): number {
  return Math.sqrt(2 * G * dropM);
}
