import type { Palm } from './models';

/**
 * What a palm's trunk can carry, worked out from its own measurements and
 * the strength of its stem (ADR-0037, second addendum).
 *
 * The trunk is a post fixed in the ground. A pull at the attachment bends
 * it; at a height z the bending moment is
 *
 *   M(z) = (H + V · tan lean) · (h − z) + (W_c · tan lean + F_w) · (H_t − z)
 *
 * with H the horizontal pull and V the downward pull at the attachment
 * height h, W_c the crown's weight and F_w the wind on the crown at the
 * palm's height H_t. The section resists it with its modulus
 *
 *   W(z) = π (D⁴ − d⁴) / (32 D)
 *
 * (D the trunk's diameter there, from its circumference, d a hollow's).
 * The stem is safe while M(z) / W(z) ≤ f / γ everywhere, with f the stem's
 * bending strength and γ the safety factor, both the owner's to enter. The
 * diameter goes from the one measured at 1 m to the one at the attachment
 * in a straight line, and below 1 m stays the 1 m one (a palm widens at
 * its foot, so this is on the safe side).
 *
 * It answers one question: does the stem break? It says nothing about the
 * roots (the pull test does), the fixing on the trunk, or tissue the tape
 * can't see. It is an estimate for the person who signs the palm off.
 */
export interface PalmCapacityInputs {
  /** Circumference at about 1 m, cm. */
  readonly circumferenceBaseCm: number;
  /** Circumference at the attachment, cm; null: the same as at 1 m. */
  readonly circumferenceAttachCm: number | null;
  /** Height of the attachment above the ground, m. */
  readonly attachHeightM: number;
  /** Diameter of a hollow or rot inside the trunk, cm; 0 when sound. */
  readonly hollowCm: number;
  /** The trunk's lean from vertical, degrees. */
  readonly leanDeg: number;
  /** The palm's height (for the crown's weight and the wind), m. */
  readonly palmHeightM: number | null;
  /** Bending strength of the stem, N/mm², from a test or a study. */
  readonly strengthMpa: number;
  /** Safety factor, from the design. */
  readonly safetyFactor: number;
  /** Horizontal pull at the attachment, kN (the cables' sum). */
  readonly pullKn: number | null;
  /** Downward pull at the attachment, kN. */
  readonly downKn: number;
  /** Weight of the crown, kN; 0 when not counted. */
  readonly crownKn: number;
  /** Wind on the crown, kN; 0 when not counted. */
  readonly windKn: number;
}

export type PalmCapacityProblem =
  'hollow-too-big' | 'attach-above-palm' | 'lean-too-big' | 'over-capacity';

export interface PalmCapacity {
  /** Diameter at 1 m, mm. */
  readonly diameterMm: number;
  /** Where the stem is most stressed, m above the ground. */
  readonly criticalHeightM: number;
  /** Section modulus there, cm³. */
  readonly modulusCm3: number;
  /** The stress the stem may take: f / γ, N/mm². */
  readonly allowedMpa: number;
  /** The largest horizontal pull at the attachment, kN, with the other loads. */
  readonly capacityKn: number;
  /** Bending moment at the critical section under `pullKn`, kN·m. */
  readonly momentKnm: number | null;
  /** Stress there under `pullKn`, N/mm². */
  readonly stressMpa: number | null;
  /** pull / capacity; above 1 the stem is over its estimate. */
  readonly utilisation: number | null;
  readonly problems: readonly PalmCapacityProblem[];
}

const RAD = Math.PI / 180;
/** Sections checked between the ground and the attachment. */
const SAMPLES = 60;
/** A lean past this is a different problem from a pull. */
export const MAX_LEAN_DEG = 30;

/** Section modulus of a ring, mm³ (diameters in mm). */
export function ringModulus(diameterMm: number, hollowMm: number): number {
  if (diameterMm <= 0) return 0;
  const d = Math.min(Math.max(hollowMm, 0), diameterMm);
  return (Math.PI * (diameterMm ** 4 - d ** 4)) / (32 * diameterMm);
}

/** Problems with the inputs that stop a result; empty when it can be worked out. */
export function palmCapacityInputProblems(
  i: PalmCapacityInputs,
): readonly ('hollow-too-big' | 'attach-above-palm' | 'lean-too-big')[] {
  const out: ('hollow-too-big' | 'attach-above-palm' | 'lean-too-big')[] = [];
  const base = i.circumferenceBaseCm / Math.PI;
  const top = (i.circumferenceAttachCm ?? i.circumferenceBaseCm) / Math.PI;
  if (i.hollowCm >= Math.min(base, top) * 0.95) out.push('hollow-too-big');
  if (i.palmHeightM !== null && i.attachHeightM > i.palmHeightM)
    out.push('attach-above-palm');
  if (i.leanDeg > MAX_LEAN_DEG) out.push('lean-too-big');
  return out;
}

/**
 * The stem's estimate, or null when an input is missing or out of range
 * (`palmCapacityInputProblems` says which).
 */
export function palmCapacity(i: PalmCapacityInputs): PalmCapacity | null {
  const positive = [
    i.circumferenceBaseCm,
    i.attachHeightM,
    i.strengthMpa,
    i.safetyFactor,
  ];
  if (positive.some((v) => !Number.isFinite(v) || v <= 0)) return null;
  if (i.circumferenceAttachCm !== null && !(i.circumferenceAttachCm > 0))
    return null;
  if (
    [i.hollowCm, i.leanDeg, i.downKn, i.crownKn, i.windKn].some(
      (v) => !Number.isFinite(v) || v < 0,
    )
  )
    return null;
  if (i.pullKn !== null && !(i.pullKn >= 0)) return null;
  if (palmCapacityInputProblems(i).length > 0) return null;

  const h = i.attachHeightM;
  const top = i.palmHeightM ?? h;
  const tan = Math.tan(i.leanDeg * RAD);
  const baseMm = (i.circumferenceBaseCm * 10) / Math.PI;
  const attachMm =
    ((i.circumferenceAttachCm ?? i.circumferenceBaseCm) * 10) / Math.PI;
  const hollowMm = i.hollowCm * 10;
  const allowed = i.strengthMpa / i.safetyFactor;
  const diameterAt = (z: number): number =>
    z <= 1 || h <= 1
      ? baseMm
      : baseMm + ((attachMm - baseMm) * (z - 1)) / (h - 1);

  // Per section: the pull the stem allows there, given the other loads.
  let capacity = Number.POSITIVE_INFINITY;
  let critical = 0;
  let criticalW = ringModulus(baseMm, hollowMm);
  for (let k = 0; k < SAMPLES; k++) {
    const z = (h * k) / SAMPLES;
    const w = ringModulus(diameterAt(z), hollowMm); // mm³
    const resist = (allowed * w) / 1e6; // kN·m
    const arm = h - z; // m
    const other =
      i.downKn * tan * arm +
      (i.crownKn * tan + i.windKn) * Math.max(top - z, 0);
    const here = (resist - other) / arm;
    if (here < capacity) {
      capacity = here;
      critical = z;
      criticalW = w;
    }
  }
  capacity = Math.max(capacity, 0);

  let momentKnm: number | null = null;
  let stressMpa: number | null = null;
  let utilisation: number | null = null;
  if (i.pullKn !== null) {
    // The worst section under the actual pull.
    let worst = 0;
    for (let k = 0; k < SAMPLES; k++) {
      const z = (h * k) / SAMPLES;
      const w = ringModulus(diameterAt(z), hollowMm);
      const m =
        (i.pullKn + i.downKn * tan) * (h - z) +
        (i.crownKn * tan + i.windKn) * Math.max(top - z, 0);
      const s = (m * 1e6) / w;
      if (s > worst) {
        worst = s;
        momentKnm = m;
      }
    }
    stressMpa = worst;
    utilisation = worst / allowed;
  }

  const problems: PalmCapacityProblem[] = [];
  if (utilisation !== null && utilisation > 1) problems.push('over-capacity');
  return {
    diameterMm: baseMm,
    criticalHeightM: critical,
    modulusCm3: criticalW / 1000,
    allowedMpa: allowed,
    capacityKn: capacity,
    momentKnm,
    stressMpa,
    utilisation,
    problems,
  };
}

/** The measured values of a palm the estimate can start from. */
export function palmCapacityFromPalm(palm: Palm): {
  readonly circBase: number | null;
  readonly circAttach: number | null;
  readonly attach: number | null;
  readonly lean: number | null;
  readonly height: number | null;
} {
  return {
    circBase: palm.circumferenceBaseCm,
    circAttach: palm.circumferenceAttachCm,
    attach: palm.attachHeightM,
    lean: palm.leanDeg,
    height: palm.heightM,
  };
}
