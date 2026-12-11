import { decimalText } from './numbers';
import type {
  CourseElement,
  Palm,
  PalmDefect,
  PalmLoad,
  PullStep,
  PullTest,
  SignOff,
} from './models';

/**
 * Palm anchors (ADR-0037). There is no accepted formula for what a palm can
 * carry, and nobody on the project can sign one off yet. So the app works
 * out the pull on each palm exactly, records the evidence, and raises flags,
 * but only a sign-off by a qualified person makes a palm usable. Until
 * then, every element hanging on it stays closed.
 */

const RAD = Math.PI / 180;

/** The pull of every cable on a palm, added as forces. */
export interface PalmPull {
  readonly loads: readonly PalmLoad[];
  /** Horizontal pull, kN. */
  readonly horizontalKn: number;
  /** Compass direction of the horizontal pull, degrees; null with no load. */
  readonly towardDeg: number | null;
  /** Downward pull, kN. */
  readonly downKn: number;
  /** Bending at the base from the horizontal pulls, kN·m. */
  readonly baseMomentKnm: number;
  /** The largest single cable's pull, kN. */
  readonly largestKn: number;
}

/**
 * Each cable pulls along its own line: the horizontal parts add as vectors
 * (two cables pulling opposite ways partly cancel), and each one bends the
 * trunk at its own height. The moment is taken as the vector sum of each
 * load's horizontal force times its height.
 */
export function palmPull(loads: readonly PalmLoad[]): PalmPull {
  let hx = 0;
  let hy = 0;
  let mx = 0;
  let my = 0;
  let down = 0;
  let largest = 0;
  for (const l of loads) {
    const below = l.belowHorizontalDeg * RAD;
    const h = l.forceKn * Math.cos(below);
    const toward = l.towardDeg * RAD;
    // North is +y, east is +x, as on a compass.
    hx += h * Math.sin(toward);
    hy += h * Math.cos(toward);
    mx += h * Math.sin(toward) * l.heightM;
    my += h * Math.cos(toward) * l.heightM;
    down += l.forceKn * Math.sin(below);
    largest = Math.max(largest, l.forceKn);
  }
  const horizontal = Math.hypot(hx, hy);
  return {
    loads,
    horizontalKn: horizontal,
    towardDeg:
      loads.length === 0 || horizontal < 1e-9
        ? null
        : (Math.atan2(hx, hy) / RAD + 360) % 360,
    downKn: down,
    baseMomentKnm: Math.hypot(mx, my),
    largestKn: largest,
  };
}

/** The latest load saved for each element on this palm. */
export function currentLoads(
  loads: Iterable<PalmLoad>,
  palmId: string,
): PalmLoad[] {
  const byElement = new Map<string, PalmLoad>();
  for (const l of loads) {
    if (l.palmId !== palmId) continue;
    const before = byElement.get(l.elementId);
    if (!before || before.at < l.at) byElement.set(l.elementId, l);
  }
  return [...byElement.values()];
}

/** Things to bring to whoever assesses the palm. None of them is a verdict. */
export type PalmFlag =
  | 'missing-measurements'
  | 'defects'
  | 'crown'
  | 'pull-with-lean'
  | 'several-elements'
  | 'roots-disturbed'
  | 'no-pull-test';

export interface FlagContext {
  readonly palm: Palm;
  readonly pull: PalmPull;
  readonly elements: number;
  readonly pullTests: number;
}

/** The angle between two compass directions, 0 to 180 degrees. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

export function palmFlags(c: FlagContext): PalmFlag[] {
  const p = c.palm;
  const flags: PalmFlag[] = [];
  if (
    p.heightM === null ||
    p.circumferenceBaseCm === null ||
    p.attachHeightM === null ||
    p.leanDeg === null ||
    p.photoIds.length === 0
  ) {
    flags.push('missing-measurements');
  }
  if (p.defects.length > 0) flags.push('defects');
  if (p.crown === 'thin' || p.crown === 'dead') flags.push('crown');
  // Pulling the way the trunk already leans adds to the lean.
  if (
    p.leanDeg !== null &&
    p.leanDeg > 0 &&
    p.leanTowardDeg !== null &&
    c.pull.towardDeg !== null &&
    angleBetween(p.leanTowardDeg, c.pull.towardDeg) < 90
  ) {
    flags.push('pull-with-lean');
  }
  if (c.elements > 1) flags.push('several-elements');
  if (p.irrigationNear || p.diggingNear) flags.push('roots-disturbed');
  if (c.pullTests === 0) flags.push('no-pull-test');
  return flags;
}

export const SERIOUS_DEFECTS: ReadonlySet<PalmDefect> = new Set<PalmDefect>([
  'cavity',
  'rot',
  'insect-holes',
  'cracks',
  'leaning-more',
]);

// ------------------------------------------------------------ pull test --

/** A straight line through the test's steps: tilt per kN, and how well it fits. */
export interface PullFit {
  /** Degrees of tilt per kN of pull. */
  readonly slope: number;
  readonly intercept: number;
  /** 1 is a perfect line; low values mean the readings scatter. */
  readonly r2: number;
  readonly maxLoadKn: number;
  readonly maxTiltDeg: number;
}

/** Least squares over the steps; null with fewer than two distinct loads. */
export function fitPullTest(steps: readonly PullStep[]): PullFit | null {
  const n = steps.length;
  if (n < 2) return null;
  const mx = steps.reduce((s, p) => s + p.loadKn, 0) / n;
  const my = steps.reduce((s, p) => s + p.tiltDeg, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of steps) {
    sxx += (p.loadKn - mx) ** 2;
    sxy += (p.loadKn - mx) * (p.tiltDeg - my);
    syy += (p.tiltDeg - my) ** 2;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return {
    slope,
    intercept: my - slope * mx,
    r2: syy === 0 ? 1 : (sxy * sxy) / (sxx * syy),
    maxLoadKn: Math.max(...steps.map((s) => s.loadKn)),
    maxTiltDeg: Math.max(...steps.map((s) => s.tiltDeg)),
  };
}

/**
 * The pull at which the fitted line would reach `tiltDeg`. Only an
 * extrapolation of what was measured, for the tester's own judgement; the
 * reference tilt is theirs to enter.
 */
export function loadAtTilt(fit: PullFit, tiltDeg: number): number | null {
  if (fit.slope <= 0) return null;
  return (tiltDeg - fit.intercept) / fit.slope;
}

// --------------------------------------------------------------- status --

/**
 * - `not-verified`: no valid sign-off. Elements on it stay closed.
 * - `signed`: a qualified person accepted it, for a pull at least the
 *   current one, and the next assessment isn't past.
 * - `over-accepted`: signed, but cables now pull harder than accepted.
 * - `assessment-due`: signed, but its next assessment date has passed.
 */
export type PalmState =
  'not-verified' | 'signed' | 'over-accepted' | 'assessment-due';

export interface PalmStatus {
  readonly state: PalmState;
  readonly signOff: SignOff | null;
}

/** The latest sign-off still standing for a palm. */
export function currentSignOff(
  signOffs: Iterable<SignOff>,
  palmId: string,
): SignOff | null {
  let latest: SignOff | null = null;
  for (const s of signOffs) {
    if (s.palmId !== palmId) continue;
    if (
      !latest ||
      s.on > latest.on ||
      (s.on === latest.on && s.id > latest.id)
    ) {
      latest = s;
    }
  }
  return latest && !latest.withdrawn ? latest : null;
}

export function palmStatus(
  signOff: SignOff | null,
  pull: PalmPull,
  today: string,
): PalmStatus {
  if (!signOff) return { state: 'not-verified', signOff: null };
  if (signOff.nextAssessmentOn < today) {
    return { state: 'assessment-due', signOff };
  }
  // The accepted pull covers the largest cable and the combined pull.
  if (Math.max(pull.largestKn, pull.horizontalKn) > signOff.acceptedLoadKn) {
    return { state: 'over-accepted', signOff };
  }
  return { state: 'signed', signOff };
}

/** True when a palm in this state may carry an element. */
export function palmUsable(state: PalmState): boolean {
  return state === 'signed';
}

/** The palms that keep an element closed, by id. */
export function blockingPalms(
  element: CourseElement,
  states: ReadonlyMap<string, PalmState>,
): string[] {
  return element.palmIds.filter(
    (id) => !palmUsable(states.get(id) ?? 'not-verified'),
  );
}

/** Trunk circumference to diameter, cm, for people used to either. */
export function diameterFromCircumference(cm: number): number {
  return cm / Math.PI;
}

/** The pull test's steps as typed: "load tilt" pairs, one per line. */
export function parsePullSteps(text: string): PullStep[] | null {
  const steps: PullStep[] = [];
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    const parts = t.split(/[\s;]+/).map((p) => Number(decimalText(p)));
    if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) {
      return null;
    }
    const [loadKn, tiltDeg] = parts as [number, number];
    if (loadKn < 0) return null;
    steps.push({ loadKn, tiltDeg });
  }
  return steps;
}

/** The pull tests on a palm, newest first. */
export function testsOf(tests: Iterable<PullTest>, palmId: string): PullTest[] {
  return [...tests]
    .filter((t) => t.palmId === palmId)
    .sort((a, b) => b.on.localeCompare(a.on));
}
