/**
 * Colours on a sign. These are print colours, not the app's look: they are
 * data, carried into the exported file, so they are not design tokens.
 *
 * The safety colours follow ISO 3864-1 (red, yellow, green, blue, with
 * white or black as their contrast colour). ISO 3864-4 defines them by
 * colorimetry, not by screen values; the values below are the usual sRGB
 * stand-ins for the RAL shades sign makers print (the RAL list's values;
 * white and black are pure, for the screen). See ADR-0035, signs addendum. The printer matches the RAL reference, not the screen.
 */

export type SafetyColour =
  'red' | 'yellow' | 'green' | 'blue' | 'orange' | 'white' | 'black';

export interface PrintColour {
  readonly hex: string;
  /** The shade a sign maker matches; empty where none applies. */
  readonly ral: string;
}

export const SAFETY_COLOURS: Readonly<Record<SafetyColour, PrintColour>> = {
  red: { hex: '#A02128', ral: 'RAL 3001' },
  yellow: { hex: '#F9A800', ral: 'RAL 1003' },
  green: { hex: '#0F8558', ral: 'RAL 6032' },
  blue: { hex: '#154889', ral: 'RAL 5005' },
  orange: { hex: '#D4652F', ral: 'RAL 2010' },
  white: { hex: '#FFFFFF', ral: 'RAL 9003' },
  black: { hex: '#1A1A1A', ral: 'RAL 9004' },
};

/**
 * ISO 3864-4 Table 1: the luminance factor each safety colour must fall in
 * (D65, 2°, ordinary materials). The sRGB stand-ins above are checked
 * against it in the tests.
 */
export const LUMINANCE_RANGES: Readonly<
  Partial<Record<SafetyColour, readonly [number, number]>>
> = {
  red: [0.07, 0.2],
  yellow: [0.45, 0.7],
  green: [0.11, 0.25],
  blue: [0.05, 0.2],
  white: [0.75, 1],
  black: [0, 0.03],
};

export const INK = SAFETY_COLOURS.black.hex;
export const PAPER = SAFETY_COLOURS.white.hex;

/** `#rgb` or `#rrggbb`, any case. */
export function isHex(value: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());
}

export function normalHex(value: string): string {
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(v)) {
    return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  }
  return v;
}

function channels(hex: string): [number, number, number] {
  const v = normalHex(hex);
  return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

/** WCAG 2 relative luminance of an sRGB colour, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on this colour. */
export function inkOn(background: string): string {
  return contrastRatio(background, INK) >= contrastRatio(background, PAPER)
    ? INK
    : PAPER;
}

/** Hue in degrees (0–360) and saturation (0–1), for "looks like" checks. */
export function hueOf(hex: string): { hue: number; saturation: number } {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const saturation = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0;
  if (d !== 0) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return { hue, saturation };
}

/**
 * The safety colour a custom colour could be mistaken for, if any: a
 * saturated red, yellow, green or blue on a sign that isn't a safety sign
 * borrows that colour's meaning (ISO 3864-1 reserves them).
 */
export function looksLikeSafetyColour(hex: string): SafetyColour | null {
  const { hue, saturation } = hueOf(hex);
  const l = luminance(hex);
  if (saturation < 0.45 || l < 0.02 || l > 0.85) return null;
  if (hue < 15 || hue >= 345) return 'red';
  if (hue >= 15 && hue < 35) return 'orange';
  if (hue >= 35 && hue < 65) return 'yellow';
  if (hue >= 90 && hue < 170) return 'green';
  if (hue >= 190 && hue < 250) return 'blue';
  return null;
}
