import type { PlayerCard, RatingFamily } from './player-card';
import type { Progression } from './progression';
import type { LimitedBadge } from '../booking/themes';
import type { Season } from './calendar';

/** Friends and clan boards rank the caller among people they know. */
export type BoardScope = 'venue' | 'country' | 'friends' | 'clan';
export type BoardPeriod = 'week' | 'season' | 'all';

export const BOARD_SCOPES: readonly BoardScope[] = [
  'venue',
  'country',
  'friends',
  'clan',
];
export const BOARD_PERIODS: readonly BoardPeriod[] = ['week', 'season', 'all'];

/** What `/v1/me/progress` answers. */
export interface ProgressView extends Progression {
  readonly card: PlayerCard;
  readonly skill: Readonly<Record<RatingFamily, number>>;
  readonly season: Season;
  /** Badges a game during a theme earned, once per theme and year. */
  readonly limited: readonly LimitedBadge[];
}

export interface BoardRow {
  readonly rank: number;
  /** `@handle`: leaderboards never show a display name. */
  readonly name: string;
  readonly games: number;
  readonly wins: number;
  readonly tags: number;
  readonly score: number;
  readonly you: boolean;
}

export interface BoardView {
  readonly scope: BoardScope;
  readonly period: BoardPeriod;
  readonly since: string | null;
  readonly rows: readonly BoardRow[];
  /** The caller's own row when they are outside the top. */
  readonly yours: BoardRow | null;
}

/** For balanced teams at the counter. */
export interface RosterSkill {
  readonly checkInId: string;
  readonly points: number;
}
