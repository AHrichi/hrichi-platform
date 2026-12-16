/**
 * Text on a sign: measuring and wrapping. The layout is pure, so it takes
 * a measuring function; the browser passes one backed by a canvas with the
 * sign's own font, tests use `roughMeasure`.
 */

/** Width in mm of `text` set at `sizeMm` (the font's em). */
export type TextMeasure = (
  text: string,
  sizeMm: number,
  bold: boolean,
) => number;

const ARABIC = new RegExp(
  String.raw`[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]`,
);

/** Is this text written right to left (it holds Arabic letters)? */
export function isRtlText(text: string): boolean {
  return ARABIC.test(text);
}

function charWidth(ch: string): number {
  if (ch === ' ') return 0.28;
  if (ARABIC.test(ch)) return 0.46;
  if (/[0-9]/.test(ch)) return 0.56;
  if (/[A-Z]/.test(ch)) return 0.66;
  if (/[mwMW]/.test(ch)) return 0.82;
  if (/[il.,:;'!|]/.test(ch)) return 0.26;
  return 0.53;
}

/** An estimate close to a sans-serif's widths: for tests and before fonts load. */
export const roughMeasure: TextMeasure = (text, sizeMm, bold) => {
  let em = 0;
  for (const ch of text) em += charWidth(ch);
  return em * sizeMm * (bold ? 1.07 : 1);
};

/**
 * Breaks `text` into lines no wider than `width`, at spaces; a word too
 * long for a line is cut. Line breaks typed in the text are kept.
 */
export function wrapText(
  text: string,
  width: number,
  sizeMm: number,
  bold: boolean,
  measure: TextMeasure,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter((w) => w !== '');
    if (words.length === 0) continue;
    let line = '';
    for (const word of words) {
      const next = line === '' ? word : `${line} ${word}`;
      if (measure(next, sizeMm, bold) <= width) {
        line = next;
        continue;
      }
      if (line !== '') lines.push(line);
      if (measure(word, sizeMm, bold) <= width) {
        line = word;
        continue;
      }
      // A word wider than the line: cut it where it overflows.
      let piece = '';
      for (const ch of word) {
        if (piece !== '' && measure(piece + ch, sizeMm, bold) > width) {
          lines.push(piece);
          piece = ch;
        } else {
          piece += ch;
        }
      }
      line = piece;
    }
    if (line !== '') lines.push(line);
  }
  return lines;
}

/** The sign's font: system sans-serifs that cover Arabic, for every export. */
export const SIGN_FONT =
  "'Noto Sans Arabic', 'Noto Sans', 'Segoe UI', Tahoma, Arial, sans-serif";

/**
 * The height of a capital letter against the font size, for a typical
 * sans-serif (about 0.7 em). Text-height rules speak of capitals.
 */
export const CAP_HEIGHT = 0.7;
