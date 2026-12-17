/**
 * Sign sizes (ADR-0035 signs addendum). Paper sizes are ISO 216 (portrait,
 * width × height in mm); panel sizes are the common ones sign makers cut
 * (landscape). Any size can be turned, and a custom one typed in.
 */

export type SignSizeId =
  | 'a5'
  | 'a4'
  | 'a3'
  | 'a2'
  | 'a1'
  | 'p300x200'
  | 'p400x300'
  | 'p600x400'
  | 'p900x600';

export interface SignSize {
  readonly id: SignSizeId;
  /** As listed: paper portrait, panels landscape. */
  readonly widthMm: number;
  readonly heightMm: number;
  readonly paper: boolean;
}

export const SIGN_SIZES: readonly SignSize[] = [
  { id: 'a5', widthMm: 148, heightMm: 210, paper: true },
  { id: 'a4', widthMm: 210, heightMm: 297, paper: true },
  { id: 'a3', widthMm: 297, heightMm: 420, paper: true },
  { id: 'a2', widthMm: 420, heightMm: 594, paper: true },
  { id: 'a1', widthMm: 594, heightMm: 841, paper: true },
  { id: 'p300x200', widthMm: 300, heightMm: 200, paper: false },
  { id: 'p400x300', widthMm: 400, heightMm: 300, paper: false },
  { id: 'p600x400', widthMm: 600, heightMm: 400, paper: false },
  { id: 'p900x600', widthMm: 900, heightMm: 600, paper: false },
];

/** The smallest and largest custom side, in mm. */
export const SIGN_MIN_MM = 50;
export const SIGN_MAX_MM = 3000;

export type Orientation = 'portrait' | 'landscape';

export function orientationOf(widthMm: number, heightMm: number): Orientation {
  return widthMm > heightMm ? 'landscape' : 'portrait';
}

/** The preset turned to the orientation asked for. */
export function sizeIn(
  id: SignSizeId,
  orientation: Orientation,
): { widthMm: number; heightMm: number } {
  const size = SIGN_SIZES.find((s) => s.id === id) ?? SIGN_SIZES[1];
  const long = Math.max(size.widthMm, size.heightMm);
  const short = Math.min(size.widthMm, size.heightMm);
  return orientation === 'landscape'
    ? { widthMm: long, heightMm: short }
    : { widthMm: short, heightMm: long };
}

/** Which preset these sides are, either way round; null for a custom size. */
export function presetOf(widthMm: number, heightMm: number): SignSizeId | null {
  const long = Math.max(widthMm, heightMm);
  const short = Math.min(widthMm, heightMm);
  const hit = SIGN_SIZES.find(
    (s) =>
      Math.max(s.widthMm, s.heightMm) === long &&
      Math.min(s.widthMm, s.heightMm) === short,
  );
  return hit?.id ?? null;
}

/** A side typed by hand, kept within what the editor and exporters handle. */
export function clampSide(mm: number): number {
  if (!Number.isFinite(mm)) return SIGN_MIN_MM;
  return Math.min(SIGN_MAX_MM, Math.max(SIGN_MIN_MM, Math.round(mm)));
}

/**
 * The resolution an image export can reach: as close to `wantDpi` as the
 * pixel budget allows (phones refuse very large canvases; iOS stops near
 * 16.7 million pixels). Returns the dots per inch and the pixel size.
 */
export function rasterFor(
  widthMm: number,
  heightMm: number,
  wantDpi = 300,
  maxPixels = 16_000_000,
): { dpi: number; widthPx: number; heightPx: number } {
  const inches = (mm: number) => mm / 25.4;
  const area = inches(widthMm) * inches(heightMm);
  const dpi = Math.max(
    36,
    Math.min(wantDpi, Math.floor(Math.sqrt(maxPixels / area))),
  );
  return {
    dpi,
    widthPx: Math.round(inches(widthMm) * dpi),
    heightPx: Math.round(inches(heightMm) * dpi),
  };
}
