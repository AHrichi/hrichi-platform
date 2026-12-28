import { ordinal, rate, rating } from 'openskill';
import type { ModeId, TeamId } from '../match/log';
import { familyOf } from './player-card';

/**
 * Skill ratings with OpenSkill (MIT), the open TrueSkill-like model: team
 * matches rate red against blue; free-for-all and infection rate everyone
 * by placement.
 */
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
