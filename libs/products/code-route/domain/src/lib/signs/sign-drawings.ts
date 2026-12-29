import type { GlyphName } from './sign-glyphs';
import type { SignCode } from './sign-words';

/** The sign's shape and ground, on a 100-unit square. */
export type SignPlate =
  | 'danger'
  | 'temporary'
  | 'yield'
  | 'stop'
  | 'diamond'
  | 'ban'
  | 'noEntry'
  | 'noParking'
  | 'order'
  | 'endBan'
  | 'guide'
  | 'green'
  | 'service'
  | 'panel'
  | 'goods';

export type SignInk =
  'black' | 'white' | 'red' | 'blue' | 'green' | 'yellow' | 'orange';

export type SignMark =
  | {
      readonly glyph: GlyphName;
      readonly x: number;
      readonly y: number;
      readonly scale: number;
      readonly ink: SignInk;
      readonly turn?: number;
      readonly flip?: true;
    }
  | {
      readonly words: string;
      readonly x: number;
      readonly y: number;
      readonly size: number;
      readonly ink: SignInk;
    }
  | {
      /** A smaller sign shown on this one. */
      readonly sign: SignDrawing;
      readonly x: number;
      readonly y: number;
      readonly scale: number;
    };

/** A goods label's colours: the top half, the bottom one, or stripes. */
export interface GoodsGround {
  readonly top: SignInk;
  readonly bottom: SignInk;
  readonly stripes?: SignInk;
}

export interface SignDrawing {
  readonly plate: SignPlate;
  readonly marks?: readonly SignMark[];
  /** The bar across the sign: what it announces is over, or banned. */
  readonly strike?: 'black' | 'red';
  readonly ground?: GoodsGround;
}

interface Placed {
  readonly x?: number;
  readonly y?: number;
  readonly scale?: number;
  readonly ink?: SignInk;
  readonly turn?: number;
  readonly flip?: true;
}

const g = (glyph: GlyphName, at: Placed = {}): SignMark => ({
  glyph,
  x: 50,
  y: 50,
  scale: 1,
  ink: 'black',
  ...at,
});
const t = (
  words: string,
  size: number,
  at: { x?: number; y?: number; ink?: SignInk } = {},
): SignMark => ({ words, size, x: 50, y: 50, ink: 'black', ...at });
const small = (
  sign: SignDrawing,
  at: { x?: number; y?: number; scale?: number } = {},
): SignMark => ({ sign, x: 50, y: 50, scale: 0.6, ...at });

/** Triangles carry their picture a little below the middle. */
const inTriangle = (at: Placed): Placed => ({ y: 60, scale: 0.82, ...at });
const danger = (glyph: GlyphName, at: Placed = {}): SignDrawing => ({
  plate: 'danger',
  marks: [g(glyph, inTriangle(at))],
});
const temporary = (...marks: SignMark[]): SignDrawing => ({
  plate: 'temporary',
  marks,
});
const ban = (...marks: SignMark[]): SignDrawing => ({ plate: 'ban', marks });
const banned = (...marks: SignMark[]): SignDrawing => ({
  plate: 'ban',
  marks,
  strike: 'red',
});
const order = (...marks: SignMark[]): SignDrawing => ({
  plate: 'order',
  marks,
});
const guide = (...marks: SignMark[]): SignDrawing => ({
  plate: 'guide',
  marks,
});
const service = (...marks: SignMark[]): SignDrawing => ({
  plate: 'service',
  marks,
});
const over = (sign: SignDrawing): SignDrawing => ({ ...sign, strike: 'red' });
const noLonger = (...marks: SignMark[]): SignDrawing => ({
  plate: 'endBan',
  marks,
  strike: 'black',
});
const zone = (...marks: SignMark[]): SignDrawing => ({
  plate: 'panel',
  marks,
});
const zoneOver = (...marks: SignMark[]): SignDrawing => ({
  plate: 'panel',
  marks,
  strike: 'black',
});
const DARK: ReadonlySet<SignInk> = new Set(['black', 'blue', 'red', 'green']);
const goods = (
  number: string,
  ground: GoodsGround,
  ...marks: SignMark[]
): SignDrawing => ({
  plate: 'goods',
  ground,
  marks: [
    ...marks,
    t(number, 13, {
      y: 82,
      ink: DARK.has(ground.bottom) ? 'white' : 'black',
    }),
  ],
});

const white: Placed = { ink: 'white' };
const WAY = { scale: 1.15, ink: 'white' } as const;
const LIGHTS: readonly SignMark[] = [
  g('dot', { y: 41, scale: 1.05, ink: 'red' }),
  g('dot', { y: 58, scale: 1.05, ink: 'orange' }),
  g('dot', { y: 75, scale: 1.05, ink: 'green' }),
];
const NO_PARKING: SignDrawing = { plate: 'noParking', strike: 'red' };
const parkingFrom = (days: string): SignDrawing => ({
  plate: 'noParking',
  marks: [t(days, 17, { ink: 'white' })],
  strike: 'red',
});
const speed = (kmh: string): SignDrawing => ban(t(kmh, 40));
const P = (...marks: SignMark[]): SignDrawing =>
  guide(t('P', 46, { y: 36, ink: 'white' }), ...marks);
const DEAD_END: readonly SignMark[] = [
  g('deadEnd', { y: 54, scale: 1.1, ink: 'white' }),
  g('bar', { y: 42, scale: 1.1, ink: 'red' }),
];
const ORANGE = { top: 'orange', bottom: 'orange' } as const;
const WHITE = { top: 'white', bottom: 'white' } as const;
const RED = { top: 'red', bottom: 'red' } as const;
const GOODS_AT = { y: 36, scale: 0.85 } as const;

/** How each sign is drawn, from its shape and a few shared pictures. */
export const SIGN_DRAWINGS: Readonly<Record<SignCode, SignDrawing>> = {
  a1a: danger('bend'),
  a1b: danger('bend', { flip: true }),
  a1c: danger('bends'),
  a1d: danger('bends', { flip: true }),
  a2a: danger('bumps', { y: 62 }),
  a2b: danger('bump', { y: 62 }),
  a3: danger('narrows'),
  a3a: danger('narrowsRight'),
  a3b: danger('narrowsRight', { flip: true }),
  a4: danger('skid'),
  a6: danger('drawbridge'),
  a7: danger('fence', { y: 63 }),
  a8: danger('train', { y: 62 }),
  a13a: danger('children', { y: 61 }),
  a13b: {
    plate: 'danger',
    marks: [
      g('walker', { y: 56, scale: 0.72 }),
      g('crossing', { y: 62, scale: 0.8 }),
    ],
  },
  a14: danger('mark', { scale: 0.95 }),
  a15a1: danger('cow', { y: 63 }),
  a15a2: danger('sheep', { y: 63 }),
  a15b: danger('deer', { y: 62 }),
  a15c: danger('rider', { y: 60 }),
  a16: {
    plate: 'danger',
    marks: [g('slope', { y: 66, scale: 0.9 }), t('10%', 14, { x: 55, y: 53 })],
  },
  a17: { plate: 'danger', marks: LIGHTS },
  a18: {
    plate: 'danger',
    marks: [
      g('arrow', { x: 60, y: 62, scale: 0.72 }),
      g('arrow', { x: 40, y: 62, scale: 0.72, turn: 180 }),
    ],
  },
  a19: danger('rocks', { y: 62 }),
  a20: {
    plate: 'danger',
    marks: [
      g('car', { x: 54, y: 53, scale: 0.55, turn: 28 }),
      g('quay', { x: 48, y: 63, scale: 0.8 }),
      g('waves', { x: 60, y: 66, scale: 0.7 }),
    ],
  },
  a21: danger('bicycle', { y: 63 }),
  a23: danger('plane', { y: 60 }),
  a24: danger('windsock', { x: 48, y: 61 }),

  ab1: danger('cross', { y: 61 }),
  ab2: danger('crossroads', { y: 59 }),
  ab3a: { plate: 'yield' },
  ab3b: {
    plate: 'panel',
    marks: [
      small({ plate: 'yield' }, { y: 40, scale: 0.62 }),
      t('150 m', 18, { y: 82 }),
    ],
  },
  ab4: { plate: 'stop', marks: [t('STOP', 27, { ink: 'white' })] },
  ab6: { plate: 'diamond' },
  ab7: { plate: 'diamond', strike: 'black' },
  ab25: {
    plate: 'danger',
    marks: [0, 120, 240].map((turn) =>
      g('around', { y: 62, scale: 0.78, turn }),
    ),
  },

  ak3: temporary(g('narrows', inTriangle({}))),
  ak4: temporary(g('skid', inTriangle({}))),
  ak5: temporary(g('worker', inTriangle({ y: 61 }))),
  ak14: temporary(g('mark', inTriangle({ scale: 0.95 }))),
  ak17: temporary(...LIGHTS),
  ak22: temporary(
    g('car', { x: 55, y: 66, scale: 0.72 }),
    g('gravel', { x: 46, y: 60, scale: 0.8 }),
  ),
  ak30: temporary(
    g('carFront', { y: 45, scale: 0.42 }),
    g('carFront', { y: 58, scale: 0.55 }),
    g('carFront', { y: 74, scale: 0.68 }),
  ),
  ak31: temporary(
    g('car', { x: 37, y: 69, scale: 0.6 }),
    g('car', { x: 63, y: 61, scale: 0.6, turn: -38, flip: true }),
  ),
  ak32: temporary(
    g('carFront', { y: 71, scale: 0.6 }),
    g('fog', { y: 55, scale: 0.62 }),
  ),

  b0: ban(),
  b1: { plate: 'noEntry' },
  b2a: banned(g('turn', { flip: true })),
  b2b: banned(g('turn')),
  b2c: banned(g('uTurn')),
  b3: ban(
    g('carFront', { x: 34, y: 52, scale: 0.85, ink: 'red' }),
    g('carFront', { x: 66, y: 52, scale: 0.85 }),
  ),
  b3a: ban(
    g('lorryFront', { x: 34, scale: 0.85, ink: 'red' }),
    g('carFront', { x: 66, y: 52, scale: 0.85 }),
  ),
  b4: ban(
    t('ديوانة', 18, { y: 34 }),
    g('bar', { y: 63, scale: 1.3 }),
    t('DOUANE', 13, { y: 65 }),
  ),
  b5a: ban(
    t('حرس وطني', 15, { y: 34 }),
    g('bar', { y: 63, scale: 1.3 }),
    t('GARDE', 14, { y: 65 }),
  ),
  b5b: ban(
    t('شرطة', 19, { y: 33 }),
    g('bar', { y: 63, scale: 1.3 }),
    t('POLICE', 14, { y: 65 }),
  ),
  b5c: ban(
    t('استخلاص', 16, { y: 34 }),
    g('bar', { y: 63, scale: 1.3 }),
    t('PÉAGE', 14, { y: 65 }),
  ),
  b6a1: NO_PARKING,
  b6a2: parkingFrom('1-15'),
  b6a3: parkingFrom('16-31'),
  b6b2: zone(
    t('ZONE', 16, { y: 17 }),
    small(parkingFrom('1-15'), { x: 30, y: 58, scale: 0.44 }),
    small(parkingFrom('16-31'), { x: 70, y: 58, scale: 0.44 }),
  ),
  b6d: {
    plate: 'noParking',
    marks: [g('cross', { scale: 1.75, ink: 'red' })],
  },
  b7a: ban(
    g('motorbike', { y: 31, scale: 0.68 }),
    g('car', { y: 65, scale: 0.9 }),
  ),
  b7b: ban(
    g('motorbike', { y: 28, scale: 0.55 }),
    g('car', { x: 33, y: 58, scale: 0.58 }),
    g('lorry', { x: 66, y: 58, scale: 0.58 }),
  ),
  b8: ban(g('lorry', { scale: 1.1 })),
  b9a: ban(g('walker', { scale: 1.1 })),
  b9b: ban(g('bicycle', { scale: 1.1 })),
  b9c: ban(g('cart', { scale: 1.1 })),
  b9d: ban(
    g('tractor', { y: 35, scale: 0.72 }),
    g('handcart', { y: 67, scale: 0.65 }),
  ),
  b9e: ban(g('handcart', { scale: 1.1 })),
  b9f: ban(g('bus', { scale: 1.1 })),
  b9g: ban(g('moped', { scale: 1.1 })),
  b9h: ban(g('motorbike', { scale: 1.1 })),
  b9i: ban(g('caravan', { scale: 1.1 })),
  b10a: ban(
    g('lorry', { y: 40, scale: 0.9 }),
    g('span', { y: 47, scale: 0.95 }),
    t('10 m', 15, { y: 75 }),
  ),
  b11: ban(g('inwards', { scale: 1.35 }), t('2,3 m', 16)),
  b12: ban(g('inwards', { scale: 1.35, turn: 90 }), t('3,5 m', 22)),
  b13: ban(t('5,5 t', 27)),
  b15: ban(
    g('arrow', { x: 36, scale: 1.05, turn: 180 }),
    g('arrow', { x: 65, scale: 0.95, ink: 'red' }),
  ),
  b16: banned(g('horn', { scale: 1.05 })),
  b18a: ban(
    g('burst', { x: 46, y: 36, scale: 0.75, ink: 'orange' }),
    g('lorry', { y: 60, scale: 0.95 }),
  ),
  b18b: ban(
    g('lorry', { y: 42, scale: 0.95, ink: 'orange' }),
    g('waves', { y: 60, scale: 0.95, ink: 'blue' }),
  ),
  b18c: ban(g('lorry', { scale: 1.1, ink: 'orange' })),
  b19: ban(g('cow', { scale: 1.1 })),

  b21a1: order(g('arrow', { ...WAY, turn: 135 })),
  b21a2: order(g('arrow', { ...WAY, turn: 225 })),
  b21b: order(g('arrow', WAY)),
  b21c1: order(g('turn', WAY)),
  b21c2: order(g('turn', { ...WAY, flip: true })),
  b21d1: order(g('straightOrTurn', WAY)),
  b21d2: order(g('straightOrTurn', { ...WAY, flip: true })),
  b21e: order(g('leftOrRight', WAY)),
  b22a: order(g('bicycle', { ...white, scale: 1.2 })),
  b22b: order(g('walker', { ...white, scale: 1.2 })),
  b22c: order(g('rider', { ...white, scale: 1.2 })),
  b26: order(g('chains', { ...white, scale: 1.25 })),
  b27a: order(g('bus', { ...white, scale: 1.2 })),
  b27b: order(g('tram', { ...white, scale: 1.3 })),
  b30: zone(
    t('ZONE', 18, { y: 17 }),
    small(speed('30'), { y: 61, scale: 0.66 }),
  ),

  b31: noLonger(),
  b34: noLonger(
    g('carFront', { x: 34, y: 52, scale: 0.85 }),
    g('carFront', { x: 66, y: 52, scale: 0.85 }),
  ),
  b34a: noLonger(
    g('lorryFront', { x: 34, scale: 0.85 }),
    g('carFront', { x: 66, y: 52, scale: 0.85 }),
  ),
  b35: noLonger(g('horn', { scale: 1.05 })),
  b39: noLonger(t('3,5 m', 22)),
  b40: over(order(g('bicycle', { ...white, scale: 1.2 }))),
  b41: over(order(g('walker', { ...white, scale: 1.2 }))),
  b42: over(order(g('rider', { ...white, scale: 1.2 }))),
  b43: over(order(t('30', 42, { ink: 'white' }))),
  b44: over(order(g('chains', { ...white, scale: 1.25 }))),
  b50a: zoneOver(
    t('ZONE', 16, { y: 17 }),
    small(NO_PARKING, { y: 61, scale: 0.62 }),
  ),
  b50b: zoneOver(
    t('ZONE', 16, { y: 17 }),
    small(parkingFrom('1-15'), { x: 30, y: 58, scale: 0.44 }),
    small(parkingFrom('16-31'), { x: 70, y: 58, scale: 0.44 }),
  ),
  b50c: zoneOver(
    small(NO_PARKING, { y: 34, scale: 0.55 }),
    g('lorry', { x: 38, y: 78, scale: 0.6 }),
    g('car', { x: 68, y: 77, scale: 0.5, turn: -18 }),
  ),
  b50d: zoneOver(
    t('ZONE', 16, { y: 17 }),
    small(NO_PARKING, { x: 36, y: 60, scale: 0.55 }),
    g('coins', { x: 80, y: 62, scale: 0.7 }),
  ),
  b50e: zoneOver(
    t('ZONE', 16, { y: 17 }),
    small(NO_PARKING, { x: 36, y: 60, scale: 0.55 }),
    g('clock', { x: 80, y: 62, scale: 0.6 }),
  ),
  b51: zoneOver(
    t('ZONE', 18, { y: 17 }),
    small(speed('30'), { y: 61, scale: 0.66 }),
  ),
  b52: guide(
    g('walker', { x: 32, y: 44, scale: 0.95, ink: 'white' }),
    g('bicycle', { x: 69, y: 40, scale: 0.6, ink: 'white' }),
    g('car', { x: 68, y: 70, scale: 0.62, ink: 'white' }),
    t('20', 16, { x: 30, y: 82, ink: 'white' }),
  ),
  b53: over(
    guide(
      g('walker', { x: 32, y: 44, scale: 0.95, ink: 'white' }),
      g('bicycle', { x: 69, y: 40, scale: 0.6, ink: 'white' }),
      g('car', { x: 68, y: 70, scale: 0.62, ink: 'white' }),
      t('20', 16, { x: 30, y: 82, ink: 'white' }),
    ),
  ),
  b54: guide(
    t('ZONE', 15, { y: 20, ink: 'white' }),
    small(order(g('walker', { ...white, scale: 1.3 })), { y: 61, scale: 0.64 }),
  ),
  b55: over(
    guide(
      t('ZONE', 15, { y: 20, ink: 'white' }),
      small(order(g('walker', { ...white, scale: 1.3 })), {
        y: 61,
        scale: 0.64,
      }),
    ),
  ),

  c1a: guide(t('P', 66, { ink: 'white' })),
  c1b: P(g('clock', { y: 74, scale: 0.75, ink: 'white' })),
  c1c: P(g('coins', { x: 53, y: 72, scale: 0.8, ink: 'white' })),
  c3: {
    plate: 'panel',
    marks: [
      g('tree', { x: 32, y: 44, scale: 0.95, ink: 'green' }),
      g('flame', { x: 68, y: 46, scale: 0.85, ink: 'red' }),
      g('bar', { y: 94, scale: 1.3, ink: 'red' }),
    ],
  },
  c5: P(t('TAXI', 22, { y: 74, ink: 'white' })),
  c6: guide(
    t('BUS', 24, { y: 28, ink: 'white' }),
    g('bus', { y: 64, scale: 1.15, ink: 'white' }),
  ),
  c8: guide(
    t('SOS', 24, { y: 30, ink: 'white' }),
    g('car', { x: 38, y: 67, scale: 0.75, ink: 'white' }),
    g('extinguisher', { x: 74, y: 66, scale: 0.72, ink: 'red' }),
  ),
  c9: P(
    g('car', { y: 73, scale: 0.85, ink: 'white' }),
    t('2+', 16, { x: 80, y: 28, ink: 'white' }),
  ),
  c12: guide(g('arrow', { scale: 1.5, ink: 'white' })),
  c13a: guide(...DEAD_END),
  c13b: guide(
    g('sideRoad', { x: 46, y: 50, scale: 1.4, ink: 'white' }),
    g('bar', { x: 68, y: 50, scale: 0.75, ink: 'red', turn: 90 }),
  ),
  c13c: guide(
    g('deadEnd', { x: 40, y: 58, scale: 1.1, ink: 'white' }),
    g('bar', { x: 40, y: 47, scale: 0.9, ink: 'red' }),
    g('walker', { x: 74, y: 34, scale: 0.8, ink: 'white' }),
  ),
  c13d: {
    plate: 'panel',
    marks: [
      t('COL', 18, { y: 22 }),
      t('OUVERT', 17, { y: 50, ink: 'green' }),
      t('FERMÉ', 17, { y: 76, ink: 'red' }),
    ],
  },
  c18: guide(
    g('arrow', { x: 65, scale: 1.2, ink: 'white' }),
    g('arrow', { x: 34, scale: 0.95, ink: 'red', turn: 180 }),
  ),
  c20a: guide(
    small(
      {
        plate: 'danger',
        marks: [
          g('walker', { y: 56, scale: 0.72 }),
          g('crossing', { y: 62, scale: 0.8 }),
        ],
      },
      { scale: 0.8 },
    ),
  ),
  c20c: guide(small(danger('tram', { y: 60 }), { scale: 0.8 })),
  c25b: {
    plate: 'panel',
    marks: [
      small(speed('110'), { x: 32, y: 34, scale: 0.52 }),
      small(speed('90'), { x: 68, y: 66, scale: 0.52 }),
      g('waves', { x: 28, y: 74, scale: 0.6, ink: 'blue' }),
      g('motorway', { x: 74, y: 25, scale: 0.6, ink: 'blue' }),
    ],
  },
  c26a: guide(
    g('escape', { scale: 1.4, ink: 'white' }),
    t('SOS', 15, { x: 74, y: 78, ink: 'white' }),
  ),
  c26b: guide(
    g('escape', { scale: 1.4, ink: 'white', flip: true }),
    t('SOS', 15, { x: 26, y: 78, ink: 'white' }),
  ),
  c27: guide(small(danger('bump', { y: 62 }), { scale: 0.8 })),
  c64b: guide(
    t('استخلاص', 17, { y: 24, ink: 'white' }),
    t('PÉAGE', 19, { y: 46, ink: 'white' }),
    g('barrier', { y: 74, scale: 0.7, ink: 'white' }),
  ),
  c64c1: guide(g('coins', { x: 56, scale: 1.6, ink: 'white' })),
  c64c2: guide(
    g('coins', { x: 55, y: 32, scale: 0.95, ink: 'white' }),
    g('card', { y: 70, scale: 0.95, ink: 'white' }),
  ),
  c107: guide(g('carFront', { scale: 1.7, ink: 'white' })),
  c108: over(guide(g('carFront', { scale: 1.7, ink: 'white' }))),
  c111: guide(g('tunnel', { scale: 1.5, ink: 'white' })),
  c112: over(guide(g('tunnel', { scale: 1.5, ink: 'white' }))),
  c113: guide(g('bicycle', { scale: 1.6, ink: 'white' })),
  c115: {
    plate: 'green',
    marks: [
      g('walker', { x: 30, y: 46, scale: 1, ink: 'white' }),
      g('bicycle', { x: 67, y: 54, scale: 0.85, ink: 'white' }),
    ],
  },
  c116: {
    plate: 'green',
    marks: [
      g('walker', { x: 30, y: 46, scale: 1, ink: 'white' }),
      g('bicycle', { x: 67, y: 54, scale: 0.85, ink: 'white' }),
    ],
    strike: 'red',
  },
  c207: guide(g('motorway', { scale: 1.6, ink: 'white' })),
  c208: over(guide(g('motorway', { scale: 1.6, ink: 'white' }))),

  ce1: service(g('plus', { scale: 1.1, ink: 'red' })),
  ce2a: service(t('SOS', 20, { y: 32 }), g('phone', { y: 62, scale: 0.72 })),
  ce2b: service(g('phone', { scale: 1.1 })),
  ce3a: service(t('i', 58)),
  ce4a: service(g('tent', { scale: 1.1 })),
  ce4b: service(g('caravan', { scale: 1.1 })),
  ce4c: service(
    g('tent', { y: 34, scale: 0.7 }),
    g('caravan', { y: 66, scale: 0.7 }),
  ),
  ce5a: service(
    g('house', { x: 40, y: 54, scale: 0.85 }),
    g('tree', { x: 70, y: 52, scale: 0.85 }),
  ),
  ce5b: service(
    g('house', { y: 34, scale: 0.65 }),
    g('bed', { y: 67, scale: 0.75 }),
  ),
  ce6a: service(g('hiker', { scale: 1.1 })),
  ce6b: service(g('skier', { scale: 1.05 })),
  ce7: service(
    g('tree', { x: 34, y: 42, scale: 0.85 }),
    g('table', { x: 58, y: 62, scale: 0.75 }),
  ),
  ce8: service(
    g('car', { y: 38, scale: 0.75 }),
    g('train', { y: 66, scale: 0.72 }),
  ),

  'goods-1-1': goods(
    '1',
    ORANGE,
    g('burst', { ...GOODS_AT }),
    t('1.1', 13, { y: 65 }),
  ),
  'goods-1-2': goods(
    '1',
    ORANGE,
    g('burst', { ...GOODS_AT }),
    t('1.2', 13, { y: 65 }),
  ),
  'goods-1-3': goods(
    '1',
    ORANGE,
    g('burst', { ...GOODS_AT }),
    t('1.3', 13, { y: 65 }),
  ),
  'goods-1-4': goods('1', ORANGE, t('1.4', 30, { y: 42 })),
  'goods-1-5': goods('1', ORANGE, t('1.5', 30, { y: 42 })),
  'goods-1-6': goods('1', ORANGE, t('1.6', 30, { y: 42 })),
  'goods-2-1': goods('2', RED, g('flame', { ...GOODS_AT, ink: 'white' })),
  'goods-2-2': goods(
    '2',
    { top: 'green', bottom: 'green' },
    g('cylinder', { y: 42, scale: 0.95, ink: 'white', turn: 60 }),
  ),
  'goods-2-3': goods('2', WHITE, g('skull', GOODS_AT)),
  'goods-3': goods('3', RED, g('flame', { ...GOODS_AT, ink: 'white' })),
  'goods-4-1': goods(
    '4',
    { top: 'white', bottom: 'white', stripes: 'red' },
    g('flame', GOODS_AT),
  ),
  'goods-4-2': goods(
    '4',
    { top: 'white', bottom: 'red' },
    g('flame', { ...GOODS_AT, y: 32, scale: 0.72 }),
  ),
  'goods-4-3': goods(
    '4',
    { top: 'blue', bottom: 'blue' },
    g('flame', { ...GOODS_AT, ink: 'white' }),
  ),
  'goods-5-1': goods(
    '5.1',
    { top: 'yellow', bottom: 'yellow' },
    g('ringFlame', GOODS_AT),
  ),
  'goods-5-2': goods(
    '5.2',
    { top: 'red', bottom: 'yellow' },
    g('flame', { ...GOODS_AT, y: 32, scale: 0.72, ink: 'white' }),
  ),
  'goods-6-1': goods('6', WHITE, g('skull', GOODS_AT)),
  'goods-6-2': goods('6', WHITE, g('biohazard', { ...GOODS_AT, scale: 1.05 })),
  'goods-7': goods(
    '7',
    { top: 'yellow', bottom: 'white' },
    g('trefoil', { ...GOODS_AT, y: 33, scale: 0.75, turn: 180 }),
    t('RADIOACTIVE', 8, { y: 62 }),
  ),
  'goods-8': goods(
    '8',
    { top: 'white', bottom: 'black' },
    g('corrosion', { y: 34, scale: 0.8 }),
  ),
  'goods-9': goods('9', WHITE, g('stripes', { y: 40, scale: 1 })),
};
