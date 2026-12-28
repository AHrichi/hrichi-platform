import { distance, type Point } from '../match/arena';
import type { MatchLog, ModeId } from '../match/log';
import {
  type Field,
  fieldOf,
  playMatch,
  seededRandom,
  type SimSlot,
  type SimulateOptions,
  type Tactic,
} from '../match/simulate';
import type { Heatmap } from '../match/summary';
import type { WeaponId } from '../match/weapons';
import type { Level } from './checks';
import { turnedPlan } from './edit';
import type { ArenaPlan } from './plan';

/**
 * Trying an arena before building it (ADR-0070): the same computer players
 * as the counter's simulator, in two teams the manager sets up. One game to
 * watch, or many in a row to see what the arena does: whether a side is
 * better, whether a base is safe, where everyone goes and hides.
 */
export const SQUAD_TACTICS = ['mixed', 'attack', 'defend', 'flank'] as const;
export type SquadTactic = (typeof SQUAD_TACTICS)[number];

export interface Squad {
  readonly players: number;
  readonly weapon: WeaponId;
  readonly tactic: SquadTactic;
}

export interface TrialSetup {
  readonly plan: ArenaPlan;
  readonly mode: ModeId;
  readonly red: Squad;
  readonly blue: Squad;
  readonly minutes: number;
  /** The share of a weapon's range the light leaves (`reachIn`). */
  readonly reach: number;
}

const MIX: readonly Tactic[] = ['attack', 'flank', 'attack', 'defend'];

/** Someone who goes for it runs; someone who guards stands and waits. */
const STYLE = {
  attack: 'rusher',
  defend: 'camper',
  flank: 'flanker',
} as const;

function squadSlot(squad: Squad, i: number, skill: number): SimSlot {
  const tactic = squad.tactic === 'mixed' ? MIX[i % MIX.length] : squad.tactic;
  return {
    team: 'red',
    weapon: squad.weapon,
    gearId: null,
    label: '',
    skill,
    tactic,
    style: STYLE[tactic],
  };
}

/** Every other pair of games is played with the arena turned round. */
const isTurned = (seed: number) => seed % 4 >= 2;

/**
 * One game of a trial. The teams take turns at being first and both get the
 * same skills, so what is left is the arena, the numbers and the tactics.
 */
export function trialGame(setup: TrialSetup, seed: number): SimulateOptions {
  const random = seededRandom(seed);
  const most = Math.max(setup.red.players, setup.blue.players);
  const skills = Array.from({ length: most }, () => 0.4 + random() * 0.5);
  const team = (squad: Squad, name: 'red' | 'blue') =>
    Array.from({ length: squad.players }, (_, i) => ({
      ...squadSlot(squad, i, skills[i]),
      team: name,
      label: `${name === 'red' ? 'Red' : 'Blue'} ${i + 1}`,
    }));
  const [first, second] =
    seed % 2 === 0
      ? [team(setup.red, 'red'), team(setup.blue, 'blue')]
      : [team(setup.blue, 'blue'), team(setup.red, 'red')];
  const slots: SimSlot[] = [];
  for (let i = 0; i < most; i++) {
    if (first[i]) slots.push(first[i]);
    if (second[i]) slots.push(second[i]);
  }
  return {
    mode: setup.mode,
    durationS: setup.minutes * 60,
    seed,
    arena: {
      widthM: setup.plan.widthM,
      lengthM: setup.plan.lengthM,
      measured: true,
      plan: setup.plan,
    },
    slots: slots.map((slot) =>
      setup.mode === 'team-deathmatch'
        ? slot
        : {
            ...slot,
            tactic: undefined,
            team: setup.mode === 'infection' ? 'human' : 'solo',
          },
    ),
    reach: setup.reach,
  };
}

export type TrialMap = 'red' | 'blue' | 'tagged' | 'from';
export const TRIAL_MAPS: readonly TrialMap[] = [
  'red',
  'blue',
  'tagged',
  'from',
];

export interface TrialReport {
  readonly games: number;
  readonly wins: {
    readonly red: number;
    readonly blue: number;
    readonly draw: number;
  };
  readonly tags: { readonly red: number; readonly blue: number };
  /** Red's share of all the tags, 0 to 1. */
  readonly redShare: number;
  /** Tags on someone who came back less than five seconds before. */
  readonly soonShare: number;
  /** The two-metre square most tags come from, and its share of them. */
  readonly spot: { readonly at: Point; readonly share: number } | null;
  /** The share of the floor almost nobody walks on. */
  readonly quietShare: number;
  /** Seconds between two tags on the same player, on average. */
  readonly tagEveryS: number;
  /** How far away tags come from, on average. */
  readonly tagFromM: number;
  readonly maps: Readonly<Record<TrialMap, Heatmap>>;
}

const SOON_MS = 5000;

class Tally {
  private readonly cols: number;
  private readonly rows: number;
  private readonly counts: Record<TrialMap, number[]>;
  private games = 0;
  private readonly wins = { red: 0, blue: 0, draw: 0 };
  private readonly tags = { red: 0, blue: 0 };
  private soon = 0;
  private far = 0;
  private playedS = 0;

  constructor(
    private readonly plan: ArenaPlan,
    private readonly field: Field,
  ) {
    this.cols = plan.widthM;
    this.rows = plan.lengthM;
    const blank = () => Array.from({ length: this.cols * this.rows }, () => 0);
    this.counts = {
      red: blank(),
      blue: blank(),
      tagged: blank(),
      from: blank(),
    };
  }

  private mark(map: TrialMap, p: Point): void {
    const col = Math.max(0, Math.min(this.cols - 1, Math.floor(p.x)));
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor(p.y)));
    this.counts[map][row * this.cols + col] += 1;
  }

  /** Adds a game; one played turned round is turned back first. */
  add(log: MatchLog, around: boolean): void {
    const at: (Point | undefined)[] = [];
    const back: number[] = [];
    const team = log.slots.map((s) => (s.team === 'blue' ? 'blue' : 'red'));
    this.games += 1;
    this.playedS += log.durationS * log.slots.length;
    for (const e of log.events) {
      if (e[0] === 'p') {
        const [x, y] = [e[3] / 10, e[4] / 10];
        const p = around
          ? { x: this.plan.widthM - x, y: this.plan.lengthM - y }
          : { x, y };
        at[e[2]] = p;
        this.mark(team[e[2]] as 'red' | 'blue', p);
      } else if (e[0] === 'r') {
        back[e[2]] = e[1];
      } else if (e[0] === 'k') {
        const [, t, shooter, victim] = e;
        this.tags[team[shooter] as 'red' | 'blue'] += 1;
        if (back[victim] !== undefined && t - back[victim] < SOON_MS) {
          this.soon += 1;
        }
        const from = at[shooter];
        const hit = at[victim];
        if (from) this.mark('from', from);
        if (hit) this.mark('tagged', hit);
        if (from && hit) this.far += distance(from, hit);
      } else if (e[0] === 'e') {
        const side = e[2] === 'red' || e[2] === 'blue' ? e[2] : 'draw';
        this.wins[side] += 1;
      }
    }
  }

  /** Two-metre squares, each from where four cells meet. */
  private bestSpot(total: number): TrialReport['spot'] {
    if (total === 0) return null;
    let best = { at: { x: 1, y: 1 }, count: 0 };
    for (let y = 0; y < this.rows - 1; y++) {
      for (let x = 0; x < this.cols - 1; x++) {
        const i = y * this.cols + x;
        const from = this.counts.from;
        const count =
          from[i] + from[i + 1] + from[i + this.cols] + from[i + this.cols + 1];
        if (count > best.count) best = { at: { x: x + 1, y: y + 1 }, count };
      }
    }
    return { at: best.at, share: best.count / total };
  }

  report(): TrialReport {
    const { red, blue } = this.tags;
    const total = red + blue;
    const share = (part: number) => (total === 0 ? 0 : part / total);
    // A place counts as used when someone passes it now and then.
    const walked = this.field.graph.nodes.map((n) => {
      let near = 0;
      for (const [dx, dy] of [
        [-1, -1],
        [0, -1],
        [-1, 0],
        [0, 0],
      ]) {
        const i = (n.y + dy) * this.cols + n.x + dx;
        near += (this.counts.red[i] ?? 0) + (this.counts.blue[i] ?? 0);
      }
      return near;
    });
    const usual =
      walked.reduce((a, b) => a + b, 0) / Math.max(1, walked.length);
    const heat = (counts: readonly number[]): Heatmap => ({
      cols: this.cols,
      rows: this.rows,
      cellM: 1,
      counts,
    });
    return {
      games: this.games,
      wins: { ...this.wins },
      tags: { red, blue },
      redShare: total === 0 ? 0.5 : red / total,
      soonShare: share(this.soon),
      spot: this.bestSpot(total),
      quietShare:
        walked.filter((n) => n < usual / 10).length /
        Math.max(1, walked.length),
      tagEveryS: total === 0 ? Infinity : this.playedS / total,
      tagFromM: total === 0 ? 0 : this.far / total,
      maps: {
        red: heat(this.counts.red),
        blue: heat(this.counts.blue),
        tagged: heat(this.counts.tagged),
        from: heat(this.counts.from),
      },
    };
  }
}

/** Games come in fours: each team first and second, each way round. */
export const TRIAL_GAMES = 20;

/**
 * Plays many games, a slice at a time: each step says how far it is, from 0
 * to 1, so a page can draw a bar, answer its buttons and stop halfway.
 *
 * Computer players have habits: of two ways as long, they all take the
 * northern one. So half the games are played with the arena turned round,
 * and what is left is the arena's own doing.
 */
export function* playTrials(
  setup: TrialSetup,
  games = TRIAL_GAMES,
  seed = 0,
): Generator<number, TrialReport> {
  const { widthM, lengthM } = setup.plan;
  const around = { ...setup, plan: turnedPlan(setup.plan) };
  const fields = [setup.plan, around.plan].map((plan) =>
    fieldOf({ widthM, lengthM, plan }),
  );
  const tally = new Tally(setup.plan, fields[0]);
  const slices = setup.minutes * 12;
  for (let g = 0; g < games; g++) {
    const turn = isTurned(seed + g);
    const match = playMatch(
      trialGame(turn ? around : setup, seed + g),
      fields[turn ? 1 : 0],
    );
    let slice = 0;
    let step = match.next();
    while (!step.done) {
      slice += 1;
      yield (g + Math.min(1, slice / slices)) / games;
      step = match.next();
    }
    tally.add(step.value, turn);
    yield (g + 1) / games;
  }
  return tally.report();
}

export type VerdictId = 'balance' | 'base' | 'spot' | 'quiet' | 'pace';
export interface Verdict {
  readonly id: VerdictId;
  readonly level: Level;
}

const step = (value: number, good: number, look: number): Level =>
  value <= good ? 'good' : value <= look ? 'look' : 'stop';

/** What the games say about the arena. */
export function verdictsOf(report: TrialReport): Verdict[] {
  const every = report.tagEveryS;
  return [
    // Half and half is fair; two or three points are chance.
    { id: 'balance', level: step(Math.abs(report.redShare - 0.5), 0.05, 0.1) },
    { id: 'base', level: step(report.soonShare, 0.2, 0.35) },
    { id: 'spot', level: step(report.spot?.share ?? 0, 0.18, 0.3) },
    { id: 'quiet', level: step(report.quietShare, 0.2, 0.4) },
    { id: 'pace', level: every >= 12 && every <= 90 ? 'good' : 'look' },
  ];
}
