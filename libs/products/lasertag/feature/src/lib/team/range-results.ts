import { kept } from './kept';

/** One count on "Gear test": so many hits of so many shots, so far away. */
export interface RangeResult {
  readonly metres: number;
  readonly shots: number;
  readonly hits: number;
}

function readResults(stored: unknown): readonly RangeResult[] {
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (r): r is RangeResult =>
      [r?.metres, r?.shots, r?.hits].every((n) => Number.isFinite(n)) &&
      r.shots > 0,
  );
}

/** The range someone measured, kept on this device. */
export const keptRange = () => kept('range', readResults);

/** From here on a shot is worth relying on. */
const GOOD_SHARE = 0.9;

/** The furthest distance where nearly every shot counted, or null. */
export function goodRange(results: readonly RangeResult[]): number | null {
  const good = results
    .filter((r) => r.hits / r.shots >= GOOD_SHARE)
    .map((r) => r.metres);
  return good.length > 0 ? Math.max(...good) : null;
}
