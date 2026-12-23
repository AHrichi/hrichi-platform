/**
 * Text folded for search: case, Latin accents, Arabic short vowels and
 * tatweel, the forms of alef, final yeh and teh marbuta, Arabic-Indic
 * digits. So "echelle" finds "Échelle" and "سلم" finds "سُلّم".
 */
export function foldForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064a')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[’'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** What one thing can be found by. */
export interface Searchable {
  /** Its name, as it is shown. */
  readonly title: string;
  /** Its code: a booking's reference, an element's tag. */
  readonly code?: string | null;
  readonly phone?: string | null;
  /** Other words for it, that count less than its name. */
  readonly words?: string;
}

const letters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '');
const digits = (text: string) =>
  text.replace(/\D/g, '').replace(/^(?:00)?216(?=\d{8}$)/, '');

/**
 * How well a thing answers what was typed (ADR-0052): 0 is not at all. A
 * code typed whole comes first, however it is written ("dem q4k7p"), then
 * the end of a phone number, then the name, then its other words.
 */
export function searchScore(query: string, thing: Searchable): number {
  const q = foldForSearch(query);
  if (!q) return 0;
  return Math.max(
    codeScore(q, thing.code),
    phoneScore(q, thing.phone),
    nameScore(q, foldForSearch(thing.title), foldForSearch(thing.words ?? '')),
  );
}

function codeScore(q: string, code: string | null | undefined): number {
  const typed = letters(q);
  const mine = letters(foldForSearch(code ?? ''));
  // A long code needs three characters, or "de" finds every booking.
  if (!mine || typed.length < (mine.length > 5 ? 3 : 2)) return 0;
  if (mine === typed) return 100;
  if (mine.startsWith(typed)) return 80;
  return typed.length > 3 && mine.includes(typed) ? 50 : 0;
}

function phoneScore(q: string, phone: string | null | undefined): number {
  if (!phone || /\p{L}/u.test(q)) return 0;
  const typed = digits(q);
  if (typed.length < 4) return 0;
  const mine = digits(phone);
  if (mine === typed) return 95;
  return mine.endsWith(typed) ? 90 : mine.includes(typed) ? 60 : 0;
}

function nameScore(q: string, title: string, words: string): number {
  if (title === q) return 95;
  if (title.startsWith(q)) return 85;
  const typed = q.split(' ');
  const begins = (text: string, w: string) => ` ${text}`.includes(` ${w}`);
  if (typed.every((w) => begins(title, w))) return 75;
  // Inside a word too: Arabic joins "the" and "and" to the word.
  if (typed.every((w) => w.length > 1 && title.includes(w))) return 60;
  const all = `${title} ${words}`;
  if (typed.every((w) => w.length > 2 && begins(all, w))) return 30;
  return typed.every((w) => w.length > 2 && all.includes(w)) ? 20 : 0;
}

/** The things that answer it, the best first; ties keep their order. */
export function searchIn<T>(
  query: string,
  things: readonly T[],
  by: (thing: T) => Searchable,
): readonly { readonly thing: T; readonly score: number }[] {
  return things
    .map((thing) => ({ thing, score: searchScore(query, by(thing)) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}
