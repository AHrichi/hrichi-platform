import type { Point } from '../match/arena';
import type { MapSize } from '../venue';
import {
  ARENA_LIMITS,
  type ArenaPlan,
  BASE_M,
  type Box,
  DOOR_M,
  type Door,
  type Piece,
  pieceBox,
  planProblem,
  type Side,
  sideLength,
  WALL_M,
} from './plan';

/**
 * Drawing an arena. Every change gives a new plan, or null when there is no
 * room for it, so undo is a list of plans. With `fair` on, each change is
 * also made half a turn around the middle: both teams then play the same
 * arena, whichever base they start from.
 */
export type Team = 'red' | 'blue';

const OPPOSITE: Readonly<Record<Side, Side>> = {
  n: 's',
  s: 'n',
  e: 'w',
  w: 'e',
};

/** The piece as the other team sees it: half a turn around the middle. */
export function turned(piece: Piece, size: MapSize): Piece {
  const { w, h } = pieceBox(piece);
  return {
    ...piece,
    x: size.widthM - piece.x - w,
    y: size.lengthM - piece.y - h,
  };
}

export function turnedDoor(door: Door, size: MapSize): Door {
  return {
    side: OPPOSITE[door.side],
    at: sideLength(size, door.side) - door.at - DOOR_M,
  };
}

const turnedBase = (at: Point, size: MapSize): Point => ({
  x: size.widthM - at.x - BASE_M,
  y: size.lengthM - at.y - BASE_M,
});

/** The whole arena half a turn round, each team still in its own base. */
export function turnedPlan(plan: ArenaPlan): ArenaPlan {
  return {
    ...plan,
    pieces: plan.pieces.map((p) => turned(p, plan)),
    doors: plan.doors.map((d) => turnedDoor(d, plan)),
    red: turnedBase(plan.red, plan),
    blue: turnedBase(plan.blue, plan),
  };
}

const samePlace = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function samePiece(a: Piece, b: Piece): boolean {
  return (
    a.kind === b.kind &&
    samePlace(a, b) &&
    (a.kind !== 'wall' || a.turn === b.turn)
  );
}

const sameDoor = (a: Door, b: Door) => a.side === b.side && a.at === b.at;

/** Whether both teams play the same arena, seen from their own base. */
export function isFair(plan: ArenaPlan): boolean {
  return (
    samePlace(plan.blue, turnedBase(plan.red, plan)) &&
    plan.pieces.every((p) => {
      const other = turned(p, plan);
      return plan.pieces.some((q) => samePiece(q, other));
    })
  );
}

const sameThings = <T>(
  a: readonly T[],
  b: readonly T[],
  same: (x: T, y: T) => boolean,
) => a.length === b.length && a.every((x) => b.some((y) => same(x, y)));

/** Whether two drawings are the same arena, whatever order they were drawn in. */
export function samePlan(a: ArenaPlan, b: ArenaPlan): boolean {
  return (
    a.name.trim() === b.name.trim() &&
    a.widthM === b.widthM &&
    a.lengthM === b.lengthM &&
    a.wallM === b.wallM &&
    a.roof === b.roof &&
    samePlace(a.red, b.red) &&
    samePlace(a.blue, b.blue) &&
    sameThings(a.doors, b.doors, sameDoor) &&
    sameThings(a.pieces, b.pieces, samePiece)
  );
}

/** Whether two spans share more than an edge; two lines, the same place. */
function share(a1: number, a2: number, b1: number, b2: number): boolean {
  if (a1 === a2 && b1 === b2) return a1 === b1;
  if (a1 === a2) return a1 > b1 && a1 < b2;
  if (b1 === b2) return b1 > a1 && b1 < a2;
  return Math.min(a2, b2) > Math.max(a1, b1);
}

/** Two things in the same place; touching side by side is fine. */
export function overlap(a: Box, b: Box): boolean {
  return (
    share(a.x, a.x + a.w, b.x, b.x + b.w) &&
    share(a.y, a.y + a.h, b.y, b.y + b.h)
  );
}

export const baseBox = (at: Point): Box => ({
  x: at.x,
  y: at.y,
  w: BASE_M,
  h: BASE_M,
});

const middleOf = ({ x, y, w, h }: Box): Point => ({
  x: x + w / 2,
  y: y + h / 2,
});

/** A plan is sound when nothing stands outside or in something else. */
function sound(plan: ArenaPlan): boolean {
  if (
    planProblem(plan) ||
    plan.pieces.length > ARENA_LIMITS.pieces ||
    plan.doors.length > ARENA_LIMITS.doors ||
    plan.pieces.some((p) => p.x < 0 || p.y < 0) ||
    [plan.red, plan.blue].some((b) => b.x < 0 || b.y < 0) ||
    plan.doors.some((d) => d.at < 0)
  ) {
    return false;
  }
  const boxes = plan.pieces.map(pieceBox);
  const bases = [baseBox(plan.red), baseBox(plan.blue)];
  if (overlap(bases[0], bases[1])) return false;
  for (let i = 0; i < boxes.length; i++) {
    if (bases.some((b) => overlap(b, boxes[i]))) return false;
    for (let j = i + 1; j < boxes.length; j++) {
      if (overlap(boxes[i], boxes[j])) return false;
    }
  }
  return plan.doors.every((d, i) =>
    plan.doors.every(
      (e, j) => i >= j || d.side !== e.side || Math.abs(d.at - e.at) >= DOOR_M,
    ),
  );
}

const orNull = (plan: ArenaPlan): ArenaPlan | null =>
  sound(plan) ? plan : null;

function withPieces(
  plan: ArenaPlan,
  piece: Piece,
  fair: boolean,
): ArenaPlan | null {
  const other = turned(piece, plan);
  const added = fair && !samePiece(piece, other) ? [piece, other] : [piece];
  return orNull({ ...plan, pieces: [...plan.pieces, ...added] });
}

export function addPiece(
  plan: ArenaPlan,
  piece: Piece,
  fair: boolean,
): ArenaPlan | null {
  return withPieces(plan, piece, fair);
}

/** Without a piece and, when fair, without the one that answers it. */
export function removePiece(
  plan: ArenaPlan,
  index: number,
  fair: boolean,
): ArenaPlan {
  const piece = plan.pieces[index];
  if (!piece) return plan;
  const other = turned(piece, plan);
  return {
    ...plan,
    pieces: plan.pieces.filter(
      (p, i) => i !== index && !(fair && samePiece(p, other)),
    ),
  };
}

/** Moves or turns a piece; it becomes the last one but its twin. */
export function replacePiece(
  plan: ArenaPlan,
  index: number,
  next: Piece,
  fair: boolean,
): ArenaPlan | null {
  if (!plan.pieces[index]) return null;
  return withPieces(removePiece(plan, index, fair), next, fair);
}

/** Where a piece is in a plan, or -1. */
export function indexOf(plan: ArenaPlan, piece: Piece): number {
  return plan.pieces.findIndex((p) => samePiece(p, piece));
}

/** Opens a way out, or closes the one that is there. */
export function toggleDoor(
  plan: ArenaPlan,
  door: Door,
  fair: boolean,
): ArenaPlan | null {
  const other = turnedDoor(door, plan);
  if (plan.doors.some((d) => sameDoor(d, door))) {
    return {
      ...plan,
      doors: plan.doors.filter(
        (d) => !sameDoor(d, door) && !(fair && sameDoor(d, other)),
      ),
    };
  }
  const added =
    fair && !plan.doors.some((d) => sameDoor(d, other))
      ? [door, other]
      : [door];
  return orNull({ ...plan, doors: [...plan.doors, ...added] });
}

export function moveBase(
  plan: ArenaPlan,
  team: Team,
  at: Point,
  fair: boolean,
): ArenaPlan | null {
  const other = team === 'red' ? 'blue' : 'red';
  return orNull({
    ...plan,
    [team]: { x: at.x, y: at.y },
    ...(fair ? { [other]: turnedBase(at, plan) } : {}),
  });
}

/**
 * Another size, by two metres at a time so the middle stays on the grid.
 * What stands in the west or north half stays, the rest moves with its
 * side, and what no longer fits is left out.
 */
export function resized(plan: ArenaPlan, size: MapSize): ArenaPlan {
  const dx = size.widthM - plan.widthM;
  const dy = size.lengthM - plan.lengthM;
  const shift = (middle: number, whole: number, by: number) =>
    middle * 2 === whole ? Math.trunc(by / 2) : middle * 2 > whole ? by : 0;
  const move = <T extends Point>(thing: T, w: number, h: number): T => ({
    ...thing,
    x: thing.x + shift(thing.x + w / 2, plan.widthM, dx),
    y: thing.y + shift(thing.y + h / 2, plan.lengthM, dy),
  });
  let next: ArenaPlan = {
    ...plan,
    widthM: size.widthM,
    lengthM: size.lengthM,
    pieces: [],
    doors: [],
    red: move(plan.red, BASE_M, BASE_M),
    blue: move(plan.blue, BASE_M, BASE_M),
  };
  if (!sound(next)) {
    const y = Math.floor((size.lengthM - BASE_M) / 2);
    const red = { x: 0, y };
    next = { ...next, red, blue: turnedBase(red, size) };
  }
  for (const door of plan.doors) {
    const whole = sideLength(plan, door.side);
    const at =
      door.at +
      shift(door.at + DOOR_M / 2, whole, sideLength(size, door.side) - whole);
    next = orNull({ ...next, doors: [...next.doors, { ...door, at }] }) ?? next;
  }
  const fair = isFair(plan);
  for (const piece of plan.pieces) {
    const { w, h } = pieceBox(piece);
    const moved = move(piece, w, h);
    if (indexOf(next, moved) < 0) next = withPieces(next, moved, fair) ?? next;
  }
  return next;
}

/**
 * Blue's half made the same as red's, which stays as it is. What stands on
 * the line between them counts as red's. Null if the bases then meet.
 */
export function evened(plan: ArenaPlan): ArenaPlan | null {
  const base = middleOf(baseBox(plan.red));
  const middle = { x: plan.widthM / 2, y: plan.lengthM / 2 };
  const [dx, dy] = [base.x - middle.x, base.y - middle.y];
  let next = orNull({
    ...plan,
    pieces: [],
    blue: turnedBase(plan.red, plan),
  });
  for (const piece of plan.pieces) {
    const at = middleOf(pieceBox(piece));
    const onRedsSide = (at.x - middle.x) * dx + (at.y - middle.y) * dy >= 0;
    if (next && onRedsSide && indexOf(next, piece) < 0) {
      next = withPieces(next, piece, true) ?? next;
    }
  }
  return next;
}

/**
 * A wall turned a quarter round, on its middle if there is room, or else on
 * one of its ends. Towers and low cover look the same turned.
 */
export function quarterTurn(
  plan: ArenaPlan,
  index: number,
  fair: boolean,
): { readonly plan: ArenaPlan; readonly piece: Piece } | null {
  const piece = plan.pieces[index];
  if (piece?.kind !== 'wall') return null;
  const across = piece.turn === 'h';
  // From the corner it starts at: its middle first, then its two ends.
  const starts = across
    ? [
        [1, -1],
        [0, 0],
        [WALL_M, 0],
        [0, -WALL_M],
        [WALL_M, -WALL_M],
      ]
    : [
        [-1, 1],
        [0, 0],
        [0, WALL_M],
        [-WALL_M, 0],
        [-WALL_M, WALL_M],
      ];
  for (const [dx, dy] of starts) {
    const next: Piece = {
      kind: 'wall',
      turn: across ? 'v' : 'h',
      x: piece.x + dx,
      y: piece.y + dy,
    };
    const tried = replacePiece(plan, index, next, fair);
    if (tried) return { plan: tried, piece: next };
  }
  return null;
}

/** The piece under a point, the smallest first, or -1. */
export function pieceAt(plan: ArenaPlan, p: Point, reachM = 0.45): number {
  let best = -1;
  let bestSize = Infinity;
  plan.pieces.forEach((piece, i) => {
    const { x, y, w, h } = pieceBox(piece);
    const dx = Math.max(x - p.x, 0, p.x - x - w);
    const dy = Math.max(y - p.y, 0, p.y - y - h);
    const size = w * h;
    if (Math.hypot(dx, dy) <= reachM && size < bestSize) {
      best = i;
      bestSize = size;
    }
  });
  return best;
}

/** Where a new piece goes when someone presses a point of the floor. */
export function pieceUnder(
  kind: Piece['kind'],
  turn: Piece['turn'],
  p: Point,
  size: MapSize,
): Piece {
  const clamp = (value: number, max: number) =>
    Math.max(0, Math.min(max, value));
  if (kind === 'wall') {
    const [w, h] = turn === 'h' ? [WALL_M, 0] : [0, WALL_M];
    return {
      kind,
      turn,
      x: clamp(Math.round(p.x - w / 2), size.widthM - w),
      y: clamp(Math.round(p.y - h / 2), size.lengthM - h),
    };
  }
  return {
    kind,
    turn: 'h',
    x: clamp(Math.floor(p.x), size.widthM - 1),
    y: clamp(Math.floor(p.y), size.lengthM - 1),
  };
}

/** The door someone means when they press near the fence. */
export function doorUnder(p: Point, size: MapSize): Door {
  const ways: [Side, number][] = [
    ['n', p.y],
    ['s', size.lengthM - p.y],
    ['w', p.x],
    ['e', size.widthM - p.x],
  ];
  const [where] = ways.reduce((a, b) => (b[1] < a[1] ? b : a));
  const along = where === 'n' || where === 's' ? p.x : p.y;
  const most = sideLength(size, where) - DOOR_M;
  return {
    side: where,
    at: Math.max(0, Math.min(most, Math.round(along - DOOR_M / 2))),
  };
}

/** The way out someone pressed, or where a new one would go. */
export function doorFor(plan: ArenaPlan, p: Point): Door {
  const door = doorUnder(p, plan);
  const along = door.side === 'n' || door.side === 's' ? p.x : p.y;
  return (
    plan.doors.find(
      (d) => d.side === door.side && along >= d.at && along <= d.at + DOOR_M,
    ) ?? door
  );
}

/** A copy of a piece, in the nearest free place. */
export function copyPiece(
  plan: ArenaPlan,
  index: number,
  fair: boolean,
): { readonly plan: ArenaPlan; readonly piece: Piece } | null {
  const piece = plan.pieces[index];
  if (!piece) return null;
  const around: { x: number; y: number; far: number }[] = [];
  for (let y = 0; y <= plan.lengthM; y++) {
    for (let x = 0; x <= plan.widthM; x++) {
      around.push({ x, y, far: Math.hypot(x - piece.x, y - piece.y) });
    }
  }
  around.sort((a, b) => a.far - b.far);
  for (const { x, y } of around) {
    const next = { ...piece, x, y };
    const tried = addPiece(plan, next, fair);
    if (tried) return { plan: tried, piece: next };
  }
  return null;
}

/**
 * A piece one step further, or the first free place beyond what is in the
 * way: the arrow keys never get stuck behind a wall.
 */
export function stepPiece(
  plan: ArenaPlan,
  index: number,
  step: Point,
  fair: boolean,
): { readonly plan: ArenaPlan; readonly piece: Piece } | null {
  const piece = plan.pieces[index];
  if (!piece || (step.x === 0 && step.y === 0)) return null;
  for (let n = 1; n <= ARENA_LIMITS.maxSideM; n++) {
    const next = { ...piece, x: piece.x + n * step.x, y: piece.y + n * step.y };
    const tried = replacePiece(plan, index, next, fair);
    if (tried) return { plan: tried, piece: next };
  }
  return null;
}

/** The first free place for a new piece, from the middle outwards. */
export function freePlace(
  plan: ArenaPlan,
  kind: Piece['kind'],
  turn: Piece['turn'],
  fair: boolean,
): ArenaPlan | null {
  const middle = { x: plan.widthM / 2, y: plan.lengthM / 2 };
  const places: { p: Point; far: number }[] = [];
  for (let y = 0; y <= plan.lengthM; y++) {
    for (let x = 0; x <= plan.widthM; x++) {
      places.push({ p: { x, y }, far: Math.hypot(x - middle.x, y - middle.y) });
    }
  }
  places.sort((a, b) => a.far - b.far);
  for (const { p } of places) {
    const next = addPiece(plan, { kind, turn, ...p }, fair);
    if (next) return next;
  }
  return null;
}

/** An empty arena: a base at each end and two ways out. */
export function emptyArena(name: string, size: MapSize): ArenaPlan {
  const red = { x: 0, y: Math.floor((size.lengthM - BASE_M) / 2) };
  const door: Door = { side: 'n', at: 1 };
  return {
    v: 1,
    name,
    ...size,
    wallM: 2.2,
    roof: 'open',
    doors: [door, turnedDoor(door, size)],
    pieces: [],
    red,
    blue: turnedBase(red, size),
  };
}
