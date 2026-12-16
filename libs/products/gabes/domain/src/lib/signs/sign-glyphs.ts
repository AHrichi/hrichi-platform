/**
 * Pictograms drawn for this app in the style of ISO 7010: plain silhouettes
 * with round heads and thick limbs, one colour, on a 100 × 100 grid. They
 * are original drawings, not copies of the standard's artwork (ISO holds
 * its copyright), so they may live in this public repository.
 *
 * A part without `w` is filled (even-odd, so an inner shape makes a hole);
 * a part with `w` is a stroke that wide, with round ends.
 */

export interface GlyphPart {
  readonly d: string;
  /** Stroke width; none means filled. */
  readonly w?: number;
}

export type Glyph = readonly GlyphPart[];

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A filled circle. */
const dot = (cx: number, cy: number, r: number): string =>
  `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0z`;

/** A polyline through x, y pairs. */
const line = (...xy: number[]): string => {
  let d = '';
  for (let i = 0; i < xy.length; i += 2) {
    d += `${i === 0 ? 'M' : 'L'}${r1(xy[i] as number)} ${r1(xy[i + 1] as number)}`;
  }
  return d;
};

const rect = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}h${w}v${h}h${-w}z`;

/** A person standing, arms out a little, head at (x, top + 8 s). */
function person(x: number, top: number, s = 1): Glyph {
  const y = (v: number) => top + v * s;
  const dx = (v: number) => x + v * s;
  return [
    { d: dot(x, y(8), 8 * s) },
    { d: line(x, y(20), x, y(48)), w: 12 * s },
    { d: line(x, y(48), dx(-8), y(76)), w: 10 * s },
    { d: line(x, y(48), dx(8), y(76)), w: 10 * s },
    { d: line(x, y(24), dx(-14), y(44)), w: 8 * s },
    { d: line(x, y(24), dx(14), y(44)), w: 8 * s },
  ];
}

/** A person running towards the right, head at the top right. */
function runner(ox: number, oy: number, s = 1): Glyph {
  const p = (x: number, y: number) => [ox + x * s, oy + y * s];
  return [
    { d: dot(...(p(60, 16) as [number, number]), 8 * s) },
    { d: line(...p(56, 28), ...p(46, 54)), w: 12 * s },
    { d: line(...p(46, 54), ...p(60, 66), ...p(57, 86)), w: 10 * s },
    { d: line(...p(46, 54), ...p(34, 68), ...p(18, 70)), w: 10 * s },
    { d: line(...p(54, 32), ...p(68, 42), ...p(78, 36)), w: 8 * s },
    { d: line(...p(54, 32), ...p(40, 36), ...p(32, 48)), w: 8 * s },
  ];
}

/** A carabiner, its gate open or shut, centred on x with its top at y. */
function carabiner(x: number, y: number, s: number, open: boolean): Glyph {
  const hw = 13 * s;
  const top = y + hw;
  const bottom = y + 62 * s;
  const loop = open
    ? `M${r1(x - hw)} ${r1(bottom - 14 * s)}V${r1(bottom)}a${r1(hw)} ${r1(hw)} 0 0 0 ${r1(2 * hw)} 0V${r1(top)}a${r1(hw)} ${r1(hw)} 0 0 0 ${r1(-2 * hw)} 0v${r1(10 * s)}`
    : `M${r1(x - hw)} ${r1(top)}a${r1(hw)} ${r1(hw)} 0 0 1 ${r1(2 * hw)} 0V${r1(bottom)}a${r1(hw)} ${r1(hw)} 0 0 1 ${r1(-2 * hw)} 0z`;
  const parts: GlyphPart[] = [{ d: loop, w: 7 * s }];
  if (open) {
    parts.push({
      d: line(x - hw, bottom - 14 * s, x - hw - 14 * s, top + 4 * s),
      w: 6 * s,
    });
  }
  return parts;
}

export const GLYPHS = {
  none: [],
  exclaim: [{ d: line(50, 20, 50, 60), w: 14 }, { d: dot(50, 80, 8) }],
  smoking: [
    { d: rect(12, 54, 60, 14) },
    { d: rect(76, 54, 12, 14) },
    { d: 'M26 46c-7-8 7-12 0-20s7-12 0-20', w: 5 },
    { d: 'M40 46c-7-8 7-12 0-20', w: 5 },
  ],
  flame: [
    {
      d: 'M50 8c5 16 22 24 22 46a22 22 0 0 1-44 0c0-11 7-18 11-24 0 9 4 13 9 15-2-13 2-25 2-37z',
    },
    { d: rect(30, 84, 40, 6) },
  ],
  run: runner(0, 0),
  walk: [
    { d: dot(52, 14, 8) },
    { d: line(51, 26, 49, 54), w: 12 },
    { d: line(49, 54, 58, 70, 62, 88), w: 10 },
    { d: line(49, 54, 42, 70, 34, 86), w: 10 },
    { d: line(51, 30, 60, 46, 64, 56), w: 8 },
    { d: line(51, 30, 42, 44, 37, 54), w: 8 },
  ],
  climb: [
    { d: rect(70, 6, 10, 88) },
    { d: dot(46, 22, 8) },
    { d: line(47, 34, 50, 60), w: 12 },
    { d: line(48, 36, 64, 22), w: 8 },
    { d: line(48, 40, 64, 46), w: 8 },
    { d: line(50, 60, 64, 66), w: 10 },
    { d: line(50, 60, 42, 76, 56, 88), w: 10 },
  ],
  food: [
    { d: line(34, 12, 34, 88), w: 7 },
    { d: 'M24 12v18a10 10 0 0 0 20 0V12', w: 5 },
    { d: 'M62 10c14 4 16 34 4 42v36h-8V10z' },
  ],
  phone: [
    {
      d: `M38 8h24a6 6 0 0 1 6 6v72a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z${rect(38, 18, 24, 56)}${dot(50, 83, 4)}`,
    },
  ],
  dog: [
    {
      d: 'M18 44h42l10-14 6 2 10 8-4 7h-9l-5 12v29h-7V68H33v20h-7V60l-8-7z',
    },
    { d: line(19, 46, 10, 32), w: 5 },
  ],
  alcohol: [
    { d: 'M36 8h10v18c6 4 8 10 8 16v46H28V42c0-6 2-12 8-16z' },
    { d: 'M62 46h24l-3 22a9 9 0 0 1-18 0z' },
    { d: line(74, 76, 74, 88), w: 4 },
    { d: line(66, 88, 82, 88), w: 4 },
  ],
  'carabiner-open': carabiner(50, 12, 1.15, true),
  'carabiners-open': [
    ...carabiner(32, 20, 0.85, true),
    ...carabiner(74, 20, 0.85, true),
  ],
  'carabiner-shut': carabiner(50, 12, 1.15, false),
  jump: [
    { d: rect(6, 64, 34, 10) },
    { d: line(6, 74, 6, 94), w: 6 },
    { d: dot(62, 18, 8) },
    { d: line(60, 30, 56, 52), w: 11 },
    { d: line(56, 52, 68, 62, 72, 74), w: 9 },
    { d: line(56, 52, 46, 64, 50, 78), w: 9 },
    { d: line(59, 33, 72, 22), w: 7 },
    { d: line(59, 33, 46, 24), w: 7 },
  ],
  hand: [
    { d: 'M30 50h42v18c0 14-9 24-21 24s-21-10-21-24z' },
    { d: line(37, 52, 37, 24), w: 8 },
    { d: line(47, 52, 47, 14), w: 8 },
    { d: line(57, 52, 57, 16), w: 8 },
    { d: line(66, 54, 66, 28), w: 8 },
    { d: line(32, 64, 18, 48), w: 8 },
  ],
  helmet: [
    { d: 'M20 52a30 30 0 0 1 60 0v4H20z' },
    { d: line(14, 58, 86, 58), w: 6 },
    { d: 'M32 64h36c0 15-8 26-18 26s-18-11-18-26z' },
    { d: line(30, 60, 36, 76), w: 3 },
  ],
  harness: [
    ...person(50, 18, 0.85),
    { d: line(50, 40, 74, 10), w: 4 },
    { d: line(56, 8, 94, 8), w: 6 },
  ],
  glove: [
    { d: 'M30 46h42v22c0 9-6 14-14 14H44c-8 0-14-5-14-14z' },
    { d: line(37, 48, 37, 22), w: 8 },
    { d: line(47, 48, 47, 14), w: 8 },
    { d: line(57, 48, 57, 16), w: 8 },
    { d: line(66, 50, 66, 26), w: 8 },
    { d: line(32, 60, 18, 44), w: 8 },
    { d: rect(32, 84, 38, 10) },
  ],
  shoe: [
    {
      d: 'M12 72c0-10 4-24 6-34h20c2 9 10 13 22 15 15 2 28 7 28 18v7H12z',
    },
    { d: line(12, 86, 88, 86), w: 6 },
  ],
  book: [
    { d: 'M47 28c-9-7-22-7-33-3v52c11-4 24-4 33 3z' },
    { d: 'M53 28c9-7 22-7 33-3v52c-11-4-24-4-33 3z' },
  ],
  'clip-on': [
    { d: line(4, 14, 96, 14), w: 6 },
    ...carabiner(50, 6, 0.8, false),
    { d: line(50, 62, 50, 94), w: 6 },
  ],
  'adult-child': [
    ...person(36, 10, 1),
    ...person(72, 40, 0.62),
    { d: line(50, 54, 63, 62), w: 5 },
  ],
  fall: [
    { d: rect(8, 36, 40, 10) },
    { d: line(8, 46, 8, 92), w: 6 },
    { d: dot(66, 82, 7) },
    { d: line(66, 72, 62, 52), w: 10 },
    { d: line(62, 52, 72, 40), w: 8 },
    { d: line(62, 52, 52, 42), w: 8 },
    { d: line(66, 70, 54, 78), w: 7 },
    { d: line(66, 70, 78, 76), w: 7 },
  ],
  slip: [
    { d: dot(32, 28, 8) },
    { d: line(37, 40, 52, 62), w: 11 },
    { d: line(52, 62, 74, 56), w: 9 },
    { d: line(52, 62, 66, 78), w: 9 },
    { d: line(40, 44, 26, 56), w: 7 },
    { d: line(40, 44, 54, 38), w: 7 },
    { d: line(8, 88, 92, 88), w: 5 },
  ],
  trip: [
    { d: dot(66, 26, 8) },
    { d: line(60, 36, 44, 56), w: 11 },
    { d: line(44, 56, 28, 64), w: 9 },
    { d: line(44, 56, 54, 72), w: 9 },
    { d: line(57, 40, 74, 46), w: 7 },
    { d: line(57, 40, 66, 54), w: 7 },
    { d: rect(22, 70, 18, 14) },
    { d: line(8, 88, 92, 88), w: 5 },
  ],
  'falling-object': [
    { d: rect(38, 8, 24, 20) },
    { d: line(36, 36, 36, 44), w: 4 },
    { d: line(50, 34, 50, 46), w: 4 },
    { d: line(64, 36, 64, 44), w: 4 },
    { d: dot(50, 62, 8) },
    { d: 'M30 94c0-12 8-20 20-20s20 8 20 20z' },
  ],
  'flying-arrow': [
    { d: line(14, 86, 74, 26), w: 5 },
    { d: 'M88 12l-8 26-18-18z' },
    { d: line(14, 86, 10, 72), w: 4 },
    { d: line(14, 86, 28, 90), w: 4 },
    { d: line(22, 78, 18, 66), w: 4 },
    { d: line(22, 78, 34, 82), w: 4 },
  ],
  'head-bump': [
    { d: rect(8, 16, 84, 12) },
    { d: dot(50, 58, 16) },
    { d: 'M24 94c0-12 11-20 26-20s26 8 26 20z' },
    { d: line(30, 34, 24, 28), w: 4 },
    { d: line(70, 34, 76, 28), w: 4 },
  ],
  'zip-rider': [
    { d: line(4, 10, 96, 38), w: 4 },
    { d: dot(50, 24, 7) },
    { d: line(50, 30, 50, 46), w: 4 },
    { d: dot(60, 54, 7) },
    { d: line(56, 63, 52, 80), w: 10 },
    { d: line(52, 80, 68, 88), w: 9 },
    { d: line(55, 66, 50, 46), w: 6 },
  ],
  bolt: [{ d: 'M58 6 26 54h21l-9 40 34-52H51z' }],
  cross: [{ d: 'M39 14h22v25h25v22H61v25H39V61H14V39h25z' }],
  exit: [{ d: 'M60 10h28v80H60z', w: 5 }, ...runner(-6, 6, 0.85)],
  assembly: [
    ...person(50, 26, 0.6),
    ...person(30, 38, 0.48),
    ...person(70, 38, 0.48),
    { d: 'M6 6l18 4-6 4 8 8-4 4-8-8-4 6z' },
    { d: 'M94 6l-18 4 6 4-8 8 4 4 8-8 4 6z' },
    { d: 'M6 94l18-4-6-4 8-8-4-4-8 8-4-6z' },
    { d: 'M94 94l-18-4 6-4-8-8 4-4 8 8 4-6z' },
  ],
  handset: [
    {
      d: 'M28 14c-8 5-12 13-8 25 7 19 21 35 40 43 12 5 19 0 23-7L69 61l-9 6c-9-5-16-12-21-21l7-9z',
    },
  ],
  aed: [
    {
      d: 'M50 86C23 65 10 51 10 34a19 19 0 0 1 40-8 19 19 0 0 1 40 8c0 17-13 31-40 52zM55 28 40 52h11l-5 20 17-26H52z',
    },
  ],
  extinguisher: [
    { d: 'M34 34h24v52a4 4 0 0 1-4 4H38a4 4 0 0 1-4-4z' },
    { d: rect(40, 24, 12, 10) },
    { d: line(42, 22, 62, 14), w: 5 },
    { d: 'M40 30c-14 2-20 14-20 32', w: 5 },
    {
      d: 'M76 40c4 6 10 10 10 20a10 10 0 0 1-20 0c0-6 4-9 5-14 2 4 3 6 5 7 0-5 0-9 0-13z',
    },
  ],
  'alarm-point': [
    { d: `${rect(20, 20, 60, 60)}${rect(28, 28, 44, 44)}` },
    { d: dot(50, 50, 10) },
  ],
  arrow: [{ d: 'M10 42h48V22l32 28-32 28V58H10z' }],
  info: [
    { d: dot(50, 20, 9) },
    { d: line(50, 40, 50, 80), w: 14 },
    { d: line(36, 84, 64, 84), w: 6 },
    { d: line(38, 40, 52, 40), w: 6 },
  ],
  'climbing-wall': [
    { d: dot(24, 18, 5) },
    { d: dot(76, 28, 5) },
    { d: dot(20, 62, 5) },
    { d: dot(80, 72, 5) },
    { d: dot(50, 20, 8) },
    { d: line(50, 32, 50, 58), w: 12 },
    { d: line(50, 34, 30, 22), w: 8 },
    { d: line(50, 37, 70, 30), w: 8 },
    { d: line(50, 58, 28, 64), w: 10 },
    { d: line(50, 58, 66, 76), w: 10 },
  ],
  target: [
    {
      d: `${dot(42, 58, 34)}${dot(42, 58, 25)}${dot(42, 58, 16)}${dot(42, 58, 7)}`,
    },
    { d: line(42, 58, 84, 16), w: 4 },
    { d: 'M84 16l2 10M84 16l-10-2', w: 4 },
  ],
  golf: [
    { d: line(40, 10, 40, 80), w: 5 },
    { d: 'M43 10l32 12-32 12z' },
    { d: 'M22 84a18 6 0 1 0 36 0a18 6 0 1 0-36 0z' },
    { d: dot(74, 80, 6) },
  ],
  film: [
    { d: `${rect(14, 42, 72, 44)}${rect(20, 48, 60, 32)}` },
    { d: 'M14 34l66-12 3 12-66 12z' },
    { d: 'M38 56v16l14-8z' },
  ],
  'rope-bridge': [
    { d: 'M4 42q46 30 92 0', w: 4 },
    { d: 'M4 64q46 30 92 0', w: 4 },
    { d: line(20, 50, 20, 72), w: 3 },
    { d: line(36, 57, 36, 79), w: 3 },
    { d: line(64, 57, 64, 79), w: 3 },
    { d: line(80, 50, 80, 72), w: 3 },
    { d: dot(50, 14, 7) },
    { d: line(50, 22, 50, 44), w: 9 },
    { d: line(50, 26, 36, 34), w: 6 },
    { d: line(50, 26, 64, 34), w: 6 },
    { d: line(50, 44, 44, 62), w: 7 },
    { d: line(50, 44, 56, 62), w: 7 },
  ],
  'harness-item': [
    { d: 'M18 34q32 14 64 0', w: 9 },
    { d: 'M30 44c-10 10-14 26-8 36 6 8 16 2 18-12', w: 7 },
    { d: 'M70 44c10 10 14 26 8 36-6 8-16 2-18-12', w: 7 },
    { d: line(50, 41, 50, 60), w: 7 },
    { d: dot(50, 66, 6) },
  ],
  height: [
    ...person(40, 14, 0.95),
    { d: line(76, 10, 76, 90), w: 4 },
    { d: 'M76 6l-8 12h16z' },
    { d: line(68, 30, 76, 30), w: 3 },
    { d: line(68, 50, 76, 50), w: 3 },
    { d: line(68, 70, 76, 70), w: 3 },
  ],
  weight: [
    { d: `M24 38h52l10 50H14z${dot(50, 58, 12)}` },
    { d: 'M42 38a8 8 0 1 1 16 0', w: 5 },
  ],
  clock: [
    { d: dot(50, 50, 36), w: 7 },
    { d: line(50, 50, 50, 26), w: 6 },
    { d: line(50, 50, 66, 58), w: 6 },
  ],
  toilet: [
    { d: dot(28, 16, 8) },
    { d: line(28, 28, 28, 56), w: 13 },
    { d: line(24, 56, 24, 88), w: 6 },
    { d: line(32, 56, 32, 88), w: 6 },
    { d: line(50, 8, 50, 92), w: 3 },
    { d: dot(72, 16, 8) },
    { d: 'M63 28h18l9 34H54z' },
    { d: line(68, 62, 68, 88), w: 6 },
    { d: line(76, 62, 76, 88), w: 6 },
  ],
  parking: [
    { d: 'M28 12h28a21 21 0 0 1 0 42H43v34H28zM43 26v14h12a7 7 0 0 0 0-14z' },
  ],
  wind: [
    { d: 'M8 34h52a10 10 0 1 0-10-10', w: 6 },
    { d: 'M8 52h68a10 10 0 1 1-10 10', w: 6 },
    { d: line(8, 70, 46, 70), w: 6 },
  ],
  storm: [
    { d: 'M26 58a16 16 0 0 1 4-31 22 22 0 0 1 42 4 14 14 0 0 1 2 27z' },
    { d: 'M54 62 42 80h9l-5 14 16-21h-9l5-11z' },
  ],
  'one-person': person(50, 10, 1.05),
  group: [
    ...person(26, 22, 0.75),
    ...person(50, 10, 0.9),
    ...person(74, 22, 0.75),
  ],
  ticket: [
    {
      d: `M8 30h84v12a8 8 0 0 0 0 16v12H8V58a8 8 0 0 0 0-16z${rect(60, 34, 4, 6)}${rect(60, 47, 4, 6)}${rect(60, 60, 4, 6)}`,
    },
  ],
} as const satisfies Record<string, Glyph>;

export type GlyphId = keyof typeof GLYPHS;
