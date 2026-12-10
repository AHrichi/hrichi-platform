import {
  type CableState,
  fitLength,
  G,
  preTension,
  sweep,
  type ZiplineLine,
} from '../zipline';

/**
 * The cable calculator (ADR-0037), on the zipline model the architecture
 * review checked: a rider anywhere on the span, the cable's own weight and
 * its stretch. A PLANNING AID, NOT A DESIGN CHECK: the dynamic factor, the
 * required safety factor and the breaking load are the owner's, from the
 * rope's datasheet and the course design, each with its source.
 */
export interface CableInputs {
  /** Horizontal distance between the anchors, m. */
  readonly spanM: number;
  /** Height of the high anchor above its ground, m. */
  readonly highM: number;
  /** How much lower the low anchor is, m (0 for a level span). */
  readonly dropM: number;
  /** How much lower the ground at the low anchor is than at the high one, m. */
  readonly groundDropM: number;
  /** Cable weight, kg per metre (datasheet). */
  readonly cableKgPerM: number;
  /** Axial stiffness EA, kN (datasheet); 0 or empty for a stiff rope. */
  readonly eaKn: number;
  /** Rider, harness and trolley, kg. */
  readonly riderKg: number;
  /** The owner's dynamic factor, 1 or more. */
  readonly dynamicFactor: number;
  /** Sag below the straight line with the rider at mid-span, m. */
  readonly sagM: number;
  /** From the cable down to the rider's feet, m. */
  readonly hangM: number;
  /** Minimum breaking load of the cable, kN (datasheet); 0 if unknown. */
  readonly mblKn: number;
  /** The factor the course design requires, with its source; 0 if none. */
  readonly requiredFactor: number;
  /** Compass direction from the high anchor to the low one, degrees. */
  readonly bearingDeg: number;
}

export interface AnchorPull {
  /** Largest tension at this anchor over the rider's positions, kN. */
  readonly forceKn: number;
  /** Compass direction the cable pulls this anchor towards, degrees. */
  readonly towardDeg: number;
  /** Cable angle below the horizontal at this anchor, degrees. */
  readonly belowHorizontalDeg: number;
}

export interface CableResult {
  /** The cable length that gives this sag, m. */
  readonly lengthM: number;
  /** Horizontal tension with no rider: the pre-tension to measure, kN. */
  readonly preTensionKn: number;
  readonly high: AnchorPull;
  readonly low: AnchorPull;
  /** Largest tension anywhere, kN. */
  readonly largestKn: number;
  /** Breaking load over the largest tension; null without a breaking load. */
  readonly factorAchieved: number | null;
  /** Lowest clearance between the rider's feet and the ground, m. */
  readonly minClearanceM: number;
  /** Where along the span that clearance is, m from the high anchor. */
  readonly minClearanceAtM: number;
  /** Sag over span: past about 1/8, the shallow-cable model loses accuracy. */
  readonly sagRatio: number;
  readonly positions: readonly CableState[];
  readonly problems: readonly CableProblem[];
}

export type CableProblem =
  | 'below-required-factor'
  | 'no-clearance'
  | 'deep-sag'
  | 'no-breaking-load';

export type CableInputProblem =
  | 'bad-span'
  | 'bad-heights'
  | 'bad-weight'
  | 'bad-rider'
  | 'bad-factor'
  | 'bad-sag';

export function cableInputProblems(i: CableInputs): CableInputProblem[] {
  const p: CableInputProblem[] = [];
  const ok = (n: number) => Number.isFinite(n);
  if (!ok(i.spanM) || i.spanM <= 0) p.push('bad-span');
  if (
    !ok(i.highM) ||
    !ok(i.dropM) ||
    !ok(i.groundDropM) ||
    !ok(i.hangM) ||
    i.highM <= 0 ||
    i.dropM < 0 ||
    i.dropM >= i.highM + i.groundDropM ||
    i.hangM < 0
  ) {
    p.push('bad-heights');
  }
  if (!ok(i.cableKgPerM) || i.cableKgPerM <= 0 || !ok(i.eaKn) || i.eaKn < 0) {
    p.push('bad-weight');
  }
  if (!ok(i.riderKg) || i.riderKg <= 0) p.push('bad-rider');
  if (
    !ok(i.dynamicFactor) ||
    i.dynamicFactor < 1 ||
    !ok(i.mblKn) ||
    i.mblKn < 0 ||
    !ok(i.requiredFactor) ||
    i.requiredFactor < 0
  ) {
    p.push('bad-factor');
  }
  if (!ok(i.sagM) || i.sagM <= 0 || i.sagM >= i.spanM / 2) p.push('bad-sag');
  return p;
}

const DEG = 180 / Math.PI;

/** Runs the model over eleven rider positions; inputs must have no problems. */
export function calculateCable(i: CableInputs): CableResult {
  const line: ZiplineLine = {
    spanM: i.spanM,
    highM: i.highM,
    dropM: i.dropM,
    cableNPerM: i.cableKgPerM * G,
    eaN: i.eaKn > 0 ? i.eaKn * 1000 : Number.POSITIVE_INFINITY,
  };
  const mass = i.riderKg * i.dynamicFactor;
  const lengthM = fitLength(line, mass, i.sagM);
  const positions = sweep(line, lengthM, mass);

  let towerWorst = positions[0] as CableState;
  let palmWorst = positions[0] as CableState;
  let minClearance = Number.POSITIVE_INFINITY;
  let minAt = 0;
  for (const s of positions) {
    if (s.atTowerN > towerWorst.atTowerN) towerWorst = s;
    if (s.atPalmN > palmWorst.atPalmN) palmWorst = s;
    // The ground falls in a straight line from the high anchor's foot.
    const ground = -(i.groundDropM * s.xM) / i.spanM;
    const clearance = s.riderHeightM - i.hangM - ground;
    if (clearance < minClearance) {
      minClearance = clearance;
      minAt = s.xM;
    }
  }
  const largestN = Math.max(towerWorst.atTowerN, palmWorst.atPalmN);
  const largestKn = largestN / 1000;
  const factorAchieved = i.mblKn > 0 ? i.mblKn / largestKn : null;

  const problems: CableProblem[] = [];
  if (factorAchieved === null) problems.push('no-breaking-load');
  else if (i.requiredFactor > 0 && factorAchieved < i.requiredFactor) {
    problems.push('below-required-factor');
  }
  if (minClearance < 0) problems.push('no-clearance');
  const sagRatio = i.sagM / i.spanM;
  if (sagRatio > 0.125) problems.push('deep-sag');

  return {
    lengthM,
    preTensionKn: preTension(line, lengthM) / 1000,
    high: {
      forceKn: towerWorst.atTowerN / 1000,
      // The cable pulls the high anchor towards the low one.
      towardDeg: norm(i.bearingDeg),
      belowHorizontalDeg: Math.atan(-towerWorst.towerSlope) * DEG,
    },
    low: {
      forceKn: palmWorst.atPalmN / 1000,
      towardDeg: norm(i.bearingDeg + 180),
      belowHorizontalDeg: Math.atan(palmWorst.palmSlope) * DEG,
    },
    largestKn,
    factorAchieved,
    minClearanceM: minClearance,
    minClearanceAtM: minAt,
    sagRatio,
    positions,
    problems,
  };
}

function norm(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** kN to the kgf people on site say, for display beside kN. */
export function knToKgf(kn: number): number {
  return (kn * 1000) / G;
}
