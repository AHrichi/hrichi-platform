import { distance, lineOfSight, type Point } from '../match/arena';
import { seededRandom } from '../match/simulate';
import { exitWay, narrowGaps } from './checks';
import { addPiece, overlap } from './edit';
import {
  type ArenaPlan,
  baseCentre,
  layoutOf,
  type Piece,
  pieceBox,
} from './plan';

/**
 * "Fill it for me" (ADR-0070): adds walls and cover to a drawing, in pairs,
 * never breaking the rules the checks look at. It draws a few and keeps the
 * one with the shortest views and the best hidden bases. The same seed
 * gives the same arena; the next seed gives another.
 */
const DRAFTS = 6;
/** Pieces for each player: enough to always have something to run to. */
const PER_PLAYER = 1.25;

/** The points people can stand on: everything not touching a piece. */
function freePoints(plan: ArenaPlan): Point[] {
  const cols = plan.widthM + 1;
  const taken = new Set<number>();
  for (const { x, y, w, h } of plan.pieces.map(pieceBox)) {
    for (let j = y; j <= y + h; j++) {
      for (let i = x; i <= x + w; i++) taken.add(j * cols + i);
    }
  }
  const free: Point[] = [];
  for (let y = 1; y < plan.lengthM; y++) {
    for (let x = 1; x < plan.widthM; x++) {
      if (!taken.has(y * cols + x)) free.push({ x, y });
    }
  }
  return free;
}

/** How many separate parts the floor is in: one, when all is well. */
function parts(plan: ArenaPlan, free: readonly Point[]): number {
  const cols = plan.widthM + 1;
  const left = new Set(free.map((p) => p.y * cols + p.x));
  let count = 0;
  for (const start of left) {
    count += 1;
    left.delete(start);
    const next = [start];
    for (let at = next.pop(); at !== undefined; at = next.pop()) {
      for (const dy of [-cols, 0, cols]) {
        for (const dx of [-1, 0, 1]) {
          if (left.delete(at + dy + dx)) next.push(at + dy + dx);
        }
      }
    }
  }
  return count;
}

function faults(plan: ArenaPlan) {
  const boxes = plan.pieces.map(pieceBox);
  return {
    gaps: narrowGaps(plan).length,
    exits: plan.doors.filter((d) =>
      boxes.some((b) => overlap(b, exitWay(plan, d))),
    ).length,
    parts: parts(plan, freePoints(plan)),
  };
}

/** How far people see, and how much of the floor sees into the bases. */
function openness(plan: ArenaPlan): number {
  const layout = layoutOf(plan);
  const free = freePoints(plan);
  const step = Math.max(1, Math.ceil(free.length / 60));
  const some = free.filter((_, i) => i % step === 0);
  let views = 0;
  let far = 0;
  for (let i = 0; i < some.length; i++) {
    for (let j = i + 1; j < some.length; j++) {
      if (lineOfSight(layout, some[i], some[j])) {
        views += 1;
        far += distance(some[i], some[j]);
      }
    }
  }
  const bases = [plan.red, plan.blue].map(baseCentre);
  const outside = some.filter((p) => bases.every((b) => distance(p, b) > 4));
  const watched = outside.filter((p) =>
    bases.some((b) => lineOfSight(layout, p, b)),
  );
  const pairs = (some.length * (some.length - 1)) / 2;
  return (
    far / Math.max(1, pairs) +
    views / Math.max(1, pairs) +
    (8 * watched.length) / Math.max(1, outside.length)
  );
}

function draft(plan: ArenaPlan, players: number, seed: number): ArenaPlan {
  const random = seededRandom(seed);
  const upTo = Math.max(
    plan.pieces.length + 2,
    Math.ceil((players * PER_PLAYER) / 2) * 2,
  );
  const spots: Piece[] = [];
  for (let y = 0; y < plan.lengthM; y++) {
    for (let x = 0; x < plan.widthM; x++) {
      spots.push({ kind: 'wall', turn: 'h', x, y });
      spots.push({ kind: 'wall', turn: 'v', x, y });
      spots.push({ kind: random() < 0.3 ? 'tower' : 'low', turn: 'h', x, y });
    }
  }
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  let next = plan;
  let now = faults(plan);
  for (const spot of spots) {
    if (next.pieces.length >= upTo) break;
    const tried = addPiece(next, spot, true);
    if (!tried) continue;
    const then = faults(tried);
    if (
      then.gaps <= now.gaps &&
      then.exits <= now.exits &&
      then.parts <= now.parts
    ) {
      next = tried;
      now = then;
    }
  }
  return next;
}

export function fillArena(
  plan: ArenaPlan,
  players: number,
  seed: number,
): ArenaPlan {
  let best = plan;
  let least = Infinity;
  for (let i = 0; i < DRAFTS; i++) {
    const tried = draft(plan, players, seed * DRAFTS + i);
    const open = openness(tried);
    if (open < least) {
      best = tried;
      least = open;
    }
  }
  return best;
}
