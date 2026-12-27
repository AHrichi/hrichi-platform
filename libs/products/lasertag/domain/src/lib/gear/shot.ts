import type { WeaponId } from '../match/weapons';

/**
 * One shot as infrared light. The blaster flashes 16 bits on a 38 kHz
 * carrier; a vest's receiver gives them back as pulses. Durations follow the
 * TSOP48xx data sheet (Vishay 82459, rev. 2.4): a burst of 10 to 72 carrier
 * cycles, then a gap of at least 10 cycles. The header is 68 cycles, a one
 * is 46, a zero is 23, and every gap is 23.
 *
 * `libs/products/lasertag/domain/gear/barq_shared.h` holds the same numbers for the
 * firmware; a test keeps the two equal.
 */
export const IR = {
  carrierHz: 38_000,
  headerUs: 1800,
  zeroUs: 600,
  oneUs: 1200,
  gapUs: 600,
  bits: 16,
  /** A pulse may be this much off and still be read. */
  toleranceUs: 250,
} as const;

/** The order weapons are numbered in, on the air and in the firmware. */
export const GEAR_WEAPONS: readonly WeaponId[] = [
  'rifle',
  'pistol',
  'smg',
  'shotgun',
  'sniper',
  'claw',
];

/** Gear units run from 1 to 99, the number on the label (`V-07`, `B-07`). */
export const MAX_UNIT = 99;

export interface Shot {
  /** The blaster's number. */
  readonly unit: number;
  readonly weapon: WeaponId;
  /** 0 to 3, one more each shot: tells two shots apart. */
  readonly seq: number;
}

/** CRC-4 (x⁴ + x + 1) over the twelve data bits. */
export function crc4(data12: number): number {
  let crc = 0;
  for (let bit = 11; bit >= 0; bit--) {
    const top = ((crc >> 3) & 1) ^ ((data12 >> bit) & 1);
    crc = (crc << 1) & 0xf;
    if (top) crc ^= 0x3;
  }
  return crc;
}

/** The 16 bits: unit (7), weapon (3), shot number (2), check (4). */
export function encodeShot(shot: Shot): number {
  const weapon = GEAR_WEAPONS.indexOf(shot.weapon);
  if (shot.unit < 1 || shot.unit > MAX_UNIT || weapon < 0) {
    throw new RangeError('Not a shot');
  }
  const data = (shot.unit << 5) | (weapon << 2) | (shot.seq & 3);
  return (data << 4) | crc4(data);
}

/** The shot in 16 bits, or null when they were damaged on the way. */
export function decodeShot(word: number): Shot | null {
  const data = (word >> 4) & 0xfff;
  if (crc4(data) !== (word & 0xf)) return null;
  const unit = data >> 5;
  const weapon = GEAR_WEAPONS[(data >> 2) & 7];
  return unit >= 1 && unit <= MAX_UNIT && weapon
    ? { unit, weapon, seq: data & 3 }
    : null;
}

/** Light on, light off, light on… in microseconds, starting with light. */
export function shotPulses(word: number): number[] {
  const pulses: number[] = [IR.headerUs, IR.gapUs];
  for (let bit = IR.bits - 1; bit >= 0; bit--) {
    pulses.push((word >> bit) & 1 ? IR.oneUs : IR.zeroUs, IR.gapUs);
  }
  // Nothing follows the last pulse: its gap is the silence.
  return pulses.slice(0, -1);
}

/** What a receiver saw, read back into 16 bits; null if it isn't a shot. */
export function readPulses(pulses: readonly number[]): number | null {
  const near = (us: number, wanted: number) =>
    Math.abs(us - wanted) <= IR.toleranceUs;
  if (pulses.length < 2 * IR.bits + 1) return null;
  if (!near(pulses[0], IR.headerUs)) return null;
  let word = 0;
  for (let i = 0; i < IR.bits; i++) {
    if (!near(pulses[1 + 2 * i], IR.gapUs)) return null;
    const mark = pulses[2 + 2 * i];
    if (near(mark, IR.oneUs)) word = (word << 1) | 1;
    else if (near(mark, IR.zeroUs)) word <<= 1;
    else return null;
  }
  return word;
}
