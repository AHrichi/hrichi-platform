import {
  type ArenaLayout,
  lineOfSight,
  type NavGraph,
  navGraph,
  nearestNode,
  type Point,
} from '../match/arena';
import type { MapSize } from '../venue';
import { isFair, overlap } from './edit';
import {
  type ArenaPlan,
  BASE_M,
  type Box,
  DOOR_M,
  type Door,
  doorSegment,
  layoutOf,
  pieceBox,
} from './plan';

/**
 * What to look at before anyone plays in an arena (ADR-0070). The numbers
 * come from the owner's reading of the fire-safety code and of the French
 * rules for tents, used as a model. They help to draw something sensible;
 * the paper that lets people in is a professional's.
 */
export type CheckId =
  | 'people'
  | 'space'
  | 'exits'
  | 'exits-apart'
  | 'exit-way'
  | 'exit-near'
  | 'reach'
  | 'gaps'
  | 'bases'
  | 'height'
  | 'cover'
  | 'fair';

/** Good, worth another look, or not like this. */
export type Level = 'good' | 'look' | 'stop';

export interface ArenaCheck {
  readonly id: CheckId;
  readonly level: Level;
  readonly is: number;
  readonly must: number;
  /** Where on the floor, to show it on the drawing. */
  readonly at: readonly Point[];
}

export const ARENA_RULES = {
  /** Up to here a place is in the smallest class of the safety code. */
  people: 50,
  /** Referees who stay inside with the players. */
  referees: 2,
  spaceM2: 13,
  crowdedM2: 8,
  exits: 2,
  /** Free floor in front of a way out. */
  exitWayM: 2,
  exitNearM: 30,
  aisleM: 1.4,
  wallM: 2,
  /** Things to hide behind, for each player. */
  cover: 0.75,
} as const;

/** A passage someone would squeeze through. */
export interface Gap {
  readonly a: Point;
  readonly b: Point;
  readonly wideM: number;
}

const middle = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

/** The closest points of two rectangles, facing each other. */
function between(a: Box, b: Box): Gap {
  const along = (a1: number, a2: number, b1: number, b2: number) => {
    if (a2 < b1) return [a2, b1];
    if (b2 < a1) return [a1, b2];
    const mid = (Math.max(a1, b1) + Math.min(a2, b2)) / 2;
    return [mid, mid];
  };
  const [ax, bx] = along(a.x, a.x + a.w, b.x, b.x + b.w);
  const [ay, by] = along(a.y, a.y + a.h, b.y, b.y + b.h);
  return {
    a: { x: ax, y: ay },
    b: { x: bx, y: by },
    wideM: Math.hypot(ax - bx, ay - by),
  };
}

/** The fence as four thin rectangles. */
const fence = ({ widthM: w, lengthM: l }: MapSize): Box[] => [
  { x: 0, y: 0, w, h: 0 },
  { x: 0, y: l, w, h: 0 },
  { x: 0, y: 0, w: 0, h: l },
  { x: w, y: 0, w: 0, h: l },
];

/** Every passage narrower than two people need to pass. */
export function narrowGaps(plan: ArenaPlan): Gap[] {
  const pieces = plan.pieces.map(pieceBox);
  const sides = fence(plan);
  const gaps: Gap[] = [];
  const look = (a: Box, b: Box, i: number, j: number) => {
    const gap = between(a, b);
    if (gap.wideM < 0.01 || gap.wideM >= ARENA_RULES.aisleM) return;
    // Something else already fills it: nobody walks there.
    const filled = pieces.some(
      (p, k) => k !== i && k !== j && overlap(p, hull(gap)),
    );
    if (!filled) gaps.push(gap);
  };
  pieces.forEach((a, i) => {
    for (const side of sides) look(a, side, i, -1);
    for (let j = i + 1; j < pieces.length; j++) look(a, pieces[j], i, j);
  });
  return gaps;
}

const hull = ({ a, b }: Gap): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x),
  h: Math.abs(a.y - b.y),
});

/** The floor that must stay free in front of a door. */
export function exitWay(size: MapSize, door: Door): Box {
  const { a } = doorSegment(size, door);
  const deep = ARENA_RULES.exitWayM;
  switch (door.side) {
    case 'n':
      return { x: a.x, y: 0, w: DOOR_M, h: deep };
    case 's':
      return { x: a.x, y: size.lengthM - deep, w: DOOR_M, h: deep };
    case 'w':
      return { x: 0, y: a.y, w: deep, h: DOOR_M };
    case 'e':
      return { x: size.widthM - deep, y: a.y, w: deep, h: DOOR_M };
  }
}

/** Metres to walk from some places to every node; Infinity if there is no way. */
function walkFrom(graph: NavGraph, starts: readonly number[]): number[] {
  const far = graph.nodes.map(() => Infinity);
  const waiting = new Set<number>();
  for (const s of starts) {
    far[s] = 0;
    waiting.add(s);
  }
  while (waiting.size > 0) {
    let next = -1;
    for (const i of waiting) if (next < 0 || far[i] < far[next]) next = i;
    waiting.delete(next);
    for (const to of graph.edges[next]) {
      const p = graph.nodes[next];
      const q = graph.nodes[to];
      const d = far[next] + Math.hypot(p.x - q.x, p.y - q.y);
      if (d < far[to] - 1e-9) {
        far[to] = d;
        waiting.add(to);
      }
    }
  }
  return far;
}

/** Nine places to stand in a base. */
const standing = (at: Point): Point[] =>
  [0.3, 1, BASE_M - 0.3].flatMap((x) =>
    [0.3, 1, BASE_M - 0.3].map((y) => ({ x: at.x + x, y: at.y + y })),
  );

/**
 * The longest straight line nothing stops: how far a shot can go here, and
 * how far the light must therefore carry.
 */
export function longestLine(
  layout: ArenaLayout,
): { readonly a: Point; readonly b: Point; readonly m: number } | null {
  // Coarser in a large arena: a metre more or less changes nothing there.
  const step = Math.max(
    1,
    Math.round(Math.sqrt((layout.widthM * layout.lengthM) / 350)),
  );
  const { nodes } = navGraph({ ...layout, low: [] }, step);
  const pairs: { i: number; j: number; m: number }[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const m = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
      if (m >= 5) pairs.push({ i, j, m });
    }
  }
  pairs.sort((a, b) => b.m - a.m);
  const found = pairs.find(({ i, j }) =>
    lineOfSight(layout, nodes[i], nodes[j]),
  );
  return found
    ? { a: nodes[found.i], b: nodes[found.j], m: Math.round(found.m) }
    : null;
}

/** Every check, for so many players in both teams together. */
export function checkArena(plan: ArenaPlan, players: number): ArenaCheck[] {
  const layout = layoutOf(plan);
  const graph = navGraph(layout, 1);
  const boxes = plan.pieces.map(pieceBox);
  const area = plan.widthM * plan.lengthM;
  const check = (
    id: CheckId,
    level: Level,
    is: number,
    must: number,
    at: readonly Point[] = [],
  ): ArenaCheck => ({ id, level, is, must, at });

  const people = players + ARENA_RULES.referees;
  const space = area / Math.max(1, players);
  const doors = plan.doors.map((d) => {
    const { a, b } = doorSegment(plan, d);
    return middle(a, b);
  });
  const apart = Math.max(
    0,
    ...doors.flatMap((a) => doors.map((b) => Math.hypot(a.x - b.x, a.y - b.y))),
  );
  const apartMust = Math.hypot(plan.widthM, plan.lengthM) / 2;
  const blocked = plan.doors.filter((d) =>
    boxes.some((b) => overlap(b, exitWay(plan, d))),
  );
  const toExit = walkFrom(
    graph,
    doors.map((d) => nearestNode(graph, d)),
  );
  const farthest = Math.max(0, ...toExit.filter(Number.isFinite));
  const fromRed = walkFrom(graph, [nearestNode(graph, layout.spawns.red[0])]);
  const shut = graph.nodes.filter((_, i) => !Number.isFinite(fromRed[i]));
  const gaps = narrowGaps(plan);
  const seen = standing(plan.red).some((a) =>
    standing(plan.blue).some((b) => lineOfSight(layout, a, b)),
  );
  const cover = plan.pieces.length / Math.max(1, players);

  return [
    check(
      'people',
      people <= ARENA_RULES.people ? 'good' : 'stop',
      people,
      ARENA_RULES.people,
    ),
    check(
      'space',
      space >= ARENA_RULES.spaceM2
        ? 'good'
        : space >= ARENA_RULES.crowdedM2
          ? 'look'
          : 'stop',
      Math.round(space),
      ARENA_RULES.spaceM2,
    ),
    check(
      'exits',
      plan.doors.length >= ARENA_RULES.exits ? 'good' : 'stop',
      plan.doors.length,
      ARENA_RULES.exits,
    ),
    check(
      'exits-apart',
      plan.doors.length < 2 || apart >= apartMust ? 'good' : 'look',
      Math.round(apart),
      Math.round(apartMust),
      doors.length < 2 || apart >= apartMust ? [] : doors,
    ),
    check(
      'exit-way',
      blocked.length === 0 ? 'good' : 'stop',
      blocked.length,
      0,
      blocked.map((d) => {
        const { x, y, w, h } = exitWay(plan, d);
        return { x: x + w / 2, y: y + h / 2 };
      }),
    ),
    check(
      'exit-near',
      doors.length > 0 && farthest <= ARENA_RULES.exitNearM ? 'good' : 'stop',
      Math.round(farthest),
      ARENA_RULES.exitNearM,
    ),
    check('reach', shut.length === 0 ? 'good' : 'stop', shut.length, 0, shut),
    check(
      'gaps',
      gaps.length === 0 ? 'good' : 'look',
      gaps.length,
      0,
      gaps.map((g) => middle(g.a, g.b)),
    ),
    check('bases', seen ? 'look' : 'good', seen ? 1 : 0, 0),
    check(
      'height',
      plan.wallM >= ARENA_RULES.wallM ? 'good' : 'look',
      plan.wallM,
      ARENA_RULES.wallM,
    ),
    check(
      'cover',
      cover >= ARENA_RULES.cover ? 'good' : 'look',
      plan.pieces.length,
      Math.ceil(ARENA_RULES.cover * players),
    ),
    check('fair', isFair(plan) ? 'good' : 'look', isFair(plan) ? 1 : 0, 1),
  ];
}

/** The most players these rules let in at once. */
export function mostPlayers(size: MapSize): number {
  const bySpace = Math.floor(
    (size.widthM * size.lengthM) / ARENA_RULES.spaceM2,
  );
  return Math.max(
    2,
    Math.min(bySpace, ARENA_RULES.people - ARENA_RULES.referees),
  );
}
