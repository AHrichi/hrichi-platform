import type { ModeId } from '../match/log';
import type { ProgressEntry } from './progression';

/**
 * Ratings are kept per family, because winning with a team and winning alone
 * are different skills.
 */
export type RatingFamily = 'team' | 'solo';

export function familyOf(mode: ModeId): RatingFamily {
  return mode === 'team-deathmatch' ? 'team' : 'solo';
}

/**
 * Fair teams: everyone sorted by skill, then dealt like a snake draft
 * (red, blue, blue, red, red…), so neither side gets the two best.
 */
export function balanceTeams<T extends { readonly points: number }>(
  players: readonly T[],
): ('red' | 'blue')[] {
  const order = players
    .map((p, i) => ({ i, points: p.points }))
    .sort((a, b) => b.points - a.points || a.i - b.i);
  const teams: ('red' | 'blue')[] = players.map(() => 'red');
  order.forEach(({ i }, rank) => {
    teams[i] = rank % 4 === 0 || rank % 4 === 3 ? 'red' : 'blue';
  });
  return teams;
}

/** The player card: five attributes from 0 to 99, and their average. */
export interface PlayerCard {
  readonly overall: number;
  readonly accuracy: number;
  readonly survival: number;
  readonly teamwork: number;
  readonly aggression: number;
  readonly objective: number;
}

const clamp99 = (value: number) => Math.max(0, Math.min(99, Math.round(value)));

export function playerCard(entries: readonly ProgressEntry[]): PlayerCard {
  if (entries.length === 0) {
    return {
      overall: 0,
      accuracy: 0,
      survival: 0,
      teamwork: 0,
      aggression: 0,
      objective: 0,
    };
  }
  const sum = (pick: (e: ProgressEntry) => number) =>
    entries.reduce((t, e) => t + pick(e), 0);
  const shots = sum((e) => e.stats.shots);
  const minutes = Math.max(1, sum((e) => e.durationS) / 60);
  const accuracy = clamp99(
    shots === 0 ? 0 : (sum((e) => e.stats.hits) / shots) * 140,
  );
  const survival = clamp99(
    (sum((e) => e.stats.timeAliveS) /
      Math.max(
        1,
        sum((e) => e.durationS),
      )) *
      110,
  );
  const teamwork = clamp99((sum((e) => e.stats.assists) / entries.length) * 15);
  const aggression = clamp99((sum((e) => e.stats.tags) / minutes) * 60);
  const objective = clamp99(
    (entries.filter((e) => e.won).length / entries.length) * 80 +
      (sum((e) => e.stats.infections) / entries.length) * 10,
  );
  const overall = clamp99(
    (accuracy + survival + teamwork + aggression + objective) / 5,
  );
  return { overall, accuracy, survival, teamwork, aggression, objective };
}
