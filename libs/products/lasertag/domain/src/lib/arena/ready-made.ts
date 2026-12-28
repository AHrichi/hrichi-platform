import { samePiece, turned, turnedDoor } from './edit';
import { type ArenaPlan, BASE_M, type Door, type Piece } from './plan';

/**
 * Layouts to start from (ADR-0070). Half of each is written down; the other
 * half is the same, turned round the middle, so neither base is better.
 * They were drawn with `fillArena`, tried with simulated games and kept for
 * hiding the bases best; the tests hold them to every check.
 */
export const READY_MADE = [
  'starter',
  'zigzag',
  'halls',
  'ring',
  'big-top',
] as const;
export type ReadyMadeId = (typeof READY_MADE)[number];

export interface ReadyMade {
  readonly id: ReadyMadeId;
  /** Players it is made for, both teams together. */
  readonly players: number;
  readonly plan: ArenaPlan;
}

const h = (x: number, y: number): Piece => ({ kind: 'wall', x, y, turn: 'h' });
const v = (x: number, y: number): Piece => ({ kind: 'wall', x, y, turn: 'v' });
const low = (x: number, y: number): Piece => ({ kind: 'low', x, y, turn: 'h' });
const tower = (x: number, y: number): Piece => ({
  kind: 'tower',
  x,
  y,
  turn: 'h',
});

interface Half {
  readonly players: number;
  readonly name: string;
  readonly widthM: number;
  readonly lengthM: number;
  readonly red: { readonly x: number; readonly y: number };
  readonly door: Door;
  /** One of each pair. */
  readonly pieces: readonly Piece[];
}

const HALVES: Readonly<Record<ReadyMadeId, Half>> = {
  // For the first six kits: up in an evening, on half a tennis court.
  starter: {
    players: 6,
    name: 'Starter',
    widthM: 10,
    lengthM: 10,
    red: { x: 0, y: 0 },
    door: { side: 's', at: 1 },
    pieces: [h(0, 3), v(7, 0), tower(5, 4), tower(7, 7)],
  },
  // The tournament's: twelve walls on 20 m by 10 m.
  zigzag: {
    players: 12,
    name: 'Zigzag',
    widthM: 20,
    lengthM: 10,
    red: { x: 0, y: 4 },
    door: { side: 'n', at: 1 },
    pieces: [
      h(3, 2),
      h(15, 6),
      h(18, 2),
      v(6, 6),
      v(10, 3),
      v(11, 6),
      low(10, 6),
      tower(4, 9),
    ],
  },
  // Two long walls make two halls, with doors where they stop.
  halls: {
    players: 12,
    name: 'Two halls',
    widthM: 20,
    lengthM: 12,
    red: { x: 0, y: 5 },
    door: { side: 'n', at: 1 },
    pieces: [
      h(5, 0),
      v(5, 3),
      v(6, 7),
      v(9, 2),
      v(11, 6),
      v(18, 6),
      low(5, 11),
      tower(6, 6),
    ],
  },
  // The circus: a ring of low cover, a mast in the middle.
  ring: {
    players: 14,
    name: 'The ring',
    widthM: 20,
    lengthM: 16,
    red: { x: 0, y: 7 },
    door: { side: 'n', at: 1 },
    pieces: [
      low(8, 3),
      low(11, 3),
      low(6, 6),
      low(6, 9),
      tower(9, 7),
      v(4, 7),
      h(2, 7),
      h(18, 7),
      v(13, 5),
      low(16, 15),
    ],
  },
  // For a festival: twenty players, and room to run.
  'big-top': {
    players: 20,
    name: 'Big top',
    widthM: 30,
    lengthM: 16,
    red: { x: 0, y: 7 },
    door: { side: 'n', at: 1 },
    pieces: [
      h(20, 10),
      h(21, 2),
      v(13, 4),
      v(15, 6),
      v(19, 3),
      v(20, 14),
      v(24, 3),
      v(27, 8),
      low(3, 2),
      low(16, 2),
      low(21, 4),
      low(24, 3),
      tower(24, 11),
    ],
  },
};

function whole(half: Half): ArenaPlan {
  const { name, widthM, lengthM, red, door } = half;
  const size = { widthM, lengthM };
  return {
    v: 1,
    name,
    widthM,
    lengthM,
    wallM: 2.2,
    roof: 'open',
    doors: [door, turnedDoor(door, size)],
    pieces: half.pieces.flatMap((p) => {
      const other = turned(p, size);
      return samePiece(p, other) ? [p] : [p, other];
    }),
    red: { ...red },
    blue: { x: widthM - red.x - BASE_M, y: lengthM - red.y - BASE_M },
  };
}

export const readyMade = (id: ReadyMadeId): ReadyMade => ({
  id,
  players: HALVES[id].players,
  plan: whole(HALVES[id]),
});

export const READY_MADE_ARENAS: readonly ReadyMade[] =
  READY_MADE.map(readyMade);
