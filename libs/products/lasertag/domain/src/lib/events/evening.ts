/**
 * Does an evening pay? The sums behind the question, on numbers someone
 * typed: the app has none of its own and never sends these anywhere.
 */
export const EVENING_COSTS = [
  'place',
  'people',
  'transport',
  'power',
  'other',
] as const;
export type EveningCost = (typeof EVENING_COSTS)[number];

/** Everything in the venue's money, as typed; what is missing counts as 0. */
export interface EveningNumbers extends Readonly<
  Partial<Record<EveningCost, number>>
> {
  /** What a player pays. */
  readonly price?: number;
  readonly players?: number;
  /** What each player costs: water, a prize. */
  readonly each?: number;
  /** The part of every ticket the place keeps, in percent. */
  readonly share?: number;
  /** Already spent: the kits, the papers, an arena. */
  readonly spent?: number;
}

export interface EveningSum {
  readonly cost: number;
  readonly income: number;
  /** What is left; below zero, what is missing. */
  readonly left: number;
  /** Players from whom it pays for itself; null when no number does. */
  readonly even: number | null;
  /** Evenings like this one until what was spent is back; null: never. */
  readonly back: number | null;
}

/** Rounds up, but not because 0.1 + 0.2 isn't quite 0.3. */
const up = (n: number) => Math.ceil(n - 1e-9);

/** The sum, or null until there is a price and a number of players. */
export function eveningSum(numbers: EveningNumbers): EveningSum | null {
  const { price, players, each = 0, share = 0, spent = 0 } = numbers;
  if (price === undefined || players === undefined) return null;
  const fixed = EVENING_COSTS.reduce((sum, id) => sum + (numbers[id] ?? 0), 0);
  /** What one player costs, the place's part included. */
  const perPlayer = each + (price * Math.min(share, 100)) / 100;
  const margin = price - perPlayer;
  const left = margin * players - fixed;
  return {
    cost: fixed + perPlayer * players,
    income: price * players,
    left,
    even: margin > 0 ? Math.max(1, up(fixed / margin)) : null,
    back: spent > 0 && left > 0 ? up(spent / left) : null,
  };
}
