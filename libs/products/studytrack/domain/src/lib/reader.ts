// The reader's own data (ADR-0036): highlights, notes and bookmarks on a
// book, and how its text is searched. All of it stays on the device with
// the PDF; none of it is synced.

/** The highlighter's colours. */
export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/** A rectangle in the PDF page's own units: x1, y1, x2, y2. */
export type PdfRect = readonly [number, number, number, number];

/** Marked text on a page, with the learner's note. */
export interface Highlight {
  readonly id: string;
  readonly page: number;
  readonly color: HighlightColor;
  readonly rects: readonly PdfRect[];
  /** The words marked, as the text layer gave them. */
  readonly text: string;
  readonly note: string;
  /** When it was made (ms). */
  readonly at: number;
}

/** A page kept to come back to. */
export interface Bookmark {
  readonly id: string;
  readonly page: number;
  readonly label: string;
  readonly at: number;
}

/** A book's marks, as stored. */
export interface BookMarks {
  readonly highlights: readonly Highlight[];
  readonly bookmarks: readonly Bookmark[];
}

export const NO_MARKS: BookMarks = { highlights: [], bookmarks: [] };

const MAX_MARKS = 2000;
const MAX_TEXT = 2000;
/** The longest note on a highlight, in characters. */
export const MAX_NOTE = 4000;

const isPageNumber = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 100_000;

const isRect = (r: unknown): r is PdfRect =>
  Array.isArray(r) &&
  r.length === 4 &&
  r.every((v) => typeof v === 'number' && Number.isFinite(v));

const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.slice(0, max) : '';

/** A book's marks from storage, checked: anything malformed is dropped. */
export function normalizeMarks(raw: unknown): BookMarks {
  if (!raw || typeof raw !== 'object') return NO_MARKS;
  const value = raw as Record<string, unknown>;
  const highlights: Highlight[] = [];
  for (const h of Array.isArray(value['highlights'])
    ? value['highlights'].slice(0, MAX_MARKS)
    : []) {
    if (!h || typeof h !== 'object') continue;
    const v = h as Record<string, unknown>;
    const rects = Array.isArray(v['rects'])
      ? v['rects'].filter(isRect).slice(0, 200)
      : [];
    if (
      typeof v['id'] !== 'string' ||
      !isPageNumber(v['page']) ||
      !HIGHLIGHT_COLORS.includes(v['color'] as HighlightColor) ||
      !rects.length
    ) {
      continue;
    }
    highlights.push({
      id: v['id'].slice(0, 40),
      page: v['page'],
      color: v['color'] as HighlightColor,
      rects,
      text: text(v['text'], MAX_TEXT),
      note: text(v['note'], MAX_NOTE),
      at: Number(v['at']) || 0,
    });
  }
  const bookmarks: Bookmark[] = [];
  const seen = new Set<number>();
  for (const b of Array.isArray(value['bookmarks'])
    ? value['bookmarks'].slice(0, MAX_MARKS)
    : []) {
    if (!b || typeof b !== 'object') continue;
    const v = b as Record<string, unknown>;
    if (
      typeof v['id'] !== 'string' ||
      !isPageNumber(v['page']) ||
      seen.has(v['page'])
    ) {
      continue;
    }
    seen.add(v['page']);
    bookmarks.push({
      id: v['id'].slice(0, 40),
      page: v['page'],
      label: text(v['label'], 140),
      at: Number(v['at']) || 0,
    });
  }
  return { highlights: sortMarks(highlights), bookmarks: sortMarks(bookmarks) };
}

/** Marks in reading order: by page, then top to bottom, then by time. */
export function sortMarks<T extends { page: number; at: number }>(
  marks: readonly T[],
): T[] {
  const top = (m: T) => {
    const rects = (m as Partial<Highlight>).rects;
    // PDF y grows upwards: the highest y is the top of the page.
    return rects?.length ? -Math.max(...rects.map((r) => r[3])) : 0;
  };
  return [...marks].sort(
    (a, b) => a.page - b.page || top(a) - top(b) || a.at - b.at,
  );
}

/**
 * Joins the rectangles of one selection that sit on the same line and
 * touch, so a highlight is a few bars rather than one per word.
 */
export function mergeRects(rects: readonly PdfRect[]): PdfRect[] {
  const sorted = rects
    .map(
      ([x1, y1, x2, y2]) =>
        [
          Math.min(x1, x2),
          Math.min(y1, y2),
          Math.max(x1, x2),
          Math.max(y1, y2),
        ] as PdfRect,
    )
    .filter(([x1, y1, x2, y2]) => x2 - x1 > 0.5 && y2 - y1 > 0.5)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const out: [number, number, number, number][] = [];
  for (const [x1, y1, x2, y2] of sorted) {
    const last = out.at(-1);
    const height = y2 - y1;
    if (
      last &&
      Math.abs(last[1] - y1) < height * 0.5 &&
      Math.abs(last[3] - y2) < height * 0.5 &&
      x1 <= last[2] + height
    ) {
      last[0] = Math.min(last[0], x1);
      last[1] = Math.min(last[1], y1);
      last[2] = Math.max(last[2], x2);
      last[3] = Math.max(last[3], y2);
    } else {
      out.push([x1, y1, x2, y2]);
    }
  }
  return out;
}

/** How a search reads the words. */
export interface FindOptions {
  readonly matchCase?: boolean;
  readonly wholeWord?: boolean;
}

/**
 * The pattern for a search, or null when there's nothing to find. Spaces
 * in the query match any run of spaces, or none: a PDF's text often loses
 * the space between two pieces of a line.
 */
export function findPattern(
  query: string,
  options: FindOptions = {},
): RegExp | null {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (!words.length || words.join(' ').length < 2) return null;
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  let source = escaped.join('\\s*');
  if (options.wholeWord)
    source = `(?<![\\p{L}\\p{N}_])${source}(?![\\p{L}\\p{N}_])`;
  return new RegExp(source, options.matchCase ? 'gu' : 'giu');
}

/** Where a pattern matches in a text: start and end of each match. */
export function findMatches(
  text: string,
  pattern: RegExp | null,
  limit = 1000,
): [number, number][] {
  if (!pattern) return [];
  const out: [number, number][] = [];
  const re = new RegExp(pattern.source, pattern.flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.length < limit) {
    if (!m[0].length) {
      re.lastIndex++;
      continue;
    }
    out.push([m.index, m.index + m[0].length]);
  }
  return out;
}

/** The words around a match, for a results list. */
export function snippet(
  text: string,
  [start, end]: readonly [number, number],
  around = 40,
): { before: string; match: string; after: string } {
  const from = Math.max(0, start - around);
  const to = Math.min(text.length, end + around);
  return {
    before: (from > 0 ? '…' : '') + text.slice(from, start),
    match: text.slice(start, end),
    after: text.slice(end, to) + (to < text.length ? '…' : ''),
  };
}

/**
 * The page a typed value points to: a page number, or one of the book's
 * own page labels (such as "iv" or "A-3"), which win when they match.
 */
export function pageFromInput(
  value: string,
  pages: number,
  labels: readonly string[] | null,
): number | null {
  const typed = value.trim();
  if (!typed) return null;
  if (labels) {
    const at = labels.findIndex((l) => l.toLowerCase() === typed.toLowerCase());
    if (at >= 0) return at + 1;
  }
  const n = Number(typed);
  return Number.isInteger(n) && n >= 1 && n <= pages ? n : null;
}

/** A page's name for people: its label when the book has its own. */
export function pageName(n: number, labels: readonly string[] | null): string {
  const label = labels?.[n - 1];
  return label && label !== String(n) ? `${label} (${n})` : String(n);
}

/** The book's marks as Markdown, to keep or paste elsewhere. */
export function marksMarkdown(
  title: string,
  marks: BookMarks,
  labels: readonly string[] | null = null,
): string {
  const lines = [`# ${title}`, ''];
  if (marks.bookmarks.length) {
    lines.push('## Bookmarks', '');
    for (const b of sortMarks(marks.bookmarks)) {
      lines.push(
        `- p. ${pageName(b.page, labels)}${b.label ? `: ${b.label}` : ''}`,
      );
    }
    lines.push('');
  }
  if (marks.highlights.length) {
    lines.push('## Highlights', '');
    for (const h of sortMarks(marks.highlights)) {
      const quote = h.text.replace(/\s+/g, ' ').trim();
      lines.push(
        `> ${quote}`,
        '',
        `— p. ${pageName(h.page, labels)}, ${h.color}`,
      );
      if (h.note.trim()) {
        lines.push('', ...h.note.trim().split('\n'));
      }
      lines.push('');
    }
  }
  if (!marks.bookmarks.length && !marks.highlights.length) {
    lines.push('No highlights or bookmarks yet.', '');
  }
  return lines.join('\n');
}
