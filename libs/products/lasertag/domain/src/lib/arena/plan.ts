import * as v from 'valibot';
import {
  type ArenaLayout,
  boxSides,
  type Point,
  type Segment,
  sixZones,
  warehouseLayout,
} from '../match/arena';
import type { ArenaMap, MapSize } from '../venue';
import { mapSize } from '../venue';

/**
 * The drawing of a removable arena (ADR-0070): a cloth fence around a
 * rectangle, and walls, towers and low cover standing on a one-metre grid.
 * It is small, so every match carries the one it was played in: an old game
 * keeps its walls after the arena has moved.
 */
export const PIECE_KINDS = ['wall', 'tower', 'low'] as const;
/**
 * A wall is 2 m of cloth on a frame; a tower is a 1 m square as high as the
 * walls; low cover is a 1 m square to crouch behind and shoot over.
 */
export type PieceKind = (typeof PIECE_KINDS)[number];

/** What hangs over the arena; it decides the light, the heat and the wind. */
export const ROOFS = ['open', 'net', 'sheet', 'tent'] as const;
export type Roof = (typeof ROOFS)[number];

export const SIDES = ['n', 'e', 's', 'w'] as const;
export type Side = (typeof SIDES)[number];

export const WALL_M = 2;
/** Every way out has this width: above the 1.40 m asked of a small tent. */
export const DOOR_M = 2;
/** A team's base is a square of this side. */
export const BASE_M = 2;

export const ARENA_LIMITS = {
  minSideM: 6,
  maxSideM: 40,
  minWallM: 1.8,
  maxWallM: 3,
  pieces: 80,
  doors: 6,
  nameLength: 40,
} as const;

const grid = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(ARENA_LIMITS.maxSideM),
);
const side = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(ARENA_LIMITS.minSideM),
  v.maxValue(ARENA_LIMITS.maxSideM),
);
const corner = v.object({ x: grid, y: grid });

export const ArenaPlanSchema = v.object({
  v: v.literal(1),
  name: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1),
    v.maxLength(ARENA_LIMITS.nameLength),
  ),
  widthM: side,
  lengthM: side,
  /** How high the cloth stands. */
  wallM: v.pipe(
    v.number(),
    v.minValue(ARENA_LIMITS.minWallM),
    v.maxValue(ARENA_LIMITS.maxWallM),
  ),
  roof: v.picklist(ROOFS),
  /** `at`: metres from the west end (n, s) or the north end (e, w). */
  doors: v.pipe(
    v.array(v.object({ side: v.picklist(SIDES), at: grid })),
    v.maxLength(ARENA_LIMITS.doors),
  ),
  pieces: v.pipe(
    v.array(
      v.object({
        kind: v.picklist(PIECE_KINDS),
        /** The north-west end or corner. */
        x: grid,
        y: grid,
        /** A wall runs along the width (h) or along the length (v). */
        turn: v.picklist(['h', 'v']),
      }),
    ),
    v.maxLength(ARENA_LIMITS.pieces),
  ),
  /** The bases' north-west corners. */
  red: corner,
  blue: corner,
});
export type ArenaPlan = v.InferOutput<typeof ArenaPlanSchema>;
export type Piece = ArenaPlan['pieces'][number];
export type Door = ArenaPlan['doors'][number];

/** A rectangle on the floor; a wall's is a line, so one side is zero. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export function pieceBox(piece: Piece): Box {
  const { x, y } = piece;
  if (piece.kind !== 'wall') return { x, y, w: 1, h: 1 };
  return piece.turn === 'h'
    ? { x, y, w: WALL_M, h: 0 }
    : { x, y, w: 0, h: WALL_M };
}

/** How long the fence is on a side. */
export function sideLength(size: MapSize, where: Side): number {
  return where === 'n' || where === 's' ? size.widthM : size.lengthM;
}

/** The two ends of a door, on the fence. */
export function doorSegment(size: MapSize, door: Door): Segment {
  const end = door.at + DOOR_M;
  if (door.side === 'n' || door.side === 's') {
    const y = door.side === 'n' ? 0 : size.lengthM;
    return { a: { x: door.at, y }, b: { x: end, y } };
  }
  const x = door.side === 'w' ? 0 : size.widthM;
  return { a: { x, y: door.at }, b: { x, y: end } };
}

export function baseCentre(base: Point): Point {
  return { x: base.x + BASE_M / 2, y: base.y + BASE_M / 2 };
}

const inside = (box: Box, size: MapSize) =>
  box.x + box.w <= size.widthM && box.y + box.h <= size.lengthM;

/** What a well-formed plan still gets wrong: something stands outside. */
export function planProblem(
  plan: ArenaPlan,
): 'pieces-outside' | 'door-outside' | 'base-outside' | null {
  if (!plan.pieces.every((p) => inside(pieceBox(p), plan))) {
    return 'pieces-outside';
  }
  if (!plan.doors.every((d) => d.at + DOOR_M <= sideLength(plan, d.side))) {
    return 'door-outside';
  }
  const base = (at: Point) => inside({ ...at, w: BASE_M, h: BASE_M }, plan);
  return base(plan.red) && base(plan.blue) ? null : 'base-outside';
}

/** The plan as the simulator, the maps and the heat maps read it. */
export function layoutOf(plan: ArenaPlan): ArenaLayout {
  const walls: Segment[] = [];
  const low: Segment[] = [];
  for (const piece of plan.pieces) {
    const { x, y, w, h } = pieceBox(piece);
    if (piece.kind === 'wall') {
      walls.push({ a: { x, y }, b: { x: x + w, y: y + h } });
    } else {
      (piece.kind === 'low' ? low : walls).push(...boxSides(x, y, w, h));
    }
  }
  return {
    widthM: plan.widthM,
    lengthM: plan.lengthM,
    walls,
    low,
    zones: sixZones(plan.widthM, plan.lengthM),
    spawns: { red: [baseCentre(plan.red)], blue: [baseCentre(plan.blue)] },
  };
}

/** Where a match is played: a size, and the drawing if there is one. */
export interface MatchArena extends MapSize {
  readonly plan?: ArenaPlan | null | undefined;
}

/** The walls of any match: its own drawing, or the warehouse's. */
export function layoutFor(arena: MatchArena): ArenaLayout {
  return arena.plan ? layoutOf(arena.plan) : warehouseLayout(arena);
}

/** What a match on this map is played in. */
export function arenaOf(map: ArenaMap): MapSize & {
  readonly measured: boolean;
  readonly plan?: ArenaPlan;
} {
  return map.plan
    ? {
        widthM: map.plan.widthM,
        lengthM: map.plan.lengthM,
        measured: true,
        plan: map.plan,
      }
    : mapSize(map);
}

/** A stored plan, or null if it is missing or unreadable. */
export function storedPlan(json: string | null): ArenaPlan | null {
  if (!json) return null;
  try {
    const parsed = v.safeParse(ArenaPlanSchema, JSON.parse(json));
    return parsed.success && !planProblem(parsed.output) ? parsed.output : null;
  } catch {
    return null;
  }
}
