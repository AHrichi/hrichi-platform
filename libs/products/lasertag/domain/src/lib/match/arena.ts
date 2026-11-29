import type { MapSize } from '../venue';

/** Metres; x along the width (west to east), y along the length (north to south). */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Segment {
  readonly a: Point;
  readonly b: Point;
}

/** A named rectangle of the arena, for heat maps and words ("north-west"). */
export interface Zone {
  readonly id: ZoneId;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export type ZoneId = 'nw' | 'n' | 'ne' | 'sw' | 's' | 'se';

export interface ArenaLayout {
  readonly widthM: number;
  readonly lengthM: number;
  readonly walls: readonly Segment[];
  readonly zones: readonly Zone[];
  readonly spawns: {
    readonly red: readonly Point[];
    readonly blue: readonly Point[];
  };
}

const wall = (x1: number, y1: number, x2: number, y2: number): Segment => ({
  a: { x: x1, y: y1 },
  b: { x: x2, y: y2 },
});

/** The four sides of a crate. */
function crate(x: number, y: number, w: number, h: number): Segment[] {
  return [
    wall(x, y, x + w, y),
    wall(x + w, y, x + w, y + h),
    wall(x + w, y + h, x, y + h),
    wall(x, y + h, x, y),
  ];
}

/**
 * The warehouse until it is laid out for real: two partitions with doors,
 * a crate stack in the middle and cover near each spawn, all scaled to the
 * map's size, so a measured warehouse keeps the same shape.
 */
export function warehouseLayout(size: MapSize): ArenaLayout {
  const w = size.widthM;
  const l = size.lengthM;
  const third = w / 3;
  return {
    widthM: w,
    lengthM: l,
    walls: [
      wall(third, 0, third, l * 0.38),
      wall(third, l * 0.62, third, l),
      wall(2 * third, 0, 2 * third, l * 0.3),
      wall(2 * third, l * 0.52, 2 * third, l * 0.78),
      ...crate(w / 2 - 1.2, l / 2 - 1.2, 2.4, 2.4),
      wall(w * 0.15, l * 0.42, w * 0.15, l * 0.58),
      wall(w * 0.85, l * 0.42, w * 0.85, l * 0.58),
    ],
    zones: [
      { id: 'nw', x: 0, y: 0, w: third, h: l / 2 },
      { id: 'n', x: third, y: 0, w: third, h: l / 2 },
      { id: 'ne', x: 2 * third, y: 0, w: third, h: l / 2 },
      { id: 'sw', x: 0, y: l / 2, w: third, h: l / 2 },
      { id: 's', x: third, y: l / 2, w: third, h: l / 2 },
      { id: 'se', x: 2 * third, y: l / 2, w: third, h: l / 2 },
    ],
    spawns: {
      red: [0.25, 0.5, 0.75].map((f) => ({ x: 1.5, y: l * f })),
      blue: [0.25, 0.5, 0.75].map((f) => ({ x: w - 1.5, y: l * f })),
    },
  };
}

function orientation(p: Point, q: Point, r: Point): number {
  const value = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
  return Math.abs(value) < 1e-9 ? 0 : value > 0 ? 1 : 2;
}

function onSegment(p: Point, q: Point, r: Point): boolean {
  return (
    q.x <= Math.max(p.x, r.x) + 1e-9 &&
    q.x >= Math.min(p.x, r.x) - 1e-9 &&
    q.y <= Math.max(p.y, r.y) + 1e-9 &&
    q.y >= Math.min(p.y, r.y) - 1e-9
  );
}

export function segmentsCross(s: Segment, t: Segment): boolean {
  const o1 = orientation(s.a, s.b, t.a);
  const o2 = orientation(s.a, s.b, t.b);
  const o3 = orientation(t.a, t.b, s.a);
  const o4 = orientation(t.a, t.b, s.b);
  if (o1 !== o2 && o3 !== o4) return true;
  return (
    (o1 === 0 && onSegment(s.a, t.a, s.b)) ||
    (o2 === 0 && onSegment(s.a, t.b, s.b)) ||
    (o3 === 0 && onSegment(t.a, s.a, t.b)) ||
    (o4 === 0 && onSegment(t.a, s.b, t.b))
  );
}

/** True when nothing stands between a and b: an IR beam would get through. */
export function lineOfSight(layout: ArenaLayout, a: Point, b: Point): boolean {
  const ray = { a, b };
  return !layout.walls.some((w) => segmentsCross(ray, w));
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function distanceToSegment(p: Point, s: Segment): number {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const length = dx * dx + dy * dy;
  const t =
    length === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / length),
        );
  return distance(p, { x: s.a.x + t * dx, y: s.a.y + t * dy });
}

export function zoneAt(layout: ArenaLayout, p: Point): ZoneId {
  const found = layout.zones.find(
    (z) => p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h,
  );
  return found?.id ?? (p.y < layout.lengthM / 2 ? 'n' : 's');
}

/** Places a player can stand and walk between, avoiding walls. */
export interface NavGraph {
  readonly nodes: readonly Point[];
  readonly edges: readonly (readonly number[])[];
}

export function navGraph(layout: ArenaLayout, stepM = 2.5): NavGraph {
  const nodes: Point[] = [];
  for (let y = 1; y < layout.lengthM - 0.5; y += stepM) {
    for (let x = 1; x < layout.widthM - 0.5; x += stepM) {
      const p = { x, y };
      if (layout.walls.every((w) => distanceToSegment(p, w) > 0.6)) {
        nodes.push(p);
      }
    }
  }
  const reach = stepM * 1.5;
  const edges = nodes.map((p, i) =>
    nodes
      .map((q, j) => j)
      .filter(
        (j) =>
          j !== i &&
          distance(p, nodes[j]) <= reach &&
          lineOfSight(layout, p, nodes[j]),
      ),
  );
  return { nodes, edges };
}

export function nearestNode(graph: NavGraph, p: Point): number {
  let best = 0;
  let bestDistance = Infinity;
  graph.nodes.forEach((node, i) => {
    const d = distance(node, p);
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}

/** The nodes from one to another, breadth first; empty if unreachable. */
export function route(graph: NavGraph, from: number, to: number): number[] {
  const previous = new Map<number, number>([[from, from]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift() as number;
    if (current === to) break;
    for (const next of graph.edges[current]) {
      if (!previous.has(next)) {
        previous.set(next, current);
        queue.push(next);
      }
    }
  }
  if (!previous.has(to)) return [];
  const path = [to];
  while (path[0] !== from) path.unshift(previous.get(path[0]) as number);
  return path;
}
