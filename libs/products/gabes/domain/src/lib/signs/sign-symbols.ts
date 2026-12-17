import { type SafetyColour, SAFETY_COLOURS } from './sign-colours';
import { type Glyph, GLYPHS, type GlyphId } from './sign-glyphs';

/**
 * The frames of ISO 3864-1 / ISO 7010, and the pictograms that go in them.
 *
 * - prohibition: a red circular band with a 45° bar, black symbol on white;
 * - mandatory: a blue disc, white symbol;
 * - warning: a yellow triangle with a black band, black symbol;
 * - safe: a green square, white symbol (safe condition, first aid, exits);
 * - fire: a red square, white symbol (fire equipment);
 * - info: no safety meaning: a black symbol in a thin black square, for
 *   how-to and wayfinding signs (in the manner of ISO 7001's public
 *   information symbols).
 */
export type SymbolFrame =
  'prohibition' | 'mandatory' | 'warning' | 'safe' | 'fire' | 'info';

export interface SignSymbol {
  readonly id: string;
  readonly frame: SymbolFrame;
  readonly glyph: GlyphId;
  /** Degrees clockwise, for arrows. */
  readonly rotate?: number;
  /**
   * The ISO 7010 sign with the same meaning, for the reader's reference.
   * The drawing is this app's own.
   */
  readonly iso?: string;
}

const s = (
  id: string,
  frame: SymbolFrame,
  glyph: GlyphId,
  iso?: string,
  rotate?: number,
): SignSymbol => ({
  id,
  frame,
  glyph,
  ...(iso ? { iso } : {}),
  ...(rotate ? { rotate } : {}),
});

const ARROW_TURNS = [
  ['right', 0],
  ['down-right', 45],
  ['down', 90],
  ['down-left', 135],
  ['left', 180],
  ['up-left', 225],
  ['up', 270],
  ['up-right', 315],
] as const;

export const SIGN_SYMBOLS: readonly SignSymbol[] = [
  // Prohibition
  s('p-general', 'prohibition', 'none', 'P001'),
  s('p-smoking', 'prohibition', 'smoking', 'P002'),
  s('p-flame', 'prohibition', 'flame', 'P003'),
  s('p-entry', 'prohibition', 'walk', 'P004'),
  s('p-running', 'prohibition', 'run'),
  s('p-climbing', 'prohibition', 'climb'),
  s('p-jumping', 'prohibition', 'jump'),
  s('p-food', 'prohibition', 'food', 'P022'),
  s('p-alcohol', 'prohibition', 'alcohol'),
  s('p-phone', 'prohibition', 'phone', 'P013'),
  s('p-dog', 'prohibition', 'dog', 'P021'),
  s('p-touch', 'prohibition', 'hand', 'P010'),
  s('p-unclip', 'prohibition', 'carabiners-open'),
  // Mandatory
  s('m-general', 'mandatory', 'exclaim', 'M001'),
  s('m-instructions', 'mandatory', 'book', 'M002'),
  s('m-helmet', 'mandatory', 'helmet', 'M014'),
  s('m-harness', 'mandatory', 'harness', 'M018'),
  s('m-gloves', 'mandatory', 'glove', 'M009'),
  s('m-shoes', 'mandatory', 'shoe', 'M008'),
  s('m-clipped', 'mandatory', 'clip-on'),
  s('m-accompany', 'mandatory', 'adult-child'),
  // Warning
  s('w-general', 'warning', 'exclaim', 'W001'),
  s('w-drop', 'warning', 'fall', 'W008'),
  s('w-slippery', 'warning', 'slip', 'W011'),
  s('w-trip', 'warning', 'trip', 'W007'),
  s('w-falling-objects', 'warning', 'falling-object', 'W035'),
  s('w-projectiles', 'warning', 'flying-arrow'),
  s('w-head', 'warning', 'head-bump'),
  s('w-zipline', 'warning', 'zip-rider'),
  s('w-electricity', 'warning', 'bolt', 'W012'),
  // Safe condition
  s('e-first-aid', 'safe', 'cross', 'E003'),
  s('e-exit', 'safe', 'exit', 'E002'),
  s('e-assembly', 'safe', 'assembly', 'E007'),
  s('e-phone', 'safe', 'handset', 'E004'),
  s('e-aed', 'safe', 'aed', 'E010'),
  ...ARROW_TURNS.map(([dir, turn]) =>
    s(`e-arrow-${dir}`, 'safe', 'arrow', undefined, turn),
  ),
  // Fire equipment
  s('f-extinguisher', 'fire', 'extinguisher', 'F001'),
  s('f-alarm', 'fire', 'alarm-point', 'F005'),
  s('f-phone', 'fire', 'handset', 'F006'),
  ...ARROW_TURNS.map(([dir, turn]) =>
    s(`f-arrow-${dir}`, 'fire', 'arrow', undefined, turn),
  ),
  // Information (no safety meaning)
  s('i-info', 'info', 'info'),
  s('i-zipline', 'info', 'zip-rider'),
  s('i-climbing', 'info', 'climbing-wall'),
  s('i-archery', 'info', 'target'),
  s('i-golf', 'info', 'golf'),
  s('i-cinema', 'info', 'film'),
  s('i-ropes', 'info', 'rope-bridge'),
  s('i-harness', 'info', 'harness-item'),
  s('i-carabiner', 'info', 'carabiner-shut'),
  s('i-height', 'info', 'height'),
  s('i-weight', 'info', 'weight'),
  s('i-clock', 'info', 'clock'),
  s('i-wind', 'info', 'wind'),
  s('i-storm', 'info', 'storm'),
  s('i-one-person', 'info', 'one-person'),
  s('i-group', 'info', 'group'),
  s('i-accompany', 'info', 'adult-child'),
  s('i-toilet', 'info', 'toilet'),
  s('i-parking', 'info', 'parking'),
  s('i-ticket', 'info', 'ticket'),
  ...ARROW_TURNS.map(([dir, turn]) =>
    s(`i-arrow-${dir}`, 'info', 'arrow', undefined, turn),
  ),
];

const BY_ID = new Map(SIGN_SYMBOLS.map((x) => [x.id, x]));

export function signSymbol(id: string): SignSymbol | null {
  return BY_ID.get(id) ?? null;
}

export function glyphOf(symbol: SignSymbol): Glyph {
  return GLYPHS[symbol.glyph];
}

/** The frame's colours: its background, its symbol, its band or border. */
export interface FrameColours {
  readonly fill: string;
  readonly ink: string;
  readonly band: string | null;
  readonly safety: SafetyColour | null;
}

const C = SAFETY_COLOURS;

export const FRAME_COLOURS: Readonly<Record<SymbolFrame, FrameColours>> = {
  prohibition: {
    fill: C.white.hex,
    ink: C.black.hex,
    band: C.red.hex,
    safety: 'red',
  },
  mandatory: {
    fill: C.blue.hex,
    ink: C.white.hex,
    band: null,
    safety: 'blue',
  },
  warning: {
    fill: C.yellow.hex,
    ink: C.black.hex,
    band: C.black.hex,
    safety: 'yellow',
  },
  safe: { fill: C.green.hex, ink: C.white.hex, band: null, safety: 'green' },
  fire: { fill: C.red.hex, ink: C.white.hex, band: null, safety: 'red' },
  info: {
    fill: C.white.hex,
    ink: C.black.hex,
    band: C.black.hex,
    safety: null,
  },
};

/**
 * The geometry of each frame on a 100-unit box, after ISO 3864-1's design
 * principles: the prohibition band's inner diameter is 80 % of the outer
 * and its bar is 8 % of the diameter wide at 45°; the warning triangle's
 * black band is about 10 % of its height and its corners are rounded; a
 * symbol keeps clear of the band (the "symbol area").
 */
export const FRAME_GEOMETRY = {
  prohibition: {
    band: 10,
    bar: 8,
    /** The glyph's box: inside the band, clear of it. */
    glyph: { x: 19, y: 19, size: 62 },
  },
  mandatory: { glyph: { x: 16, y: 16, size: 68 } },
  warning: {
    /** Equilateral: height is √3/2 of the side; the box is the side. */
    height: 86.6,
    band: 8.7,
    corner: 4,
    glyph: { x: 30, y: 38, size: 40 },
  },
  safe: { corner: 4, glyph: { x: 12, y: 12, size: 76 } },
  fire: { corner: 4, glyph: { x: 12, y: 12, size: 76 } },
  info: { corner: 6, border: 3, glyph: { x: 12, y: 12, size: 76 } },
} as const;

/** Points of the warning triangle on a 100 box, point up, base at the foot. */
export function trianglePoints(inset = 0): string {
  const h = FRAME_GEOMETRY.warning.height;
  const top = 100 - h;
  // An equilateral triangle shrunk by `inset` measured square to its sides.
  const k = inset * 2;
  const x0 = k * 0.866;
  const pts = [
    [50, top + k],
    [100 - x0, 100 - inset],
    [x0, 100 - inset],
  ];
  return pts
    .map(([x, y]) => `${round(x as number)},${round(y as number)}`)
    .join(' ');
}

const round = (n: number) => Math.round(n * 100) / 100;
