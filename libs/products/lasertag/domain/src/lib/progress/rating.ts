import { ordinal, rate, rating } from 'openskill';
import type { ModeId, TeamId } from '../match/log';
import type { ProgressEntry } from './progression';

/**
 * Skill ratings with OpenSkill (MIT), the open TrueSkill-like model: team
 * matches rate red against blue; free-for-all and infection rate everyone
 * by placement. Ratings are kept per family, because winning with a team
 * and winning alone are different skills.
 */
export type RatingFamily = 'team' | 'solo';

export function familyOf(mode: ModeId): RatingFamily {
  return mode === 'team-deathmatch' ? 'team' : 'solo';
}

export interface Skill {
  readonly mu: number;
  readonly sigma: number;
}

export const NEW_SKILL: Skill = rating();

/** One number to show and to sort by: cautious while the model is unsure. */
export function skillPoints(skill: Skill): number {
  return Math.round(Math.max(0, ordinal(skill)) * 40);
}

export interface RatedSlot {
  readonly key: string;
  readonly team: TeamId;
  readonly placement: number;
  readonly skill: Skill;
}

/** Everyone's skill after a match; slots without a key (bots) count but aren't returned. */
export function rateMatch(
  mode: ModeId,
  winner: string,
  slots: readonly RatedSlot[],
): Map<string, Skill> {
  const after = new Map<string, Skill>();
  if (slots.length < 2) return after;
  if (familyOf(mode) === 'team') {
    const red = slots.filter((s) => s.team === 'red');
    const blue = slots.filter((s) => s.team === 'blue');
    if (red.length === 0 || blue.length === 0) return after;
    const rank =
      winner === 'red' ? [1, 2] : winner === 'blue' ? [2, 1] : [1, 1];
    const [r, b] = rate([red.map((s) => s.skill), blue.map((s) => s.skill)], {
      rank,
    });
    red.forEach((s, i) => after.set(s.key, r[i]));
    blue.forEach((s, i) => after.set(s.key, b[i]));
  } else {
    const rated = rate(
      slots.map((s) => [s.skill]),
      { rank: slots.map((s) => s.placement) },
    );
    slots.forEach((s, i) => after.set(s.key, rated[i][0]));
  }
  return after;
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
