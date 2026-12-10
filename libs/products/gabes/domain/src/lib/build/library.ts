import type { Lang, Localized } from '../models';
import {
  type ItemShape,
  type LibraryItem,
  type MaterialCategory,
  NUMERIC_SPECS,
  type SpecKey,
  type Specs,
  type StockUnit,
} from './models';

/** Lower case, no accents, Arabic without its short vowels: for matching. */
const char = (code: number): string => String.fromCharCode(code);
/** Latin accents (combining marks). */
const ACCENTS = new RegExp(`[${char(0x300)}-${char(0x36f)}]`, 'g');
/** Arabic short vowels and the dagger alif. */
const HARAKAT = new RegExp(
  `[${char(0x64b)}-${char(0x65f)}${char(0x670)}]`,
  'g',
);
/** Alif with hamza or madda, read as a plain alif. */
const ALIFS = new RegExp(`[${char(0x623)}${char(0x625)}${char(0x622)}]`, 'g');

export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(ACCENTS, '')
    .replace(HARAKAT, '')
    .replace(ALIFS, char(0x627))
    .toLowerCase()
    .trim();
}

/** Every word the item can be found by, in every language. */
function haystack(item: LibraryItem): string {
  return fold(
    [
      ...Object.values(item.name),
      ...item.aliases,
      ...Object.values(item.specs),
    ].join(' '),
  );
}

/** Items whose names, aliases or specs hold every word of the query. */
export function searchLibrary(
  items: readonly LibraryItem[],
  query: string,
): LibraryItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const live = items.filter((i) => !i.archived);
  if (words.length === 0) return live;
  return live.filter((item) => {
    const text = haystack(item);
    return words.every((w) => text.includes(w));
  });
}

/** What the visual finder has been told so far. */
export interface FinderAnswers {
  readonly category: MaterialCategory | null;
  readonly shape: ItemShape | null;
  /** null: not asked or "not sure". */
  readonly threaded: boolean | null;
  /** Measured diameter, mm; matches items within 15%. */
  readonly diameterMm: number | null;
}

export const NO_ANSWERS: FinderAnswers = {
  category: null,
  shape: null,
  threaded: null,
  diameterMm: null,
};

/** Items that fit every answer given. */
export function finderMatches(
  items: readonly LibraryItem[],
  a: FinderAnswers,
): LibraryItem[] {
  return items.filter((item) => {
    if (item.archived) return false;
    if (a.category && item.category !== a.category) return false;
    if (a.shape && item.shape !== a.shape) return false;
    if (a.threaded !== null && item.threaded !== a.threaded) return false;
    if (a.diameterMm !== null) {
      const d = specNumber(item.specs, 'diameterMm');
      // Items with no diameter on record stay in: they may still be it.
      if (d !== null && Math.abs(d - a.diameterMm) > 0.15 * d) return false;
    }
    return true;
  });
}

/** The shapes found among these items: the finder's next tiles. */
export function shapesAmong(items: readonly LibraryItem[]): ItemShape[] {
  return [...new Set(items.map((i) => i.shape))];
}

/** A numeric spec as a number, or null. */
export function specNumber(specs: Specs, key: SpecKey): number | null {
  const raw = specs[key];
  if (raw === undefined) return null;
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** The item's name in a language, falling back to English. */
export function itemName(item: LibraryItem, lang: Lang): string {
  return item.name[lang] || item.name.en;
}

// --------------------------------------------------------------- drafts --

/** The editor's form: numbers as typed, texts per language. */
export interface ItemDraft {
  readonly id: string | null;
  readonly category: MaterialCategory;
  readonly shape: ItemShape;
  readonly threaded: boolean;
  readonly name: Localized;
  readonly aliases: string;
  readonly unit: StockUnit;
  readonly specs: Readonly<Partial<Record<SpecKey, string>>>;
  readonly description: Localized;
  readonly recognise: Localized;
  readonly use: Localized;
  readonly discard: Localized;
  readonly minStock: string;
  readonly tracksBatches: boolean;
  readonly isReel: boolean;
  readonly photoIds: readonly string[];
  readonly guideIds: readonly string[];
  readonly starter: boolean;
}

const EMPTY: Localized = { en: '', fr: '', ar: '' };

export function itemDraftOf(item: LibraryItem | null): ItemDraft {
  return item
    ? {
        id: item.id,
        category: item.category,
        shape: item.shape,
        threaded: item.threaded,
        name: item.name,
        aliases: item.aliases.join(', '),
        unit: item.unit,
        specs: { ...item.specs },
        description: item.description,
        recognise: item.recognise,
        use: item.use,
        discard: item.discard,
        minStock: item.minStock === null ? '' : String(item.minStock),
        tracksBatches: item.tracksBatches,
        isReel: item.isReel,
        photoIds: item.photoIds,
        guideIds: item.guideIds,
        starter: item.starter,
      }
    : {
        id: null,
        category: 'other',
        shape: 'tool',
        threaded: false,
        name: EMPTY,
        aliases: '',
        unit: 'piece',
        specs: {},
        description: EMPTY,
        recognise: EMPTY,
        use: EMPTY,
        discard: EMPTY,
        minStock: '',
        tracksBatches: false,
        isReel: false,
        photoIds: [],
        guideIds: [],
        starter: false,
      };
}

export type ItemProblem = 'missing-name' | 'bad-min-stock' | 'bad-spec';

/** A typed number, or null when empty; NaN when it isn't a number. */
export function typedNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function itemProblems(d: ItemDraft): ItemProblem[] {
  const problems: ItemProblem[] = [];
  if (!Object.values(d.name).some((n) => n.trim())) {
    problems.push('missing-name');
  }
  const min = typedNumber(d.minStock);
  if (min !== null && (Number.isNaN(min) || min < 0)) {
    problems.push('bad-min-stock');
  }
  for (const [key, value] of Object.entries(d.specs)) {
    if (!NUMERIC_SPECS.has(key as SpecKey) || !value?.trim()) continue;
    const n = typedNumber(value);
    if (n === null || Number.isNaN(n) || n < 0) {
      problems.push('bad-spec');
      break;
    }
  }
  return problems;
}

/** Fills an empty language with the first one written. */
function complete(text: Localized): Localized {
  const first = text.en.trim() || text.fr.trim() || text.ar.trim();
  return {
    en: text.en.trim() || first,
    fr: text.fr.trim() || first,
    ar: text.ar.trim() || first,
  };
}

/** The item a valid draft saves; `newId` is used for a new one. */
export function itemFromDraft(d: ItemDraft, newId: string): LibraryItem {
  const specs: Partial<Record<SpecKey, string>> = {};
  for (const [key, value] of Object.entries(d.specs)) {
    if (value?.trim()) specs[key as SpecKey] = value.trim();
  }
  const min = typedNumber(d.minStock);
  return {
    id: d.id ?? newId,
    category: d.category,
    shape: d.shape,
    threaded: d.threaded,
    name: complete(d.name),
    aliases: d.aliases
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
    unit: d.unit,
    specs,
    description: complete(d.description),
    recognise: complete(d.recognise),
    use: complete(d.use),
    discard: complete(d.discard),
    photoIds: d.photoIds,
    minStock: min === null || Number.isNaN(min) ? null : min,
    tracksBatches: d.tracksBatches,
    isReel: d.isReel,
    guideIds: d.guideIds,
    // An edited starter item stays known as one, so the link to its guides
    // and its place in the finder are kept.
    starter: d.starter,
    archived: false,
  };
}
