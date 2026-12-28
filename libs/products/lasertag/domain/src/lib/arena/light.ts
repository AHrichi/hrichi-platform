import type { Roof } from './plan';

/**
 * Sunlight and infrared (ADR-0070). A sensor hears a blaster's flash over
 * the light around it. In the sun it needs a flash about 25 times stronger
 * than at night, so a shot counts from far less away. The curve is read off
 * a receiver's data sheet (Vishay TSOP312, figure 6), so it is approximate:
 * the range test in the real arena has the last word.
 */
const NEEDED: readonly (readonly [lux: number, mwPerM2: number])[] = [
  [10, 0.15],
  [82, 0.18],
  [820, 0.3],
  [8200, 0.9],
  [82_000, 4],
];

/** The share of the night's range that is left in this much light. */
export function reachIn(lux: number): number {
  const at = Math.max(NEEDED[0][0], lux);
  let i = 1;
  while (i < NEEDED.length - 1 && at > NEEDED[i][0]) i++;
  const [x1, y1] = NEEDED[i - 1];
  const [x2, y2] = NEEDED[i];
  // A straight line on the sheet's logarithmic scales.
  const t = Math.log(at / x1) / Math.log(x2 / x1);
  const needed = y1 * (y2 / y1) ** t;
  // Light thins with the square of the distance.
  return Math.min(1, Math.sqrt(NEEDED[0][1] / needed));
}

/** The light outside at four moments, in lux. */
export const SKIES = [
  { id: 'night', lux: 50 },
  { id: 'sunset', lux: 400 },
  { id: 'shade', lux: 10_000 },
  { id: 'sun', lux: 100_000 },
] as const;
export type Sky = (typeof SKIES)[number]['id'];

/** What hangs over the players, and the share of light it lets in. */
export const COVERS = [
  { id: 'none', pass: 1 },
  { id: 'net-80', pass: 0.2 },
  { id: 'net-95', pass: 0.05 },
  // Opaque, with light coming in round the edges and through the doors.
  { id: 'sheet', pass: 0.02 },
  // Opaque, joined to the walls, with two curtains at each door.
  { id: 'sealed', pass: 0.005 },
] as const;
export type Cover = (typeof COVERS)[number]['id'];

export function lightInside(outsideLux: number, cover: Cover): number {
  const found = COVERS.find((c) => c.id === cover) ?? COVERS[0];
  return Math.round(outsideLux * found.pass);
}

/** The cover a drawing's roof stands for, before anyone measures. */
export const COVER_OF: Readonly<Record<Roof, Cover>> = {
  open: 'none',
  net: 'net-80',
  sheet: 'sheet',
  tent: 'sealed',
};

/** The least cover that lets shots count as far as `needM`, or null. */
export function coverFor(
  outsideLux: number,
  needM: number,
  rangeM: number,
): Cover | null {
  return (
    COVERS.find((c) => rangeM * reachIn(lightInside(outsideLux, c.id)) >= needM)
      ?.id ?? null
  );
}

/**
 * Ways to keep the sun out, the cheapest first. `heat` and `wind` say how
 * much each one makes worse, from 0 (nothing) to 3.
 */
export const SUN_WAYS = [
  { id: 'evening', heat: 0, wind: 0 },
  { id: 'hoods', heat: 0, wind: 0 },
  { id: 'doors', heat: 1, wind: 0 },
  { id: 'net', heat: 0, wind: 1 },
  { id: 'sheet', heat: 3, wind: 3 },
  { id: 'tent', heat: 3, wind: 2 },
] as const;
export type SunWay = (typeof SUN_WAYS)[number]['id'];

/**
 * What cheap walls can be made of. `kgM2` is what a square metre weighs;
 * `holdsWind` says whether it catches the wind like a sail.
 */
export const WALL_CLOTHS = [
  { id: 'tarp', kgM2: 0.2, holdsWind: true, opaque: true },
  { id: 'banner', kgM2: 0.5, holdsWind: true, opaque: true },
  { id: 'net', kgM2: 0.1, holdsWind: false, opaque: false },
  { id: 'board', kgM2: 6, holdsWind: true, opaque: true },
] as const;
export type WallCloth = (typeof WALL_CLOTHS)[number]['id'];
