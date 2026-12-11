import { toLatinDigits } from './coordinates';

/**
 * Typed text made ready for `Number()`, however it was typed (ADR-0037):
 * a decimal comma or the Arabic decimal mark becomes a point, Arabic and
 * Persian digits become 0–9, a typeset minus becomes "-". Nothing after
 * the decimal mark is lost.
 */
export function decimalText(text: string): string {
  return toLatinDigits(text)
    .trim()
    .replace(/[٫,]/, '.')
    .replace(/^[−‒–]/, '-');
}

/** A typed number: null when empty, NaN when it isn't one. */
export function readNumber(text: string): number | null {
  const t = decimalText(text);
  if (!t) return null;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return Number.NaN;
  return Number(t);
}

/**
 * One line of a cut list: a length, how many, and an optional label, as
 * "1900 4 posts", "1900 x 4", "1900;4;posts" or "1900,5 4". A comma
 * between digits is a decimal mark only when a count still follows, so
 * "1900,4" stays 4 pieces of 1900.
 */
export function parseCutLine(
  line: string,
): { lengthMm: number; count: number; label: string } | null {
  const t = toLatinDigits(line).replace(/٫/g, '.').trim();
  const sep = String.raw`\s*(?:[x×*;,]\s*|\s+)`;
  const m =
    new RegExp(String.raw`^(\d+[.,]\d+)${sep}(\d+)(.*)$`, 'i').exec(t) ??
    new RegExp(String.raw`^(\d+)${sep}(\d+)(.*)$`, 'i').exec(t);
  if (!m) return null;
  const lengthMm = Number((m[1] as string).replace(',', '.'));
  const count = Number(m[2]);
  if (!(lengthMm > 0) || !Number.isInteger(count) || count < 1) return null;
  const label = (m[3] as string).replace(/^[\s;,]+/, '').trim();
  return { lengthMm, count, label };
}
