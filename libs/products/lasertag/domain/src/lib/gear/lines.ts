import { HIT_ZONES, type HitZone, type TeamId } from '../match/log';
import type { WeaponId } from '../match/weapons';
import { GEAR_WEAPONS, MAX_UNIT } from './shot';

/**
 * What the gateway and the app say over USB: one line of text per message,
 * `$TYPE,field,field*HH`, where HH is the XOR of what is between `$` and
 * `*`. Text, so a person can read it in any serial monitor.
 *
 * The gear reports; the app decides. A vest says who hit it and where, and
 * the app answers whether that player is out. So a rule changes in the app,
 * not in forty devices.
 */
export type UnitKind = 'blaster' | 'vest';
export type UnitState = 'ready' | 'out' | 'locked';

/** From the gear to the app. */
export type GearReport =
  /** The gateway is awake and speaks this version. */
  | { readonly type: 'gateway'; readonly version: number }
  /** A unit switched on. */
  | { readonly type: 'hello'; readonly kind: UnitKind; readonly unit: number }
  /** Every two seconds from each unit. */
  | {
      readonly type: 'beat';
      readonly kind: UnitKind;
      readonly unit: number;
      readonly battery: number;
    }
  | {
      readonly type: 'shot';
      readonly unit: number;
      readonly weapon: WeaponId;
      readonly seq: number;
    }
  | {
      readonly type: 'hit';
      /** The vest that was hit. */
      readonly unit: number;
      readonly shooter: number;
      readonly weapon: WeaponId;
      readonly zone: HitZone;
      readonly seq: number;
    };

/** From the app to the gear. */
export type GearOrder =
  /** A match runs, or not: blasters fire only while one does. */
  | { readonly type: 'match'; readonly on: boolean }
  /** What one player's vest and blaster are now. */
  | {
      readonly type: 'set';
      readonly unit: number;
      readonly team: TeamId;
      readonly weapon: WeaponId;
      readonly state: UnitState;
    }
  /** Light, sound and buzz once, to find or test a unit. */
  | { readonly type: 'test'; readonly kind: UnitKind; readonly unit: number };

export const LINE_VERSION = 1;
/** The order teams and states are numbered in, as in the firmware. */
export const GEAR_TEAMS: readonly TeamId[] = [
  'solo',
  'red',
  'blue',
  'human',
  'infected',
];
export const UNIT_STATES: readonly UnitState[] = ['ready', 'out', 'locked'];

const LINE_MAX = 64;
const KIND = { blaster: 'B', vest: 'V' } as const;
const kindOf = (letter: string): UnitKind | null =>
  letter === 'B' ? 'blaster' : letter === 'V' ? 'vest' : null;

export function lineChecksum(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum ^= body.charCodeAt(i);
  return sum.toString(16).toUpperCase().padStart(2, '0');
}

const line = (...fields: readonly (string | number)[]) => {
  const body = fields.join(',');
  return `$${body}*${lineChecksum(body)}`;
};

export function reportLine(r: GearReport): string {
  switch (r.type) {
    case 'gateway':
      return line('GWY', r.version);
    case 'hello':
      return line('HEL', KIND[r.kind], r.unit);
    case 'beat':
      return line('BEA', KIND[r.kind], r.unit, r.battery);
    case 'shot':
      return line('SHT', r.unit, GEAR_WEAPONS.indexOf(r.weapon), r.seq);
    case 'hit':
      return line(
        'HIT',
        r.unit,
        r.shooter,
        GEAR_WEAPONS.indexOf(r.weapon),
        HIT_ZONES.indexOf(r.zone),
        r.seq,
      );
  }
}

export function orderLine(o: GearOrder): string {
  switch (o.type) {
    case 'match':
      return line('MAT', o.on ? 1 : 0);
    case 'set':
      return line(
        'SET',
        o.unit,
        GEAR_TEAMS.indexOf(o.team),
        GEAR_WEAPONS.indexOf(o.weapon),
        UNIT_STATES.indexOf(o.state),
      );
    case 'test':
      return line('TST', KIND[o.kind], o.unit);
  }
}

/** The fields of a line whose checksum is right, or null. */
function fieldsOf(text: string): string[] | null {
  const match = /^\$([\x20-\x29\x2b-\x7e]{3,58})\*([0-9A-Fa-f]{2})$/.exec(
    text.trim(),
  );
  if (!match || lineChecksum(match[1]) !== match[2].toUpperCase()) return null;
  return match[1].split(',');
}

const whole = (text: string | undefined, min: number, max: number) => {
  if (text === undefined || !/^\d{1,3}$/.test(text)) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
};

/** A gear report, or null for noise, a damaged line or a newer message. */
export function parseReport(text: string): GearReport | null {
  const f = fieldsOf(text);
  if (!f) return null;
  if (f[0] === 'GWY') {
    const version = whole(f[1], 1, 255);
    return version === null ? null : { type: 'gateway', version };
  }
  if (f[0] === 'HEL' || f[0] === 'BEA') {
    const kind = kindOf(f[1]);
    const unit = whole(f[2], 1, MAX_UNIT);
    if (!kind || unit === null) return null;
    if (f[0] === 'HEL') return { type: 'hello', kind, unit };
    const battery = whole(f[3], 0, 100);
    return battery === null ? null : { type: 'beat', kind, unit, battery };
  }
  if (f[0] === 'SHT') {
    const unit = whole(f[1], 1, MAX_UNIT);
    const weapon = whole(f[2], 0, GEAR_WEAPONS.length - 1);
    const seq = whole(f[3], 0, 3);
    return unit === null || weapon === null || seq === null
      ? null
      : { type: 'shot', unit, weapon: GEAR_WEAPONS[weapon], seq };
  }
  if (f[0] === 'HIT') {
    const unit = whole(f[1], 1, MAX_UNIT);
    const shooter = whole(f[2], 1, MAX_UNIT);
    const weapon = whole(f[3], 0, GEAR_WEAPONS.length - 1);
    const zone = whole(f[4], 0, HIT_ZONES.length - 1);
    const seq = whole(f[5], 0, 3);
    return unit === null ||
      shooter === null ||
      weapon === null ||
      zone === null ||
      seq === null
      ? null
      : {
          type: 'hit',
          unit,
          shooter,
          weapon: GEAR_WEAPONS[weapon],
          zone: HIT_ZONES[zone],
          seq,
        };
  }
  return null;
}

/** An order as the firmware reads it: for the pretend gear and the tests. */
export function parseOrder(text: string): GearOrder | null {
  const f = fieldsOf(text);
  if (!f) return null;
  if (f[0] === 'MAT') {
    const on = whole(f[1], 0, 1);
    return on === null ? null : { type: 'match', on: on === 1 };
  }
  if (f[0] === 'SET') {
    const unit = whole(f[1], 1, MAX_UNIT);
    const team = whole(f[2], 0, GEAR_TEAMS.length - 1);
    const weapon = whole(f[3], 0, GEAR_WEAPONS.length - 1);
    const state = whole(f[4], 0, UNIT_STATES.length - 1);
    return unit === null || team === null || weapon === null || state === null
      ? null
      : {
          type: 'set',
          unit,
          team: GEAR_TEAMS[team],
          weapon: GEAR_WEAPONS[weapon],
          state: UNIT_STATES[state],
        };
  }
  if (f[0] === 'TST') {
    const kind = kindOf(f[1]);
    const unit = whole(f[2], 1, MAX_UNIT);
    return kind && unit !== null ? { type: 'test', kind, unit } : null;
  }
  return null;
}

/** Puts serial chunks back into lines, whatever way they were cut. */
export class LineReader {
  private rest = '';

  push(chunk: string): string[] {
    const parts = (this.rest + chunk).split(/\r?\n/);
    // Noise without a line end must not grow forever.
    this.rest = (parts.pop() ?? '').slice(-LINE_MAX);
    return parts.filter((p) => p.length > 0);
  }
}
