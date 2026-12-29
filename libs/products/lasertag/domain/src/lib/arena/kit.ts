import type { MapSize } from '../venue';
import { type ArenaPlan, DOOR_M, SIDES, sideLength, WALL_M } from './plan';

/**
 * What to buy for a drawing, and what holds it in the wind (ADR-0070).
 * Quantities only: prices are the owner's, typed and kept on their device.
 */
export type SupplyGroup = 'fence' | 'inside' | 'roof' | 'light' | 'safety';
export type SupplyUnit = 'piece' | 'm' | 'm2';

export const SUPPLIES = [
  { id: 'post', group: 'fence', unit: 'piece' },
  { id: 'brace', group: 'fence', unit: 'piece' },
  { id: 'weight', group: 'fence', unit: 'piece' },
  { id: 'rail', group: 'fence', unit: 'm' },
  { id: 'fence-cloth', group: 'fence', unit: 'm2' },
  { id: 'tie', group: 'fence', unit: 'piece' },
  { id: 'wall-frame', group: 'inside', unit: 'piece' },
  { id: 'tower-frame', group: 'inside', unit: 'piece' },
  { id: 'inner-cloth', group: 'inside', unit: 'm2' },
  { id: 'drum', group: 'inside', unit: 'piece' },
  { id: 'floor-tape', group: 'inside', unit: 'm' },
  { id: 'roof-net', group: 'roof', unit: 'm2' },
  { id: 'roof-sheet', group: 'roof', unit: 'm2' },
  { id: 'roof-rope', group: 'roof', unit: 'm' },
  { id: 'tent-hire', group: 'roof', unit: 'm2' },
  { id: 'lamp', group: 'light', unit: 'piece' },
  { id: 'cable', group: 'light', unit: 'm' },
  { id: 'breaker', group: 'light', unit: 'piece' },
  { id: 'curtain', group: 'light', unit: 'piece' },
  { id: 'exit-sign', group: 'safety', unit: 'piece' },
  { id: 'safety-lamp', group: 'safety', unit: 'piece' },
  { id: 'extinguisher', group: 'safety', unit: 'piece' },
  { id: 'first-aid', group: 'safety', unit: 'piece' },
  { id: 'rules-board', group: 'safety', unit: 'piece' },
] as const satisfies readonly {
  readonly id: string;
  readonly group: SupplyGroup;
  readonly unit: SupplyUnit;
}[];
export type SupplyId = (typeof SUPPLIES)[number]['id'];

/** Posts stand at most this far apart along the fence. */
export const BAY_M = 2.5;
/** A bag of sand or a can of water someone can carry. */
export const WEIGHT_KG = 20;
/** Cloth is folded round the frames and overlaps at the posts. */
const HEMS = 1.1;
/** Whole square metres, whatever 200 × 1.1 comes to in a computer. */
const clothM2 = (m2: number) => Math.ceil(m2 * HEMS - 1e-6);

export const fenceLength = (size: MapSize) => 2 * (size.widthM + size.lengthM);

/**
 * A post in each corner, one on each side of every door, and enough between
 * them that no cloth is wider than a bay.
 */
export function postsOf(
  plan: Pick<ArenaPlan, 'widthM' | 'lengthM' | 'doors'>,
): number {
  let posts = 4;
  for (const side of SIDES) {
    const length = sideLength(plan, side);
    const doors = plan.doors
      .filter((door) => door.side === side)
      .map((door) => door.at)
      .sort((a, b) => a - b);
    // A door in a corner, or beside another door, shares its post.
    const ends = new Set([
      0,
      length,
      ...doors.flatMap((at) => [at, at + DOOR_M]),
    ]);
    posts += ends.size - 2;
    let from = 0;
    for (const to of [...doors, length]) {
      posts += Math.max(0, Math.ceil((to - from) / BAY_M) - 1);
      from = to + DOOR_M;
    }
  }
  return posts;
}

export interface Anchoring {
  /** The strongest gust the arena stays up in. */
  readonly windKmh: number;
  /** How far behind its post a brace meets the ground. */
  readonly braceM: number;
}
export const ANCHORING_START: Anchoring = { windKmh: 40, braceM: 1.5 };

/**
 * The wind on one bay of cloth and the weight that keeps its post standing:
 * pressure 0.613 v², 1.2 for a flat wall, pushing at half its height, and
 * half as much weight again. A rough sum to plan with, never a proof.
 */
export function holdBay(
  wallM: number,
  { windKmh, braceM }: Anchoring,
): { readonly pushN: number; readonly weightKg: number } {
  const speed = windKmh / 3.6;
  const push = 1.2 * 0.613 * speed * speed * BAY_M * wallM;
  const weight = ((push * wallM) / 2 / braceM / 9.81) * 1.5;
  return { pushN: Math.round(push), weightKg: Math.round(weight) };
}

export const weightsPerPost = (plan: ArenaPlan, how: Anchoring) =>
  Math.ceil(holdBay(plan.wallM, how).weightKg / WEIGHT_KG);

export interface SupplyLine {
  readonly id: SupplyId;
  readonly group: SupplyGroup;
  readonly unit: SupplyUnit;
  readonly qty: number;
}

/** Everything one arena takes; lines it doesn't need are left out. */
export function suppliesFor(plan: ArenaPlan, how: Anchoring): SupplyLine[] {
  const count = (kind: ArenaPlan['pieces'][number]['kind']) =>
    plan.pieces.filter((p) => p.kind === kind).length;
  const [walls, towers, lows] = [count('wall'), count('tower'), count('low')];
  const round = fenceLength(plan);
  const area = plan.widthM * plan.lengthM;
  const posts = postsOf(plan);
  const doors = plan.doors.length;
  // Light falls in at the doors: two curtains, one behind the other.
  const dark = plan.roof === 'sheet' || plan.roof === 'tent';
  const roofM2 = clothM2(area);
  const across =
    (Math.ceil(plan.widthM / BAY_M) + 1) * plan.lengthM +
    (Math.ceil(plan.lengthM / BAY_M) + 1) * plan.widthM;
  const qty: Record<SupplyId, number> = {
    post: posts,
    brace: posts,
    // Every inner wall and tower stands on its own two feet.
    weight: posts * weightsPerPost(plan, how) + 2 * (walls + towers),
    rail: round * 2,
    'fence-cloth': clothM2(round * plan.wallM),
    tie: round * 4,
    'wall-frame': walls,
    'tower-frame': towers,
    'inner-cloth': clothM2((walls * WALL_M + towers * 4) * plan.wallM),
    drum: lows * 2,
    'floor-tape': round + 16,
    'roof-net': plan.roof === 'net' ? roofM2 : 0,
    'roof-sheet': plan.roof === 'sheet' ? roofM2 : 0,
    'roof-rope': plan.roof === 'net' || plan.roof === 'sheet' ? across : 0,
    'tent-hire': plan.roof === 'tent' ? area : 0,
    lamp: Math.max(4, Math.ceil(area / 25)),
    cable: round,
    breaker: 1,
    curtain: doors * (dark ? 2 : 1),
    'exit-sign': doors,
    'safety-lamp': doors + Math.ceil(area / 50),
    extinguisher: Math.max(2, doors),
    'first-aid': 1,
    'rules-board': 2,
  };
  return SUPPLIES.map((s) => ({ ...s, qty: qty[s.id] })).filter(
    (line) => line.qty > 0,
  );
}

export interface SupplyCost {
  readonly total: number;
  /** Lines without a price yet: the total leaves them out. */
  readonly missing: number;
}

export function supplyCost(
  lines: readonly SupplyLine[],
  prices: Readonly<Partial<Record<SupplyId, number>>>,
): SupplyCost {
  let total = 0;
  let missing = 0;
  for (const { id, qty } of lines) {
    const price = prices[id];
    if (price === undefined) missing += 1;
    else total += price * qty;
  }
  return { total, missing };
}

/** The jobs of a set-up, in order, in minutes of one person's work. */
export const SET_UP_JOBS = [
  'mark',
  'posts',
  'weights',
  'cloth',
  'inside',
  'roof',
  'lights',
  'check',
] as const;
export type SetUpJob = (typeof SET_UP_JOBS)[number];

/** A first guess, before anyone has timed a real one. */
export function setUpWork(
  plan: ArenaPlan,
  how: Anchoring,
): { readonly job: SetUpJob; readonly minutes: number }[] {
  const lines = new Map(suppliesFor(plan, how).map((l) => [l.id, l.qty]));
  const qty = (id: SupplyId) => lines.get(id) ?? 0;
  const work: Record<SetUpJob, number> = {
    mark: 15 + fenceLength(plan) / 4,
    posts: qty('post') * 5,
    weights: qty('weight') * 2,
    cloth: qty('fence-cloth') / 2,
    inside: qty('wall-frame') * 6 + qty('tower-frame') * 8 + qty('drum') * 3,
    roof: (qty('roof-net') + qty('roof-sheet')) / 2,
    lights: qty('lamp') * 5 + qty('safety-lamp') * 3 + qty('curtain') * 4,
    check: 20,
  };
  return SET_UP_JOBS.map((job) => ({
    job,
    minutes: Math.round(work[job]),
  })).filter((j) => j.minutes > 0);
}

/** Minutes until it stands, with so many people. */
export function setUpMinutes(
  plan: ArenaPlan,
  how: Anchoring,
  people: number,
): number {
  const total = setUpWork(plan, how).reduce((sum, j) => sum + j.minutes, 0);
  return Math.ceil(total / Math.max(1, people) / 5) * 5;
}
