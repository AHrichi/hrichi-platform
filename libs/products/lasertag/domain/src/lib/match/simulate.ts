import { layoutFor, type MatchArena } from '../arena/plan';
import {
  type ArenaLayout,
  behindLowCover,
  distance,
  lineOfSight,
  type NavGraph,
  navGraph,
  nearestNode,
  type Point,
  route,
} from './arena';
import type { MatchEvent, MatchLog, ModeId, Slot, TeamId } from './log';
import { hitChance, type Weapon, WEAPONS, type WeaponId } from './weapons';

/** A seeded random number generator (mulberry32): the same seed, the same match. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type BotStyle = 'rusher' | 'camper' | 'flanker';

/**
 * What a team asks of a player (ADR-0070): go for the other base, stay near
 * their own, or go round by the sides. Without one, a player just roams.
 */
export type Tactic = 'attack' | 'defend' | 'flank';

export interface SimSlot {
  readonly team: TeamId;
  readonly weapon: WeaponId;
  readonly gearId: string | null;
  readonly label: string;
  /** 0.3 (new) to 1 (expert); the simulator picks one if left out. */
  readonly skill?: number;
  readonly style?: BotStyle;
  readonly tactic?: Tactic | undefined;
}

export interface SimulateOptions {
  readonly mode: ModeId;
  readonly durationS: number;
  readonly seed: number;
  readonly arena: MatchLog['arena'];
  readonly slots: readonly SimSlot[];
  readonly respawnS?: number;
  /** The share of a weapon's range this light leaves (`light.ts`); 1: all. */
  readonly reach?: number;
}

/** The walls and the ways between them: made once, played on many times. */
export interface Field {
  readonly layout: ArenaLayout;
  readonly graph: NavGraph;
}

export function fieldOf(arena: MatchArena): Field {
  const layout = layoutFor(arena);
  // A drawing's passages are two metres wide, the warehouse's wider.
  return { layout, graph: navGraph(layout, arena.plan ? 1 : undefined) };
}

const TICK_MS = 200;
const POSITION_MS = 1000;
/** How much of a match is played between two pauses of `playMatch`. */
const SLICE_MS = 5000;
/** Low cover hides half of whoever crouches behind it. */
const LOW_COVER = 0.5;
/** How near a base "going for it" or "staying near it" means. */
const BASE_REACH_M = 5;
/** The rules both the simulator and the live referee play by. */
export const MATCH_RULES = {
  health: 100,
  /** A hit on the head sensor adds this. */
  headBonus: 5,
  assistWindowMs: 5000,
  respawnS: 8,
  /** Infection: one starts infected for every so many players. */
  playersPerInfected: 6,
} as const;
const HEALTH = MATCH_RULES.health;
const ASSIST_WINDOW_MS = MATCH_RULES.assistWindowMs;
const SPEED: Record<BotStyle, number> = {
  rusher: 2.6,
  flanker: 2.2,
  camper: 1.2,
};

interface Bot {
  readonly slot: number;
  team: TeamId;
  weapon: WeaponId;
  readonly skill: number;
  readonly style: BotStyle;
  readonly tactic: Tactic | null;
  /** Going round by the side: on the way out, or already turned in. */
  wide: boolean;
  pos: Point;
  path: number[];
  health: number;
  alive: boolean;
  respawnAt: number;
  nextShotAt: number;
  ammo: number;
  reloadUntil: number;
  moving: boolean;
  holdUntil: number;
  damagers: { slot: number; at: number }[];
}

/** Teams for a mode: red and blue alternate, everyone alone, or all human. */
export function teamsFor(mode: ModeId, count: number): TeamId[] {
  return Array.from({ length: count }, (_, i) =>
    mode === 'team-deathmatch'
      ? i % 2 === 0
        ? 'red'
        : 'blue'
      : mode === 'free-for-all'
        ? 'solo'
        : 'human',
  );
}

/**
 * Plays a match with bots in every slot, writing the same log the venue's
 * gear will. Bots walk a navigation graph, shoot what they can see within
 * range, and follow each mode's rules. Deterministic for a seed.
 */
export function simulate(options: SimulateOptions, field?: Field): MatchLog {
  const match = playMatch(options, field);
  let step = match.next();
  while (!step.done) step = match.next();
  return step.value;
}

/** The same match a slice at a time, so a page can stay awake meanwhile. */
export function* playMatch(
  options: SimulateOptions,
  field: Field = fieldOf(options.arena),
): Generator<void, MatchLog> {
  const random = seededRandom(options.seed);
  const { layout, graph } = field;
  const reach = options.reach ?? 1;
  const armed = (id: WeaponId): Weapon =>
    reach === 1 || id === 'claw'
      ? WEAPONS[id]
      : { ...WEAPONS[id], rangeM: WEAPONS[id].rangeM * reach };
  const respawnMs = (options.respawnS ?? MATCH_RULES.respawnS) * 1000;
  const endMs = options.durationS * 1000;
  const events: MatchEvent[] = [];
  const styles: BotStyle[] = ['rusher', 'camper', 'flanker'];

  const spawnFor = (team: TeamId, slot: number): Point => {
    const side =
      team === 'blue'
        ? layout.spawns.blue
        : team === 'red' || team === 'human'
          ? layout.spawns.red
          : team === 'infected'
            ? layout.spawns.blue
            : [...layout.spawns.red, ...layout.spawns.blue];
    const base =
      side[(slot + Math.floor(random() * side.length)) % side.length];
    return { x: base.x, y: base.y + (random() - 0.5) * 2 };
  };

  const bots: Bot[] = options.slots.map((s, slot) => ({
    slot,
    team: s.team,
    weapon: s.weapon,
    skill: s.skill ?? 0.35 + random() * 0.6,
    style: s.style ?? styles[Math.floor(random() * styles.length)],
    tactic: s.tactic ?? null,
    wide: false,
    pos: spawnFor(s.team, slot),
    path: [],
    health: HEALTH,
    alive: true,
    respawnAt: 0,
    nextShotAt: 0,
    ammo: WEAPONS[s.weapon].magazine,
    reloadUntil: 0,
    moving: false,
    holdUntil: 0,
    damagers: [],
  }));

  // Infection: patient zero, one for every six players.
  if (options.mode === 'infection') {
    const count = Math.max(
      1,
      Math.floor(bots.length / MATCH_RULES.playersPerInfected),
    );
    // Fisher-Yates, on the seeded generator.
    const order = bots.map((b) => b.slot);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const slot of order.slice(0, count)) {
      const bot = bots[slot];
      bot.team = 'infected';
      bot.weapon = 'claw';
      bot.pos = spawnFor('infected', slot);
      events.push(['i', 0, slot, -1]);
    }
  }

  const enemies = (a: Bot, b: Bot) =>
    a.slot !== b.slot && (a.team === 'solo' || a.team !== b.team);

  const pick = (nodes: readonly number[], otherwise: number) =>
    nodes[Math.floor(random() * nodes.length)] ?? otherwise;
  const around = (at: readonly Point[]) =>
    graph.nodes.flatMap((n, i) =>
      at.some((p) => distance(p, n) <= BASE_REACH_M) ? [i] : [],
    );
  const planned = options.slots.some((s) => s.tactic);
  const posts = planned
    ? { red: around(layout.spawns.red), blue: around(layout.spawns.blue) }
    : { red: [], blue: [] };
  /** The strips along both sides, halfway between the bases. */
  const sides = planned
    ? graph.nodes.flatMap((n, i) =>
        Math.min(n.y, layout.lengthM - n.y) < 3 &&
        Math.abs(n.x - layout.widthM / 2) <= layout.widthM / 5
          ? [i]
          : [],
      )
    : [];

  /** Where a team's plan sends someone next. */
  const orders = (bot: Bot, from: number): number => {
    const mine = bot.team === 'blue' ? posts.blue : posts.red;
    const theirs = bot.team === 'blue' ? posts.red : posts.blue;
    if (bot.tactic === 'defend') return pick(mine, from);
    if (bot.tactic === 'flank') {
      bot.wide = !bot.wide;
      if (bot.wide) return pick(sides, from);
    }
    return pick(theirs, from);
  };

  const pickGoal = (bot: Bot) => {
    const from = nearestNode(graph, bot.pos);
    let target: number;
    if (bot.tactic) {
      target = orders(bot, from);
    } else if (bot.style === 'flanker') {
      // Edges of the arena, away from the middle.
      const edge = graph.nodes
        .map((n, i) => ({ i, edge: Math.min(n.y, layout.lengthM - n.y) }))
        .filter((n) => n.edge < 3);
      target = edge[Math.floor(random() * edge.length)]?.i ?? from;
    } else {
      target = Math.floor(random() * graph.nodes.length);
    }
    bot.path = route(graph, from, target).slice(1);
  };

  let ended: string | null = null;
  for (let t = 0; t <= endMs && !ended; t += TICK_MS) {
    if (t > 0 && t % SLICE_MS === 0) yield;
    for (const bot of bots) {
      if (!bot.alive) {
        if (t >= bot.respawnAt) {
          bot.alive = true;
          bot.health = HEALTH;
          bot.pos = spawnFor(bot.team, bot.slot);
          bot.path = [];
          bot.wide = false;
          bot.damagers = [];
          events.push(['r', t, bot.slot]);
        }
        continue;
      }
      const weapon = armed(bot.weapon);
      const visible = bots
        .filter(
          (other) =>
            other.alive &&
            enemies(bot, other) &&
            distance(bot.pos, other.pos) <= weapon.rangeM * 1.15 &&
            lineOfSight(layout, bot.pos, other.pos),
        )
        .sort((a, b) => distance(bot.pos, a.pos) - distance(bot.pos, b.pos));
      const target = visible[0];

      if (target && t >= bot.nextShotAt && t >= bot.reloadUntil) {
        events.push(['s', t, bot.slot]);
        bot.ammo -= 1;
        // Reaction and trigger discipline: not every tick is a shot.
        bot.nextShotAt = t + 60_000 / weapon.fireRateRpm + random() * 250;
        if (bot.ammo <= 0) {
          bot.reloadUntil = t + weapon.reloadMs;
          bot.ammo = weapon.magazine;
        }
        const d = distance(bot.pos, target.pos);
        const chance =
          hitChance(weapon, d, target.moving) *
          (0.55 + bot.skill * 0.5) *
          (behindLowCover(layout, bot.pos, target.pos) ? LOW_COVER : 1);
        if (random() < chance) {
          const roll = random();
          const zone = roll < 0.1 ? 0 : roll < 0.55 ? 1 : roll < 0.8 ? 2 : 3;
          const damage =
            weapon.damage + (zone === 0 ? MATCH_RULES.headBonus : 0);
          events.push(['h', t, bot.slot, target.slot, zone, damage]);
          target.health -= damage;
          target.damagers.push({ slot: bot.slot, at: t });
          if (target.health <= 0) {
            const assists = [
              ...new Set(
                target.damagers
                  .filter(
                    (d) => d.slot !== bot.slot && t - d.at <= ASSIST_WINDOW_MS,
                  )
                  .map((d) => d.slot),
              ),
            ];
            events.push(['k', t, bot.slot, target.slot, assists]);
            target.alive = false;
            target.respawnAt = t + respawnMs;
            if (
              options.mode === 'infection' &&
              bot.team === 'infected' &&
              target.team === 'human'
            ) {
              target.team = 'infected';
              target.weapon = 'claw';
              target.ammo = WEAPONS.claw.magazine;
              events.push(['i', t, target.slot, bot.slot]);
            }
          }
        }
      }

      // Move: campers hold when they see someone, the others keep going.
      const holding =
        (target && (bot.style === 'camper' || random() < 0.4)) ||
        t < bot.holdUntil;
      bot.moving = false;
      if (!holding) {
        if (bot.path.length === 0) {
          pickGoal(bot);
          if (bot.style === 'camper')
            bot.holdUntil = t + 2000 + random() * 6000;
        }
        const next = bot.path[0];
        if (next !== undefined) {
          const goal = graph.nodes[next];
          const step = (SPEED[bot.style] * TICK_MS) / 1000;
          const d = distance(bot.pos, goal);
          if (d <= step) {
            bot.pos = goal;
            bot.path.shift();
          } else {
            bot.pos = {
              x: bot.pos.x + ((goal.x - bot.pos.x) / d) * step,
              y: bot.pos.y + ((goal.y - bot.pos.y) / d) * step,
            };
          }
          bot.moving = true;
        }
      }
    }

    if (t % POSITION_MS === 0) {
      for (const bot of bots.filter((b) => b.alive)) {
        events.push([
          'p',
          t,
          bot.slot,
          Math.round(bot.pos.x * 10),
          Math.round(bot.pos.y * 10),
        ]);
      }
    }

    if (
      options.mode === 'infection' &&
      t > 0 &&
      bots.every((b) => b.team === 'infected')
    ) {
      ended = 'infected';
      events.push(['e', t, ended]);
    }
  }
  if (!ended)
    events.push([
      'e',
      endMs,
      winnerAtEnd(
        options.mode,
        bots.map((b) => b.team),
        events,
      ),
    ]);

  const slots: Slot[] = options.slots.map((s) => ({
    team: s.team,
    weapon: s.weapon,
    gearId: s.gearId,
    label: s.label,
  }));
  return {
    v: 1,
    mode: options.mode,
    durationS: options.durationS,
    seed: options.seed,
    simulated: true,
    arena: options.arena,
    slots,
    events,
  };
}

/** Who won when the time ran out, from the teams as they ended. */
export function winnerAtEnd(
  mode: ModeId,
  teams: readonly TeamId[],
  events: readonly MatchEvent[],
): string {
  if (mode === 'infection') {
    return teams.some((t) => t === 'human') ? 'human' : 'infected';
  }
  const tags = new Map<string, number>();
  for (const e of events) {
    if (e[0] !== 'k') continue;
    const key = mode === 'team-deathmatch' ? teams[e[2]] : `slot:${e[2]}`;
    tags.set(key, (tags.get(key) ?? 0) + 1);
  }
  const ranked = [...tags.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0 || (ranked[1] && ranked[1][1] === ranked[0][1]))
    return 'draw';
  return ranked[0][0];
}
