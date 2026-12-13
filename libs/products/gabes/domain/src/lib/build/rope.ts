/**
 * A steel wire rope's weight from its construction and diameter: the
 * nominal length mass factor W of EN 12385-4, mass = W · d² kg per 100 m.
 * An ESTIMATE, good to a few per cent: the reel's datasheet wins. Weight
 * only: a rope's breaking load always comes from its datasheet.
 */
export type RopeConstruction =
  '6x19-fc' | '6x19-iwrc' | '6x36-fc' | '6x36-iwrc' | '7x19' | '1x19';

export interface RopeType {
  readonly id: RopeConstruction;
  /** As printed on reels and datasheets. */
  readonly name: string;
  /** kg per 100 m per mm² of diameter squared. */
  readonly massFactor: number;
}

export const ROPE_TYPES: readonly RopeType[] = [
  { id: '6x19-fc', name: '6×19 FC', massFactor: 0.359 },
  { id: '6x19-iwrc', name: '6×19 IWRC', massFactor: 0.4 },
  { id: '6x36-fc', name: '6×36 FC', massFactor: 0.367 },
  { id: '6x36-iwrc', name: '6×36 IWRC', massFactor: 0.404 },
  { id: '7x19', name: '7×19', massFactor: 0.41 },
  { id: '1x19', name: '1×19', massFactor: 0.5 },
];

/** Diameters a rope estimate is offered for, mm. */
export const ROPE_DIAMETER = { min: 3, max: 40 } as const;

/** Estimated weight, kg/m; null outside the diameters it is meant for. */
export function ropeWeightKgPerM(
  construction: RopeConstruction,
  diameterMm: number,
): number | null {
  const type = ROPE_TYPES.find((t) => t.id === construction);
  if (
    !type ||
    !(diameterMm >= ROPE_DIAMETER.min && diameterMm <= ROPE_DIAMETER.max)
  ) {
    return null;
  }
  return (type.massFactor * diameterMm ** 2) / 100;
}

/**
 * The construction a reel's text names ("6×36 IWRC", "6x19", "7 x 19"),
 * or null. A 6-strand rope with no core named is taken as fibre core,
 * the lighter one, only when the text says so; otherwise null.
 */
export function ropeConstructionOf(text: string): RopeConstruction | null {
  const t = text.toLowerCase().replace(/\s+/g, '').replace(/[×*]/g, 'x');
  const steelCore = /iwrc|iws|âmemétal|ame métal/.test(t);
  const fibreCore = /fc|fibre|fiber|textile/.test(t);
  if (t.includes('1x19')) return '1x19';
  if (t.includes('7x19')) return '7x19';
  for (const n of ['19', '36'] as const) {
    if (t.includes(`6x${n}`)) {
      if (steelCore) return `6x${n}-iwrc`;
      if (fibreCore) return `6x${n}-fc`;
      return null;
    }
  }
  return null;
}
