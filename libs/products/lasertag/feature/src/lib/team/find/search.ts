/** Something that can be found: a page, a guide or a word. */
export interface Findable {
  readonly id: string;
  readonly kind: 'page' | 'guide' | 'word';
  readonly title: string;
  readonly line: string;
  readonly path: string;
  readonly fragment?: string;
  /** Other words people look for. */
  readonly also: string;
}

/** Words that say nothing about what someone wants. */
const SMALL = new Set(
  'a an and can do does for from how i in is it my of on or our the to want we what when where which who why with'.split(
    ' ',
  ),
);

function wordsOf(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** "prices" finds "price", and "batteries" finds "battery". */
function stem(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3);
  return word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word;
}

/**
 * What fits the typed words, best first: a word in the title counts more
 * than one people also use, and that more than one in the explanation. Things
 * that fit every word hide those that fit only some.
 */
export function search(
  things: readonly Findable[],
  typed: string,
): readonly Findable[] {
  const all = wordsOf(typed);
  const telling = all.filter((w) => !SMALL.has(w));
  const wanted = (telling.length ? telling : all).map(stem);
  if (!wanted.length) return [];
  const found = things.map((thing) => {
    const places = [thing.title, thing.also, thing.line].map(wordsOf);
    let fits = 0;
    let score = 0;
    for (const want of wanted) {
      const at = places.findIndex((words) =>
        words.some((word) => word.startsWith(want)),
      );
      if (at < 0) continue;
      fits++;
      score += [4, 2, 1][at];
    }
    return { thing, fits, score };
  });
  const most = Math.max(...found.map((f) => f.fits));
  if (most === 0) return [];
  return found
    .filter((f) => f.fits === most)
    .sort((a, b) => b.score - a.score)
    .map((f) => f.thing);
}
