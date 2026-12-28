import type { ArenaPlan } from '../arena/plan';
import type { WeaponId } from './weapons';

/**
 * A match's log: the source of truth (ADR-0033). Gear and the simulator
 * write the same events, so nothing above the venue hub changes when real
 * blasters arrive. Events are compact arrays, slots are indexes into
 * `slots`, times are milliseconds from the start and positions decimetres,
 * so a 20-player match stays near a megabyte.
 */
export type ModeId = 'team-deathmatch' | 'free-for-all' | 'infection';
export const MODES: readonly ModeId[] = [
  'team-deathmatch',
  'free-for-all',
  'infection',
];

export type TeamId = 'red' | 'blue' | 'solo' | 'human' | 'infected';

export type HitZone = 'head' | 'front' | 'back' | 'shoulder';
export const HIT_ZONES: readonly HitZone[] = [
  'head',
  'front',
  'back',
  'shoulder',
];

export interface Slot {
  readonly team: TeamId;
  readonly weapon: WeaponId;
  /** The vest the slot wore; null for a bot. */
  readonly gearId: string | null;
  /** How the hub names the slot: a handle, a nickname or "Bot 3". */
  readonly label: string;
}

export type MatchEvent =
  /** A shot fired. */
  | readonly ['s', number, number]
  /** A hit: shooter, victim, zone index (HIT_ZONES), damage. */
  | readonly ['h', number, number, number, number, number]
  /** A tag (a kill): shooter, victim, the slots who assisted. */
  | readonly ['k', number, number, number, readonly number[]]
  /** Back in the game. */
  | readonly ['r', number, number]
  /** Infected: the slot, and who did it (-1: patient zero). */
  | readonly ['i', number, number, number]
  /** Where a slot is, in decimetres. */
  | readonly ['p', number, number, number, number]
  /** The end, and who won. */
  | readonly ['e', number, string];

export interface MatchLog {
  readonly v: 1;
  readonly mode: ModeId;
  /** Planned length; the match can end early (Infection). */
  readonly durationS: number;
  readonly seed: number;
  readonly simulated: boolean;
  readonly arena: {
    readonly widthM: number;
    readonly lengthM: number;
    readonly measured: boolean;
    /** The removable arena's drawing that day; none in the warehouse. */
    readonly plan?: ArenaPlan | null | undefined;
  };
  readonly slots: readonly Slot[];
  readonly events: readonly MatchEvent[];
}

export const MATCH_LIMITS = {
  slots: 40,
  minDurationS: 60,
  maxDurationS: 3600,
  /** The raw log a hub may store, in bytes. */
  logBytes: 4 * 1024 * 1024,
  /** The summary upload, in bytes. */
  uploadBytes: 512 * 1024,
} as const;
