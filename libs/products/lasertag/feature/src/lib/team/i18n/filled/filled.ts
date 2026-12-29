/**
 * The team's words in another language, laid over the English ones.
 *
 * A piece is one file of words. Each of its lines has an id made of the way
 * to it (`pages.today.title`), so a translator's table can hold them all.
 * Read by the app and by `tools/scripts/lasertag-words.mjs`: no imports here.
 */

/** One file's words in English, and the name its lines go by. */
export interface Piece<T> {
  readonly id: string;
  readonly en: T;
}

/** A piece's lines in one language, by id. */
export type Lines = Readonly<Record<string, string>>;
/** What one language has: only pieces that are whole. */
export type Filled = Readonly<Record<string, Lines>>;

type Say = (...about: string[]) => string;

/** English says some things differently for none and for one. */
const COUNTS = ['0', '1'] as const;

/** Not words: names and days that the code looks things up by. */
const isCode = (id: string, text: string) =>
  /\.\d+\.(id|page|check)$/.test(id) ||
  /^\d{4}-\d\d-\d\d$/.test(text) ||
  !/\p{L}{2}/u.test(text);

const under = (id: string, key: string | number) =>
  id ? `${id}.${key}` : `${key}`;

const blanks = (say: Say) =>
  Array.from({ length: say.length }, (_, i) => `{${i}}`);

/** Puts what a sentence is about in its blanks: `{0}`, `{1}`. */
export const put = (line: string, about: readonly string[]) =>
  line.replace(/\{(\d)\}/g, (blank, i) => about[Number(i)] ?? blank);

/** Every line someone has to translate in these words. */
export function linesOf(words: unknown): Lines {
  const lines: Record<string, string> = {};
  const walk = (id: string, value: unknown): void => {
    if (typeof value === 'string') {
      if (!isCode(id, value)) lines[id] = value;
    } else if (typeof value === 'function') {
      const say = value as Say;
      const [first, ...rest] = blanks(say);
      const usual = say(first, ...rest);
      if (/\p{L}{2}/u.test(usual)) lines[id] = usual;
      for (const n of COUNTS) {
        const own = say(n, ...rest);
        if (own !== put(usual, [n])) lines[`${id}=${n}`] = own;
      }
    } else if (value && typeof value === 'object') {
      for (const [key, part] of Object.entries(value)) {
        walk(under(id, key), part);
      }
    }
  };
  walk('', words);
  return lines;
}

/** The same words, saying `lines`; what has no line stays as it is. */
export function fill<T>(words: T, lines: Lines): T {
  const lay = (id: string, value: unknown): unknown => {
    if (typeof value === 'string') return lines[id] ?? value;
    if (typeof value === 'function') {
      const say = value as Say;
      const filled: Say = (...about) => {
        const line = lines[`${id}=${about[0]}`] ?? lines[id];
        return line === undefined ? say(...about) : put(line, about);
      };
      // It still tells how many blanks it has.
      return Object.defineProperty(filled, 'length', { value: say.length });
    }
    if (Array.isArray(value)) return value.map((v, i) => lay(under(id, i), v));
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, part]) => [
          key,
          lay(under(id, key), part),
        ]),
      );
    }
    return value;
  };
  return lay('', words) as T;
}
