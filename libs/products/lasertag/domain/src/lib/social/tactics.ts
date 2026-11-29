import * as v from 'valibot';

/**
 * The tactic board: the arena with markers, arrows and zones that everyone
 * in a meeting sees move live. Positions are on a 0–1000 grid across the
 * map, so the board works before the warehouse is measured. There is no
 * free text on the board: nothing to moderate, safe for minors.
 *
 * Every change is an op; the live room applies ops in the order it gets
 * them and sends each to everyone, with the version it made.
 */
export const BOARD_SIZE = 1000;
export const BOARD_ITEMS_MAX = 120;

export type Tone = 'ally' | 'enemy' | 'objective';
export const TONES: readonly Tone[] = ['ally', 'enemy', 'objective'];

const coord = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(BOARD_SIZE),
);
const id = v.pipe(v.string(), v.regex(/^[a-z0-9]{4,16}$/));
const tone = v.picklist(['ally', 'enemy', 'objective']);

const MarkerSchema = v.object({
  id,
  kind: v.literal('marker'),
  tone,
  x: coord,
  y: coord,
});
const ArrowSchema = v.object({
  id,
  kind: v.literal('arrow'),
  tone,
  x: coord,
  y: coord,
  x2: coord,
  y2: coord,
});
const ZoneSchema = v.object({
  id,
  kind: v.literal('zone'),
  tone,
  x: coord,
  y: coord,
  w: v.pipe(coord, v.minValue(20)),
  h: v.pipe(coord, v.minValue(20)),
});
export const BoardItemSchema = v.variant('kind', [
  MarkerSchema,
  ArrowSchema,
  ZoneSchema,
]);
export type BoardItem = v.InferOutput<typeof BoardItemSchema>;

export const BoardOpSchema = v.variant('op', [
  v.object({ op: v.literal('add'), item: BoardItemSchema }),
  v.object({ op: v.literal('move'), id, x: coord, y: coord }),
  v.object({ op: v.literal('remove'), id }),
  v.object({ op: v.literal('clear') }),
]);
export type BoardOp = v.InferOutput<typeof BoardOpSchema>;

export interface BoardState {
  readonly version: number;
  readonly items: readonly BoardItem[];
}

export const EMPTY_BOARD: BoardState = { version: 0, items: [] };

export type BoardProblem = 'full' | 'duplicate' | 'missing';

const clamp = (n: number) => Math.max(0, Math.min(BOARD_SIZE, Math.round(n)));

/** The board after one op, or why the op doesn't apply. */
export function applyOp(
  state: BoardState,
  op: BoardOp,
): BoardState | BoardProblem {
  const next = (items: readonly BoardItem[]): BoardState => ({
    version: state.version + 1,
    items,
  });
  switch (op.op) {
    case 'add': {
      if (state.items.length >= BOARD_ITEMS_MAX) return 'full';
      if (state.items.some((i) => i.id === op.item.id)) return 'duplicate';
      return next([...state.items, op.item]);
    }
    case 'move': {
      const item = state.items.find((i) => i.id === op.id);
      if (!item) return 'missing';
      const moved: BoardItem =
        item.kind === 'arrow'
          ? {
              ...item,
              x: op.x,
              y: op.y,
              x2: clamp(item.x2 + op.x - item.x),
              y2: clamp(item.y2 + op.y - item.y),
            }
          : item.kind === 'zone'
            ? {
                ...item,
                x: Math.min(op.x, BOARD_SIZE - item.w),
                y: Math.min(op.y, BOARD_SIZE - item.h),
              }
            : { ...item, x: op.x, y: op.y };
      return next(state.items.map((i) => (i.id === op.id ? moved : i)));
    }
    case 'remove': {
      if (!state.items.some((i) => i.id === op.id)) return 'missing';
      return next(state.items.filter((i) => i.id !== op.id));
    }
    case 'clear':
      return next([]);
  }
}

/** What a client sends the live room, and what the room sends back. */
export const BoardClientMessageSchema = v.object({
  type: v.literal('op'),
  op: BoardOpSchema,
});
export type BoardServerMessage =
  | {
      readonly type: 'state';
      readonly state: BoardState;
      readonly present: number;
    }
  | {
      readonly type: 'op';
      readonly op: BoardOp;
      readonly version: number;
      readonly by: string;
    }
  | { readonly type: 'present'; readonly present: number }
  | {
      readonly type: 'refused';
      readonly problem: BoardProblem | 'invalid' | 'busy';
    };

/** A board's text alternative: how many of each, for screen readers. */
export function boardSummary(
  state: BoardState,
): Record<BoardItem['kind'], Record<Tone, number>> {
  const out = {
    marker: { ally: 0, enemy: 0, objective: 0 },
    arrow: { ally: 0, enemy: 0, objective: 0 },
    zone: { ally: 0, enemy: 0, objective: 0 },
  };
  for (const item of state.items) out[item.kind][item.tone] += 1;
  return out;
}
