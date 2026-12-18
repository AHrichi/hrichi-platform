import { waterInSand } from './concrete-tests';
/**
 * The workshop calculators (ADR-0037). Each one shows its formula; every
 * strength, limit and factor is typed by the owner from a datasheet or
 * the design, and the screen keeps its source beside it. Planning help,
 * not a design check.
 */

// ---------------------------------------------------------- rope clips --

export interface ClipLayoutInputs {
  /** Rope turned back from the thimble's end, mm (maker's table). */
  readonly turnBackMm: number;
  /** Number of clips (maker's table). */
  readonly clips: number;
  /** Width of a clip's saddle, mm. */
  readonly saddleMm: number;
}

/**
 * Where each clip's centre goes, in mm from the thimble's end, along the
 * turn-back: one as close to the thimble as it fits (half a saddle in),
 * one with a saddle's width of rope left beyond it at the tail (its centre
 * 1.5 saddles from the end), the others evenly between them. This is the
 * usual layout; the maker's instructions win if they differ.
 */
export function clipPositions(i: ClipLayoutInputs): number[] | null {
  if (
    !Number.isInteger(i.clips) ||
    i.clips < 2 ||
    !(i.saddleMm > 0) ||
    !(i.turnBackMm > 0)
  ) {
    return null;
  }
  const first = i.saddleMm / 2;
  const last = i.turnBackMm - 1.5 * i.saddleMm;
  if (last <= first) return null;
  const gap = (last - first) / (i.clips - 1);
  return Array.from({ length: i.clips }, (_, k) => Math.round(first + k * gap));
}

// -------------------------------------------------------------- timber --

export interface BeamInputs {
  /** Span between supports, m. */
  readonly spanM: number;
  /** Width and depth of the section, mm (depth vertical). */
  readonly widthMm: number;
  readonly depthMm: number;
  /** Width of deck each beam carries, m. */
  readonly spacingM: number;
  /** The design's floor load, kN/m². */
  readonly areaLoadKnM2: number;
  /** A point load at mid-span, kN. */
  readonly pointKn: number;
  /** The owner's allowable bending stress, N/mm². */
  readonly allowableMpa: number;
  /** Modulus of elasticity, N/mm². */
  readonly eMpa: number;
  /** Deflection limit as span over this number, e.g. 300. */
  readonly deflectionRatio: number;
  /** The owner's allowable shear stress, N/mm²; 0 or empty: not checked. */
  readonly allowableShearMpa?: number;
}

export interface BeamResult {
  readonly momentKnm: number;
  readonly shearKn: number;
  readonly stressMpa: number;
  readonly stressShare: number;
  /** Largest shear stress, at the supports: 1.5 · V / (b · d), N/mm². */
  readonly shearMpa: number;
  /** Over the allowable shear; null when none was given. */
  readonly shearShare: number | null;
  readonly deflectionMm: number;
  readonly deflectionLimitMm: number;
  readonly ok: boolean;
}

/** A simply supported beam: uniform deck load plus a point at mid-span. */
export function beam(i: BeamInputs): BeamResult | null {
  const values = [
    i.spanM,
    i.widthMm,
    i.depthMm,
    i.spacingM,
    i.allowableMpa,
    i.eMpa,
    i.deflectionRatio,
  ];
  if (values.some((v) => !(v > 0)) || i.areaLoadKnM2 < 0 || i.pointKn < 0) {
    return null;
  }
  const q = i.areaLoadKnM2 * i.spacingM; // kN/m
  const L = i.spanM;
  const P = i.pointKn;
  const momentKnm = (q * L * L) / 8 + (P * L) / 4;
  const shearKn = (q * L) / 2 + P / 2;
  const w = (i.widthMm * i.depthMm ** 2) / 6; // mm³
  const inertia = (i.widthMm * i.depthMm ** 3) / 12; // mm⁴
  const stressMpa = (momentKnm * 1e6) / w;
  const Lmm = L * 1000;
  // q in kN/m is N/mm; P in N.
  const deflectionMm =
    (5 * q * Lmm ** 4) / (384 * i.eMpa * inertia) +
    (P * 1000 * Lmm ** 3) / (48 * i.eMpa * inertia);
  const deflectionLimitMm = Lmm / i.deflectionRatio;
  // A rectangle's shear peaks at mid-depth, 1.5 times the average.
  const shearMpa = (1.5 * shearKn * 1000) / (i.widthMm * i.depthMm);
  const vAllow = i.allowableShearMpa ?? 0;
  const shearShare = vAllow > 0 ? shearMpa / vAllow : null;
  return {
    momentKnm,
    shearKn,
    stressMpa,
    stressShare: stressMpa / i.allowableMpa,
    shearMpa,
    shearShare,
    deflectionMm,
    deflectionLimitMm,
    ok:
      stressMpa <= i.allowableMpa &&
      deflectionMm <= deflectionLimitMm &&
      (shearShare === null || shearShare <= 1),
  };
}

// ---------------------------------------------------------------- weld --

export interface WeldInputs {
  /** Leg length of the fillet, mm. */
  readonly legMm: number;
  /** Length of weld that carries the load, mm. */
  readonly lengthMm: number;
  /** Ultimate strength of the weaker part, N/mm² (e.g. 360 for S235). */
  readonly fuMpa: number;
  /** Correlation factor βw for the steel (EN 1993-1-8 table 4.1). */
  readonly betaW: number;
  /** Partial factor γM2 (EN 1993-1-8; 1.25 is the recommended value). */
  readonly gammaM2: number;
}

export interface WeldResult {
  /** Throat thickness, mm. */
  readonly throatMm: number;
  /** Design shear strength of the weld, N/mm². */
  readonly strengthMpa: number;
  /** Design resistance of this length of weld, kN. */
  readonly resistanceKn: number;
  /** Shortest weld that may carry load: the larger of 30 mm and 6 throats. */
  readonly minLengthMm: number;
  readonly problems: readonly WeldProblem[];
}

/**
 * EN 1993-1-8 §4.5: a throat under 3 mm, or a weld shorter than 30 mm or
 * six throats, must not be counted as carrying load.
 */
export type WeldProblem = 'thin-throat' | 'too-short';

/**
 * EN 1993-1-8's simplified method for a fillet weld: throat a = 0.707 ×
 * leg, strength fu / (√3 · βw · γM2), times throat and length. The
 * values come from the screen, with their source.
 */
export function filletWeld(i: WeldInputs): WeldResult | null {
  if (
    [i.legMm, i.lengthMm, i.fuMpa, i.betaW, i.gammaM2].some((v) => !(v > 0))
  ) {
    return null;
  }
  const throatMm = i.legMm * Math.SQRT1_2;
  const strengthMpa = i.fuMpa / (Math.sqrt(3) * i.betaW * i.gammaM2);
  const minLengthMm = Math.max(30, 6 * throatMm);
  const problems: WeldProblem[] = [];
  if (throatMm < 3) problems.push('thin-throat');
  if (i.lengthMm < minLengthMm) problems.push('too-short');
  return {
    throatMm,
    strengthMpa,
    resistanceKn: (throatMm * i.lengthMm * strengthMpa) / 1000,
    minLengthMm,
    problems,
  };
}

// ------------------------------------------------------- ground anchor --

export interface GroundAnchorInputs {
  /** The cable's pull on the anchor, kN (from the cable calculator). */
  readonly forceKn: number;
  /** The cable's angle above the horizontal where it leaves the anchor, °. */
  readonly angleDeg: number;
  /** The concrete block, m: along the cable, across it, and its height. */
  readonly lengthM: number;
  readonly widthM: number;
  readonly heightM: number;
  /** Soil over the block's top, m; 0 for a block on the surface. */
  readonly coverM: number;
  /** The concrete's unit weight, kN/m³. */
  readonly concreteKnM3: number;
  /** The soil's unit weight, kN/m³; needed only with a cover. */
  readonly soilKnM3: number;
  /** The friction factor between the block and the ground under it. */
  readonly friction: number;
  /** The safety factor wanted against lifting and against sliding. */
  readonly factor: number;
}

export interface GroundAnchorResult {
  /** What the cable lifts, kN: F · sin α. */
  readonly upliftKn: number;
  /** What the cable drags along the ground, kN: F · cos α. */
  readonly slideKn: number;
  readonly blockM3: number;
  readonly blockKn: number;
  /** The soil straight over the block, kN. */
  readonly soilKn: number;
  /** Everything holding it down, kN. */
  readonly weightKn: number;
  /** Weight over uplift; null when the cable doesn't lift. */
  readonly upliftFactor: number | null;
  /** Friction against the drag; null when the cable doesn't drag. */
  readonly slideFactor: number | null;
  /** The weight the wanted factor needs, kN, and that much concrete, m³. */
  readonly neededKn: number;
  readonly neededM3: number;
  readonly ok: boolean;
}

/**
 * A deadman: a concrete block, on the ground or buried, that a cable pulls
 * up and along. It holds while its weight (and the soil straight over it)
 * outweighs the lift, and while the friction under it, on what is left of
 * its weight, outweighs the drag; each by the owner's factor. The soil in
 * front of a buried block also pushes back, but that is left out (it is
 * on the safe side). Overturning, the soil's bearing and the eye's
 * fixing in the concrete aren't checked: those are the engineer's.
 */
export function groundAnchor(i: GroundAnchorInputs): GroundAnchorResult | null {
  const positive = [
    i.forceKn,
    i.lengthM,
    i.widthM,
    i.heightM,
    i.concreteKnM3,
    i.friction,
  ];
  if (positive.some((v) => !(v > 0))) return null;
  if (!(i.angleDeg >= 0 && i.angleDeg <= 90)) return null;
  if (!(i.factor >= 1) || !(i.coverM >= 0) || !(i.soilKnM3 >= 0)) return null;
  if (i.coverM > 0 && !(i.soilKnM3 > 0)) return null;
  const a = (i.angleDeg * Math.PI) / 180;
  const upliftKn = i.forceKn * Math.sin(a);
  const slideKn = i.angleDeg === 90 ? 0 : i.forceKn * Math.cos(a);
  const area = i.lengthM * i.widthM;
  const blockM3 = area * i.heightM;
  const blockKn = blockM3 * i.concreteKnM3;
  const soilKn = area * i.coverM * i.soilKnM3;
  const weightKn = blockKn + soilKn;
  const upliftFactor = upliftKn > 1e-9 ? weightKn / upliftKn : null;
  const slideFactor =
    slideKn > 1e-9
      ? (i.friction * Math.max(0, weightKn - upliftKn)) / slideKn
      : null;
  const neededKn = Math.max(
    i.factor * upliftKn,
    upliftKn + (i.factor * slideKn) / i.friction,
  );
  const neededM3 = Math.max(0, neededKn - soilKn) / i.concreteKnM3;
  const ok =
    (upliftFactor ?? Infinity) >= i.factor &&
    (slideFactor ?? Infinity) >= i.factor;
  return {
    upliftKn,
    slideKn,
    blockM3,
    blockKn,
    soilKn,
    weightKn,
    upliftFactor,
    slideFactor,
    neededKn,
    neededM3,
    ok,
  };
}

// ------------------------------------------------------------ concrete --

export type FootingShape = 'round' | 'square';

export interface ConcreteInputs {
  readonly shape: FootingShape;
  readonly count: number;
  /** Diameter of a round footing, or side of a square one, m. */
  readonly sizeM: number;
  readonly depthM: number;
  /** Mix by volume, cement : sand : gravel. */
  readonly cement: number;
  readonly sand: number;
  readonly gravel: number;
  readonly waterCementRatio: number;
  readonly bagKg: number;
  /** Extra for spills and uneven holes, %. */
  readonly extraPercent: number;
  /** Water in the sand, % of its dry weight (Tests). Absent: dry sand. */
  readonly sandMoisturePercent?: number;
}

export interface ConcreteResult {
  readonly wetM3: number;
  readonly cementKg: number;
  readonly bags: number;
  readonly sandM3: number;
  readonly gravelM3: number;
  /** Water for the cement's ratio, L. */
  readonly waterL: number;
  /** What the damp sand already brings, L. */
  readonly sandWaterL: number;
  /** What to pour in: the ratio's water less the sand's, L. */
  readonly addWaterL: number;
}

/** Dry materials take about this much more room than the wet concrete. */
export const DRY_VOLUME_FACTOR = 1.54;
/** Bulk density of cement, kg/m³. */
export const CEMENT_KG_PER_M3 = 1440;

export function concrete(i: ConcreteInputs): ConcreteResult | null {
  if (
    ![i.count, i.sizeM, i.depthM, i.cement, i.bagKg].every((v) => v > 0) ||
    i.sand < 0 ||
    i.gravel < 0 ||
    i.waterCementRatio <= 0 ||
    i.extraPercent < 0
  ) {
    return null;
  }
  const one =
    i.shape === 'round'
      ? (Math.PI * i.sizeM ** 2 * i.depthM) / 4
      : i.sizeM ** 2 * i.depthM;
  const wetM3 = one * i.count * (1 + i.extraPercent / 100);
  const dry = wetM3 * DRY_VOLUME_FACTOR;
  const parts = i.cement + i.sand + i.gravel;
  const cementKg = ((dry * i.cement) / parts) * CEMENT_KG_PER_M3;
  const sandM3 = (dry * i.sand) / parts;
  const waterL = cementKg * i.waterCementRatio;
  const sandWaterL = waterInSand(sandM3, i.sandMoisturePercent ?? 0);
  return {
    wetM3,
    cementKg,
    bags: Math.ceil(cementKg / i.bagKg),
    sandM3,
    gravelM3: (dry * i.gravel) / parts,
    waterL,
    sandWaterL,
    addWaterL: Math.max(0, waterL - sandWaterL),
  };
}

// ------------------------------------------------------------- cut list --

export interface CutPiece {
  readonly lengthMm: number;
  readonly count: number;
  readonly label: string;
}

export interface CutBar {
  readonly cuts: readonly { lengthMm: number; label: string }[];
  readonly offcutMm: number;
}

export interface CutPlan {
  readonly bars: readonly CutBar[];
  readonly wasteMm: number;
  /** Pieces longer than a stock length: they can't be cut from one. */
  readonly tooLong: readonly CutPiece[];
}

/**
 * First fit, longest pieces first: within a bar or two of the best plan
 * for site work, and the same answer every time.
 */
export function cutList(
  stockMm: number,
  kerfMm: number,
  pieces: readonly CutPiece[],
): CutPlan | null {
  if (!(stockMm > 0) || kerfMm < 0) return null;
  const tooLong = pieces.filter((p) => p.lengthMm > stockMm);
  const all = pieces
    .filter((p) => p.lengthMm > 0 && p.lengthMm <= stockMm)
    .flatMap((p) =>
      Array.from({ length: Math.max(0, Math.floor(p.count)) }, () => ({
        lengthMm: p.lengthMm,
        label: p.label,
      })),
    )
    .sort((a, b) => b.lengthMm - a.lengthMm);
  const bars: { cuts: { lengthMm: number; label: string }[]; left: number }[] =
    [];
  for (const piece of all) {
    const bar = bars.find(
      (b) => b.left >= piece.lengthMm + (b.cuts.length > 0 ? kerfMm : 0),
    );
    if (bar) {
      bar.left -= piece.lengthMm + (bar.cuts.length > 0 ? kerfMm : 0);
      bar.cuts.push(piece);
    } else {
      bars.push({ cuts: [piece], left: stockMm - piece.lengthMm });
    }
  }
  return {
    // Freeing the last piece from the offcut takes one more saw cut.
    bars: bars.map((b) => ({ cuts: b.cuts, offcutMm: offcut(b.left, kerfMm) })),
    wasteMm: bars.reduce((s, b) => s + b.left, 0),
    tooLong,
  };
}

function offcut(left: number, kerfMm: number): number {
  return left > kerfMm ? left - kerfMm : 0;
}

// ---------------------------------------------------------------- units --

export type UnitKind = 'force' | 'length' | 'torque' | 'speed' | 'mass';

export interface UnitDef {
  readonly id: string;
  readonly kind: UnitKind;
  /** How many of the kind's base unit one of these is. */
  readonly toBase: number;
}

const G = 9.80665;

/** Base units: N, m, N·m, m/s, kg. */
export const UNITS: readonly UnitDef[] = [
  { id: 'kN', kind: 'force', toBase: 1000 },
  { id: 'daN', kind: 'force', toBase: 10 },
  { id: 'N', kind: 'force', toBase: 1 },
  { id: 'kgf', kind: 'force', toBase: G },
  { id: 'tf', kind: 'force', toBase: 1000 * G },
  { id: 'lbf', kind: 'force', toBase: 4.4482216152605 },
  { id: 'm', kind: 'length', toBase: 1 },
  { id: 'cm', kind: 'length', toBase: 0.01 },
  { id: 'mm', kind: 'length', toBase: 0.001 },
  { id: 'in', kind: 'length', toBase: 0.0254 },
  { id: 'ft', kind: 'length', toBase: 0.3048 },
  { id: 'N·m', kind: 'torque', toBase: 1 },
  { id: 'kgf·m', kind: 'torque', toBase: G },
  { id: 'ft·lbf', kind: 'torque', toBase: 1.3558179483314 },
  { id: 'km/h', kind: 'speed', toBase: 1 / 3.6 },
  { id: 'm/s', kind: 'speed', toBase: 1 },
  { id: 'kn', kind: 'speed', toBase: 1852 / 3600 },
  { id: 'kg', kind: 'mass', toBase: 1 },
  { id: 't', kind: 'mass', toBase: 1000 },
  { id: 'lb', kind: 'mass', toBase: 0.45359237 },
];

export function convert(
  value: number,
  from: string,
  to: string,
): number | null {
  const a = UNITS.find((u) => u.id === from);
  const b = UNITS.find((u) => u.id === to);
  if (!a || !b || a.kind !== b.kind) return null;
  return (value * a.toBase) / b.toBase;
}
