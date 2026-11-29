/**
 * Weapon profiles. On real gear a weapon is two halves: this profile, sent
 * to the blaster for the match, and the hardware (IR power for range, the
 * lens for precision). Unlocks are sidegrades: a sniper trades fire rate for
 * range, so the starter rifle is never outgunned. Weapons are never sold.
 */
export type WeaponId =
  'pistol' | 'smg' | 'rifle' | 'sniper' | 'shotgun' | 'claw';

export interface Weapon {
  readonly id: WeaponId;
  /** Damage per hit, out of 100 health. */
  readonly damage: number;
  readonly fireRateRpm: number;
  readonly magazine: number;
  readonly reloadMs: number;
  /** Beyond this the beam doesn't register: IR power and receivers. */
  readonly rangeM: number;
  /** Beam spread: wide is easy at close range, narrow reaches far. */
  readonly spreadDeg: number;
  /** The player level that unlocks it (P3); 0: only in a mode. */
  readonly unlockLevel: number;
}

export const WEAPONS: Readonly<Record<WeaponId, Weapon>> = {
  rifle: {
    id: 'rifle',
    damage: 25,
    fireRateRpm: 300,
    magazine: 20,
    reloadMs: 2200,
    rangeM: 30,
    spreadDeg: 2,
    unlockLevel: 1,
  },
  pistol: {
    id: 'pistol',
    damage: 20,
    fireRateRpm: 180,
    magazine: 12,
    reloadMs: 1500,
    rangeM: 15,
    spreadDeg: 4,
    unlockLevel: 1,
  },
  smg: {
    id: 'smg',
    damage: 12,
    fireRateRpm: 600,
    magazine: 30,
    reloadMs: 2000,
    rangeM: 18,
    spreadDeg: 6,
    unlockLevel: 5,
  },
  shotgun: {
    id: 'shotgun',
    damage: 50,
    fireRateRpm: 60,
    magazine: 6,
    reloadMs: 2500,
    rangeM: 8,
    spreadDeg: 15,
    unlockLevel: 8,
  },
  sniper: {
    id: 'sniper',
    damage: 60,
    fireRateRpm: 40,
    magazine: 5,
    reloadMs: 3000,
    rangeM: 50,
    spreadDeg: 0.5,
    unlockLevel: 10,
  },
  // The infected's touch in Infection: one hit, arm's length.
  claw: {
    id: 'claw',
    damage: 100,
    fireRateRpm: 60,
    magazine: 999,
    reloadMs: 0,
    rangeM: 2.5,
    spreadDeg: 30,
    unlockLevel: 0,
  },
};

/** Weapons a player can carry into a match (not the claw). */
export const PLAYABLE_WEAPONS: readonly WeaponId[] = [
  'rifle',
  'pistol',
  'smg',
  'shotgun',
  'sniper',
];

/** Half the width of a vest's sensor area, in metres. */
const TARGET_RADIUS_M = 0.25;

/**
 * The chance one shot registers, a gameplay model rather than physics: the
 * beam widens with spread, aim gets harder with distance, nothing counts
 * past the weapon's range, and a moving target is harder to hit.
 */
export function hitChance(
  weapon: Weapon,
  distanceM: number,
  targetMoving: boolean,
): number {
  if (distanceM > weapon.rangeM || distanceM < 0) return 0;
  const beam = Math.tan(((weapon.spreadDeg / 2) * Math.PI) / 180) * distanceM;
  const aimError = 0.08 * distanceM;
  const geometric =
    (TARGET_RADIUS_M + beam) / (TARGET_RADIUS_M + beam + aimError);
  const falloff = 1 - (distanceM / weapon.rangeM) ** 4;
  const moving = targetMoving ? 0.75 : 1;
  return Math.max(0, Math.min(0.95, geometric * falloff * moving));
}
