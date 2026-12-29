import * as v from 'valibot';

/**
 * Looking after the project and the app itself (ADR-0074): notes only its
 * managers read, and how full the free plans are.
 */
export const NOTES_MAX = 12_000;

export const NotesBodySchema = v.object({
  /** What the sender last read; an older one is refused. */
  rev: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1_000_000)),
  text: v.pipe(v.string(), v.maxLength(NOTES_MAX)),
});

export interface NotesView {
  readonly text: string;
  /** 0 until someone writes. */
  readonly rev: number;
  readonly updatedAt: string | null;
  /** The @username of who saved it last; null once they left the app. */
  readonly by: string | null;
}

/** What the app keeps today, for the page that says how it runs. */
export interface StoreNumbers {
  readonly players: number;
  readonly matches: number;
  readonly events: number;
  readonly bookings: number;
  /** Phones and browsers that receive news. */
  readonly phones: number;
  /** The database's size; null where the store can't tell (the demo). */
  readonly bytes: number | null;
}
export interface AppNumbers extends StoreNumbers {
  /** The keys that send news to phones are set. */
  readonly newsOn: boolean;
}

/** One line of a note, ready to show. */
export type NoteBlock =
  | { readonly kind: 'title'; readonly text: string }
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'list'; readonly items: readonly string[] };

/**
 * Notes are plain text with two marks: a line that starts with `#` is a
 * title, one that starts with `-` belongs to a list. The rest is shown as
 * it was typed.
 */
export function noteBlocks(text: string): readonly NoteBlock[] {
  const blocks: NoteBlock[] = [];
  let items: string[] = [];
  let lines: string[] = [];
  const close = () => {
    if (items.length) blocks.push({ kind: 'list', items });
    if (lines.length) blocks.push({ kind: 'text', text: lines.join('\n') });
    items = [];
    lines = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const title = /^#+\s+(.+)$/.exec(line);
    const item = /^[-•*]\s+(.+)$/.exec(line);
    if (title) {
      close();
      blocks.push({ kind: 'title', text: title[1] });
    } else if (item) {
      if (lines.length) close();
      items.push(item[1]);
    } else if (line === '') {
      close();
    } else {
      if (items.length) close();
      lines.push(line);
    }
  }
  close();
  return blocks;
}
