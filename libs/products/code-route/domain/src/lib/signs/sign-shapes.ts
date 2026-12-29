import type {
  GoodsGround,
  SignDrawing,
  SignInk,
  SignMark,
  SignPlate,
} from './sign-drawings';
import { GLYPHS, type GlyphPath } from './sign-glyphs';

/**
 * A sign as a flat list of shapes, back to front, on a 100-unit square: an
 * SVG and a canvas (the signs along the simulator's road) both draw it.
 */
export type SignShape =
  | {
      readonly kind: 'path';
      readonly d: string;
      readonly fill?: SignInk;
      readonly stroke?: SignInk;
      readonly width?: number;
      /** Applied as move, then turn, then stretch. */
      readonly at?: SignPlacement;
    }
  | {
      readonly kind: 'words';
      readonly words: string;
      readonly size: number;
      readonly ink: SignInk;
      readonly at: SignPlacement;
    };

export interface SignPlacement {
  readonly x: number;
  readonly y: number;
  /** Degrees, clockwise. */
  readonly turn: number;
  readonly scaleX: number;
  readonly scaleY: number;
}

const TRIANGLE = 'M50 9L94 86H6Z';
const OCTAGON = 'M31 4H69L96 31V69L69 96H31L4 69V31Z';
const DIAMOND = 'M50 4L96 50L50 96L4 50Z';
const SQUARE = 'M10 4H90Q96 4 96 10V90Q96 96 90 96H10Q4 96 4 90V10Q4 4 10 4Z';
const circle = (r: number): string =>
  `M${50 - r} 50a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

type PathShape = Extract<SignShape, { kind: 'path' }>;
const path = (d: string, look: Omit<PathShape, 'kind' | 'd'>): PathShape => ({
  kind: 'path',
  d,
  ...look,
});

const PLATES: Readonly<Record<SignPlate, readonly SignShape[]>> = {
  danger: [path(TRIANGLE, { fill: 'white', stroke: 'red', width: 9 })],
  temporary: [path(TRIANGLE, { fill: 'yellow', stroke: 'red', width: 9 })],
  yield: [path('M50 91L6 14H94Z', { fill: 'white', stroke: 'red', width: 11 })],
  stop: [
    path(OCTAGON, { fill: 'red' }),
    path('M33 9H67L91 33V67L67 91H33L9 67V33Z', { stroke: 'white', width: 3 }),
  ],
  diamond: [
    path(DIAMOND, { fill: 'white', stroke: 'black', width: 2 }),
    path('M50 18L82 50L50 82L18 50Z', { fill: 'yellow' }),
  ],
  ban: [path(circle(42), { fill: 'white', stroke: 'red', width: 9 })],
  noEntry: [
    path(circle(46), { fill: 'red' }),
    path('M20 41H80V59H20Z', { fill: 'white' }),
  ],
  noParking: [path(circle(42), { fill: 'blue', stroke: 'red', width: 9 })],
  order: [path(circle(45), { fill: 'blue', stroke: 'white', width: 3 })],
  endBan: [path(circle(45), { fill: 'white', stroke: 'black', width: 2.5 })],
  guide: [path(SQUARE, { fill: 'blue', stroke: 'white', width: 3 })],
  green: [path(SQUARE, { fill: 'green', stroke: 'white', width: 3 })],
  service: [
    path(SQUARE, { fill: 'blue', stroke: 'white', width: 3 }),
    path('M17 17H83V83H17Z', { fill: 'white' }),
  ],
  panel: [path(SQUARE, { fill: 'white', stroke: 'black', width: 2.5 })],
  goods: [],
};

/** The bar from the top right to the bottom left, as wide as the plate. */
const strike = (plate: SignPlate, ink: SignInk): SignShape => {
  const [d, width] =
    plate === 'endBan'
      ? ['M80 20L20 80', 9]
      : plate === 'ban'
        ? ['M20 20L80 80', 8]
        : plate === 'noParking'
          ? ['M20 20L80 80', 9]
          : plate === 'diamond'
            ? ['M72 28L28 72', 7]
            : plate === 'order'
              ? ['M81 19L19 81', 8]
              : ['M92 8L8 92', 7];
  return path(d, { stroke: ink, width });
};

function goodsGround({ top, bottom, stripes }: GoodsGround): SignShape[] {
  return [
    path(DIAMOND, { fill: top }),
    ...(bottom === top ? [] : [path('M4 50H96L50 96Z', { fill: bottom })]),
    ...(stripes
      ? [
          path('M25 29V71M37.5 17V83M50 6V94M62.5 17V83M75 29V71', {
            stroke: stripes,
            width: 5,
          }),
        ]
      : []),
    path(DIAMOND, { stroke: 'black', width: 2.5 }),
  ];
}

const HERE: SignPlacement = { x: 0, y: 0, turn: 0, scaleX: 1, scaleY: 1 };

/** Puts a shape of a smaller sign where that sign stands. */
function within(outer: SignPlacement, shape: SignShape): SignShape {
  const at = shape.at ?? HERE;
  const placed: SignPlacement = {
    x: outer.x + at.x * outer.scaleX,
    y: outer.y + at.y * outer.scaleY,
    turn: at.turn,
    scaleX: at.scaleX * outer.scaleX,
    scaleY: at.scaleY * outer.scaleY,
  };
  return { ...shape, at: placed };
}

function markShapes(mark: SignMark): SignShape[] {
  if ('sign' in mark) {
    const { x, y, scale } = mark;
    const outer: SignPlacement = {
      x: x - 50 * scale,
      y: y - 50 * scale,
      turn: 0,
      scaleX: scale,
      scaleY: scale,
    };
    return signShapes(mark.sign).map((shape) => within(outer, shape));
  }
  if ('words' in mark) {
    const { words, size, ink, x, y } = mark;
    return [{ kind: 'words', words, size, ink, at: { ...HERE, x, y } }];
  }
  const { glyph, ink, scale, flip, x, y, turn = 0 } = mark;
  const at = { x, y, turn, scaleX: flip ? -scale : scale, scaleY: scale };
  return (GLYPHS[glyph] as readonly GlyphPath[]).map((part) =>
    path(
      part.d,
      part.fill ? { fill: ink, at } : { stroke: ink, width: part.width, at },
    ),
  );
}

export function signShapes(sign: SignDrawing): readonly SignShape[] {
  const marks = (sign.marks ?? []).flatMap(markShapes);
  const bar = sign.strike ? [strike(sign.plate, sign.strike)] : [];
  return [
    ...PLATES[sign.plate],
    ...(sign.ground ? goodsGround(sign.ground) : []),
    // The dates on a no-parking sign are written over its bar.
    ...(sign.plate === 'noParking' ? [...bar, ...marks] : [...marks, ...bar]),
  ];
}
