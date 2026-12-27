import {
  HIT_ZONES,
  type MatchEvent,
  type MatchLog,
  type ModeId,
  type TeamId,
} from '../match/log';
import { MATCH_RULES, seededRandom, winnerAtEnd } from '../match/simulate';
import { WEAPONS, type WeaponId } from '../match/weapons';
import type { GearOrder, GearReport } from './lines';

export interface RefereeSlot {
  /** The number on the player's vest and blaster. */
  readonly unit: number;
  readonly team: TeamId;
  readonly weapon: WeaponId;
  readonly gearId: string | null;
  readonly label: string;
}

export interface RefereeOptions {
  readonly mode: ModeId;
  readonly durationS: number;
  readonly seed: number;
  readonly arena: MatchLog['arena'];
  readonly slots: readonly RefereeSlot[];
  readonly respawnS?: number;
  /** Infection: who starts infected; drawn from the seed if left out. */
  readonly infected?: readonly number[];
  /** The log says a computer played the shots, not people. */
  readonly simulated?: boolean;
}

interface Player extends Omit<RefereeSlot, 'team' | 'weapon'> {
  readonly slot: number;
  team: TeamId;
  weapon: WeaponId;
  health: number;
  /** Null while in the game, or when they come back. */
  backAt: number | null;
  damagers: { slot: number; at: number }[];
  shots: { seq: number; at: number; landed: boolean }[];
}

/**
 * The same shot reaches several sensors, and radio packets are sent more
 * than once: reports this close with the same shot number are one shot. The
 * number comes round every four shots, 400 ms at the fastest weapon's rate.
 */
const SAME_SHOT_MS = 250;

/**
 * Judges a real match as it happens: the gear reports shots and hits, this
 * keeps everyone's health by the simulator's rules, writes the same log, and
 * answers with what each unit must show. Pure: it is told the time.
 */
export class LiveReferee {
  private readonly players: Player[];
  private readonly events: MatchEvent[] = [];
  private readonly respawnMs: number;
  private readonly endMs: number;
  private started = false;
  private winner: string | null = null;

  constructor(private readonly options: RefereeOptions) {
    this.respawnMs = (options.respawnS ?? MATCH_RULES.respawnS) * 1000;
    this.endMs = options.durationS * 1000;
    this.players = options.slots.map((s, slot) => ({
      ...s,
      slot,
      health: MATCH_RULES.health,
      backAt: null,
      damagers: [],
      shots: [],
    }));
  }

  get over(): boolean {
    return this.winner !== null;
  }

  /** The orders that begin the match. */
  start(): GearOrder[] {
    if (this.started) return [];
    this.started = true;
    if (this.options.mode === 'infection') {
      for (const slot of this.options.infected ?? this.drawInfected()) {
        const p = this.players[slot];
        if (!p) continue;
        p.team = 'infected';
        p.weapon = 'claw';
        this.events.push(['i', 0, slot, -1]);
      }
    }
    return [
      ...this.players.map((p) => this.setOrder(p)),
      { type: 'match', on: true },
    ];
  }

  private drawInfected(): number[] {
    const random = seededRandom(this.options.seed);
    const order = this.players.map((p) => p.slot);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order.slice(
      0,
      Math.max(1, Math.floor(order.length / MATCH_RULES.playersPerInfected)),
    );
  }

  private setOrder(p: Player): GearOrder {
    return {
      type: 'set',
      unit: p.unit,
      team: p.team,
      weapon: p.weapon,
      state: this.over ? 'locked' : p.backAt === null ? 'ready' : 'out',
    };
  }

  /** What a unit that just switched on again must be told, or nothing. */
  private greet(unit: number): GearOrder[] {
    const p = this.byUnit(unit);
    return p && this.started ? [this.setOrder(p)] : [];
  }

  private byUnit(unit: number): Player | undefined {
    return this.players.find((p) => p.unit === unit);
  }

  /** Lets time pass: players come back, the clock runs out. */
  tick(at: number): GearOrder[] {
    if (!this.started || this.over) return [];
    // A shot at the very last moment still counts.
    if (at > this.endMs) return this.stop(this.endMs);
    const orders: GearOrder[] = [];
    for (const p of this.players) {
      if (p.backAt === null || at < p.backAt) continue;
      p.backAt = null;
      p.health = MATCH_RULES.health;
      p.damagers = [];
      this.events.push(['r', at, p.slot]);
      orders.push(this.setOrder(p));
    }
    return orders;
  }

  /** Ends the match now, with whoever leads. */
  stop(at: number): GearOrder[] {
    if (!this.started || this.over) return [];
    return this.end(
      Math.min(at, this.endMs),
      winnerAtEnd(
        this.options.mode,
        this.players.map((p) => p.team),
        this.events,
      ),
    );
  }

  private end(at: number, winner: string): GearOrder[] {
    this.winner = winner;
    this.events.push(['e', at, winner]);
    return [
      { type: 'match', on: false },
      ...this.players.map((p) => this.setOrder(p)),
    ];
  }

  /** One report from the gear, `at` milliseconds into the match. */
  report(message: GearReport, at: number): GearOrder[] {
    const passed = this.tick(at);
    if (message.type === 'hello') {
      return [...passed, ...this.greet(message.unit)];
    }
    if (!this.started || this.over) return passed;
    if (message.type === 'shot') {
      const shooter = this.byUnit(message.unit);
      if (shooter && shooter.backAt === null) {
        this.shotOf(shooter, message.seq, at);
      }
      return passed;
    }
    if (message.type === 'hit') return [...passed, ...this.hit(message, at)];
    return passed;
  }

  /** The shot with this number, written down the first time it is heard of. */
  private shotOf(shooter: Player, seq: number, at: number) {
    shooter.shots = shooter.shots.filter((s) => at - s.at <= SAME_SHOT_MS);
    let shot = shooter.shots.find((s) => s.seq === seq);
    if (!shot) {
      shot = { seq, at, landed: false };
      shooter.shots.push(shot);
      this.events.push(['s', at, shooter.slot]);
    }
    return shot;
  }

  private hit(
    message: Extract<GearReport, { type: 'hit' }>,
    at: number,
  ): GearOrder[] {
    const shooter = this.byUnit(message.shooter);
    const victim = this.byUnit(message.unit);
    if (!shooter || !victim || shooter === victim) return [];
    if (shooter.backAt !== null || victim.backAt !== null) return [];
    // A shot's own report can be lost or late: the hit proves it was fired.
    const shot = this.shotOf(shooter, message.seq, at);
    if (shot.landed) return [];
    if (shooter.team !== 'solo' && shooter.team === victim.team) return [];
    shot.landed = true;

    const zone = HIT_ZONES.indexOf(message.zone);
    // The app's weapon counts, not the one in the light: it can't be faked.
    const damage =
      WEAPONS[shooter.weapon].damage + (zone === 0 ? MATCH_RULES.headBonus : 0);
    this.events.push(['h', at, shooter.slot, victim.slot, zone, damage]);
    victim.health -= damage;
    victim.damagers.push({ slot: shooter.slot, at });
    if (victim.health > 0) return [];

    const assists = [
      ...new Set(
        victim.damagers
          .filter(
            (d) =>
              d.slot !== shooter.slot &&
              at - d.at <= MATCH_RULES.assistWindowMs,
          )
          .map((d) => d.slot),
      ),
    ];
    this.events.push(['k', at, shooter.slot, victim.slot, assists]);
    victim.backAt = at + this.respawnMs;
    if (
      this.options.mode === 'infection' &&
      shooter.team === 'infected' &&
      victim.team === 'human'
    ) {
      victim.team = 'infected';
      victim.weapon = 'claw';
      this.events.push(['i', at, victim.slot, shooter.slot]);
      if (this.players.every((p) => p.team === 'infected')) {
        return this.end(at, 'infected');
      }
    }
    return [this.setOrder(victim)];
  }

  /** The log so far; whole once the match is over. */
  log(): MatchLog {
    return {
      v: 1,
      mode: this.options.mode,
      durationS: this.options.durationS,
      seed: this.options.seed,
      simulated: this.options.simulated ?? false,
      arena: this.options.arena,
      slots: this.options.slots.map((s) => ({
        team: s.team,
        weapon: s.weapon,
        gearId: s.gearId,
        label: s.label,
      })),
      events: [...this.events],
    };
  }
}
