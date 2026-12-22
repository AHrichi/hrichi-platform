import type { Lang, Localized } from '../models';

/**
 * The movie ticket as the owner designs it (2026-12-24): one design for
 * the chair tickets printed at the park and for the ticket a visitor opens,
 * saves or prints from the website. It lives in the site's content
 * document (`tickets`), so it is drafted and published with the rest.
 *
 * Unlike the site's sections, the owner picks real colours here (a ticket
 * is their brand on paper), so the checks hold the line instead: ink on
 * paper must stay readable, and the QR code always prints black on white.
 */

// --------------------------------------------------------------- paper --

/**
 * Paper sizes: the two receipt printers' rolls, an A6 card (four to an A4
 * sheet), and a business-card size (ten to a sheet).
 */
export type TicketSize = 'receipt-58' | 'receipt-80' | 'a6' | 'card';
export const TICKET_SIZES: readonly TicketSize[] = [
  'receipt-58',
  'receipt-80',
  'a6',
  'card',
];

export interface PaperSize {
  /** Width of one ticket, in millimetres. */
  readonly widthMm: number;
  /** Height of one ticket; null on a roll, which is as long as it needs. */
  readonly heightMm: number | null;
  /** Tickets on one A4 sheet; 1 for a roll. */
  readonly perSheet: number;
  /** A roll printer: black only, no tear-off stub. */
  readonly receipt: boolean;
}

export const PAPER: Readonly<Record<TicketSize, PaperSize>> = {
  'receipt-58': { widthMm: 48, heightMm: null, perSheet: 1, receipt: true },
  'receipt-80': { widthMm: 72, heightMm: null, perSheet: 1, receipt: true },
  a6: { widthMm: 148, heightMm: 105, perSheet: 4, receipt: false },
  card: { widthMm: 85, heightMm: 55, perSheet: 10, receipt: false },
};

/** `stack`: one column. `stub`: the QR code and code on a tear-off side. */
export type TicketLayout = 'stack' | 'stub';
export const TICKET_LAYOUTS: readonly TicketLayout[] = ['stack', 'stub'];

export type TicketFont = 'sans' | 'rounded' | 'serif' | 'mono' | 'display';
export const TICKET_FONTS: readonly TicketFont[] = [
  'sans',
  'rounded',
  'serif',
  'mono',
  'display',
];

export type TicketBorder = 'none' | 'line' | 'dashed' | 'double' | 'notched';
export const TICKET_BORDERS: readonly TicketBorder[] = [
  'none',
  'line',
  'dashed',
  'double',
  'notched',
];

export type TicketCorners = 'square' | 'soft' | 'round';
export const TICKET_CORNERS: readonly TicketCorners[] = [
  'square',
  'soft',
  'round',
];

/** Where the owner's picture goes: a band on top, or behind, faded. */
export type ImagePlacement = 'top' | 'background';
export const IMAGE_PLACEMENTS: readonly ImagePlacement[] = [
  'top',
  'background',
];

export interface TicketImage {
  readonly url: string;
  readonly placement: ImagePlacement;
  /** How strong a background picture is, 10 to 60 (%): text stays on top. */
  readonly strength: number;
}

// -------------------------------------------------------------- blocks --

/**
 * What a ticket can show, each a block the owner orders, sizes and hides.
 * `line1`–`line3` are the owner's own lines, in the three languages.
 */
export type TicketField =
  | 'logo'
  | 'brand'
  | 'film'
  | 'when'
  | 'seat'
  | 'zone'
  | 'people'
  | 'price'
  | 'name'
  | 'pay'
  | 'qr'
  | 'code'
  | 'scan'
  | 'line1'
  | 'line2'
  | 'line3';

export const TICKET_FIELDS: readonly TicketField[] = [
  'logo',
  'brand',
  'film',
  'when',
  'seat',
  'zone',
  'people',
  'price',
  'name',
  'pay',
  'qr',
  'code',
  'scan',
  'line1',
  'line2',
  'line3',
];

/** The gate needs these: the code to read out, or the QR code to scan. */
export const NEEDED_FIELDS: readonly TicketField[] = ['qr', 'code'];

/** On a stub ticket, these go on the tear-off side. */
export const STUB_FIELDS: readonly TicketField[] = ['qr', 'code', 'scan'];

export type BlockSize = 's' | 'm' | 'l' | 'xl';
export const BLOCK_SIZES: readonly BlockSize[] = ['s', 'm', 'l', 'xl'];

export type BlockAlign = 'start' | 'center' | 'end';
export const BLOCK_ALIGNS: readonly BlockAlign[] = ['start', 'center', 'end'];

export interface TicketBlock {
  readonly field: TicketField;
  readonly visible: boolean;
  readonly size: BlockSize;
  readonly align: BlockAlign;
  /** Printed in the accent colour (the ink's, on a receipt). */
  readonly accent: boolean;
}

export interface TicketDesign {
  readonly size: TicketSize;
  readonly layout: TicketLayout;
  readonly font: TicketFont;
  readonly border: TicketBorder;
  readonly corners: TicketCorners;
  /** `#rrggbb`. */
  readonly paper: string;
  readonly ink: string;
  readonly accent: string;
  readonly image: TicketImage | null;
  /** Every field once, in the order printed. */
  readonly blocks: readonly TicketBlock[];
  /** The owner's three lines (always three). */
  readonly lines: readonly Localized[];
}

/** The tickets part of the site's content. */
export interface TicketSettings {
  /**
   * How to pay when a night gives a time to pay: at the park's desk, or
   * by transfer to these details. Shown on the ticket page and, when the
   * `pay` block is on, on the ticket.
   */
  readonly payNote: Localized;
  readonly design: TicketDesign;
}

// ------------------------------------------------------------- presets --

const EMPTY: Localized = { ar: '', fr: '', en: '' };

function block(
  field: TicketField,
  size: BlockSize,
  more: Partial<Omit<TicketBlock, 'field' | 'size'>> = {},
): TicketBlock {
  return {
    field,
    size,
    visible: more.visible ?? true,
    align: more.align ?? 'start',
    accent: more.accent ?? false,
  };
}

const CLASSIC_BLOCKS: readonly TicketBlock[] = [
  block('logo', 'm', { visible: false }),
  block('brand', 's', { accent: true }),
  block('film', 'xl'),
  block('when', 'm'),
  block('seat', 'l', { accent: true }),
  block('zone', 's'),
  block('people', 's'),
  block('price', 's'),
  block('name', 's'),
  block('pay', 's'),
  block('qr', 'l', { align: 'center' }),
  block('code', 'm', { align: 'center' }),
  block('scan', 's', { align: 'center' }),
  block('line1', 's', { visible: false }),
  block('line2', 's', { visible: false }),
  block('line3', 's', { visible: false }),
];

export type TicketPresetId = 'classic' | 'night' | 'receipt' | 'festive';
export const TICKET_PRESETS: readonly TicketPresetId[] = [
  'classic',
  'night',
  'receipt',
  'festive',
];

/** Ready-made designs to start from; the owner changes any of it after. */
export function ticketPreset(id: TicketPresetId): TicketDesign {
  const base: TicketDesign = {
    size: 'a6',
    layout: 'stub',
    font: 'sans',
    border: 'notched',
    corners: 'soft',
    paper: '#fffaf2',
    ink: '#24152c',
    accent: '#b4460f',
    image: null,
    blocks: CLASSIC_BLOCKS,
    lines: [EMPTY, EMPTY, EMPTY],
  };
  switch (id) {
    case 'classic':
      return base;
    case 'night':
      return {
        ...base,
        font: 'display',
        border: 'double',
        paper: '#141a33',
        ink: '#f7efe0',
        accent: '#f6b04a',
      };
    case 'receipt':
      return {
        ...base,
        size: 'receipt-80',
        layout: 'stack',
        font: 'mono',
        border: 'dashed',
        corners: 'square',
        paper: '#ffffff',
        ink: '#000000',
        accent: '#000000',
        blocks: CLASSIC_BLOCKS.map((b) => ({ ...b, align: 'center' })),
      };
    case 'festive':
      return {
        ...base,
        size: 'card',
        font: 'rounded',
        border: 'line',
        corners: 'round',
        paper: '#fff3e0',
        ink: '#3a1f0f',
        accent: '#a8232d',
        blocks: CLASSIC_BLOCKS.map((b) =>
          b.field === 'zone' || b.field === 'name' || b.field === 'scan'
            ? { ...b, visible: false }
            : b,
        ),
      };
  }
}

export const DEFAULT_TICKETS: TicketSettings = {
  payNote: {
    fr: 'Payez à l’accueil du parc, ou par virement : écrivez-nous sur WhatsApp avec votre code.',
    ar: 'ادفع في مكتب الاستقبال بالمنتزه، أو بالتحويل: راسلنا على واتساب مع رمزك.',
    en: 'Pay at the park’s front desk, or by transfer: message us on WhatsApp with your code.',
  },
  design: ticketPreset('classic'),
};

// ------------------------------------------------------------- colours --

const HEX = /^#[0-9a-f]{6}$/i;

export function isHexColor(v: string): boolean {
  return HEX.test(v);
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

/** WCAG contrast ratio of two `#rrggbb` colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  if (!isHexColor(a) || !isHexColor(b)) return 1;
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Text on the ticket: the normal reading level. */
export const MIN_INK_CONTRAST = 4.5;
/** Large accent text (the film, the chair): the large-text level. */
export const MIN_ACCENT_CONTRAST = 3;

/**
 * The colours as printed: a receipt printer has black only, so it prints
 * black on white whatever the design says.
 */
export function printedColors(d: TicketDesign): {
  paper: string;
  ink: string;
  accent: string;
} {
  return PAPER[d.size].receipt
    ? { paper: '#ffffff', ink: '#000000', accent: '#000000' }
    : { paper: d.paper, ink: d.ink, accent: d.accent };
}

/** The layout as printed: a roll has no tear-off side. */
export function printedLayout(d: TicketDesign): TicketLayout {
  return PAPER[d.size].receipt ? 'stack' : d.layout;
}

// -------------------------------------------------------------- checks --

export type TicketProblem =
  | 'bad-color'
  | 'low-contrast'
  | 'low-accent-contrast'
  | 'no-code'
  | 'bad-image'
  | 'bad-blocks';

/** What stops the design from being published; empty when it is fine. */
export function ticketProblems(d: TicketDesign): TicketProblem[] {
  const out = new Set<TicketProblem>();
  if (![d.paper, d.ink, d.accent].every(isHexColor)) out.add('bad-color');
  else {
    const c = printedColors(d);
    if (contrastRatio(c.paper, c.ink) < MIN_INK_CONTRAST) {
      out.add('low-contrast');
    }
    const accentUsed = d.blocks.some((b) => b.visible && b.accent);
    if (accentUsed && contrastRatio(c.paper, c.accent) < MIN_ACCENT_CONTRAST) {
      out.add('low-accent-contrast');
    }
  }
  const fields = d.blocks.map((b) => b.field);
  if (
    fields.length !== TICKET_FIELDS.length ||
    new Set(fields).size !== fields.length ||
    !TICKET_FIELDS.every((f) => fields.includes(f))
  ) {
    out.add('bad-blocks');
  }
  if (!d.blocks.some((b) => b.visible && NEEDED_FIELDS.includes(b.field))) {
    out.add('no-code');
  }
  if (
    d.image &&
    (!/^(https:\/\/|\/)/.test(d.image.url) ||
      d.image.url.length > 500 ||
      !Number.isInteger(d.image.strength) ||
      d.image.strength < 10 ||
      d.image.strength > 60)
  ) {
    out.add('bad-image');
  }
  return [...out];
}

// ------------------------------------------------------------- reading --

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
function oneOf<T extends string>(v: unknown, all: readonly T[], d: T): T {
  return (all as readonly unknown[]).includes(v) ? (v as T) : d;
}
function readLoc(v: unknown, d: Localized): Localized {
  if (!isObj(v)) return d;
  const s = (x: unknown, y: string) => (typeof x === 'string' ? x : y);
  return { ar: s(v['ar'], d.ar), fr: s(v['fr'], d.fr), en: s(v['en'], d.en) };
}

/**
 * The blocks as saved, made whole: unknown ones dropped, each field once,
 * and a field added later appended in the default's place.
 */
function readBlocks(
  raw: unknown,
  base: readonly TicketBlock[],
): readonly TicketBlock[] {
  if (!Array.isArray(raw)) return base;
  const out: TicketBlock[] = [];
  const seen = new Set<TicketField>();
  for (const b of raw) {
    if (!isObj(b)) continue;
    const field = b['field'];
    if (!(TICKET_FIELDS as readonly unknown[]).includes(field)) continue;
    if (seen.has(field as TicketField)) continue;
    seen.add(field as TicketField);
    const d =
      base.find((x) => x.field === field) ?? block(field as TicketField, 's');
    out.push({
      field: field as TicketField,
      visible: typeof b['visible'] === 'boolean' ? b['visible'] : d.visible,
      size: oneOf(b['size'], BLOCK_SIZES, d.size),
      align: oneOf(b['align'], BLOCK_ALIGNS, d.align),
      accent: typeof b['accent'] === 'boolean' ? b['accent'] : d.accent,
    });
  }
  for (const d of CLASSIC_BLOCKS) {
    if (!seen.has(d.field)) out.push({ ...d, visible: false });
  }
  return out;
}

export function readTickets(
  raw: unknown,
  base: TicketSettings,
): TicketSettings {
  if (!isObj(raw)) return base;
  const d = isObj(raw['design']) ? raw['design'] : null;
  const b = base.design;
  const color = (v: unknown, x: string) =>
    typeof v === 'string' && isHexColor(v) ? v.toLowerCase() : x;
  const img = d && isObj(d['image']) ? d['image'] : null;
  const lines = d && Array.isArray(d['lines']) ? d['lines'] : [];
  return {
    payNote: readLoc(raw['payNote'], base.payNote),
    design: d
      ? {
          size: oneOf(d['size'], TICKET_SIZES, b.size),
          layout: oneOf(d['layout'], TICKET_LAYOUTS, b.layout),
          font: oneOf(d['font'], TICKET_FONTS, b.font),
          border: oneOf(d['border'], TICKET_BORDERS, b.border),
          corners: oneOf(d['corners'], TICKET_CORNERS, b.corners),
          paper: color(d['paper'], b.paper),
          ink: color(d['ink'], b.ink),
          accent: color(d['accent'], b.accent),
          image:
            img && typeof img['url'] === 'string' && img['url']
              ? {
                  url: img['url'],
                  placement: oneOf(img['placement'], IMAGE_PLACEMENTS, 'top'),
                  strength:
                    typeof img['strength'] === 'number'
                      ? Math.round(img['strength'])
                      : 25,
                }
              : 'image' in d
                ? null
                : b.image,
          blocks: readBlocks(d['blocks'], b.blocks),
          lines: [0, 1, 2].map((i) => readLoc(lines[i], b.lines[i] ?? EMPTY)),
        }
      : b,
  };
}

// ---------------------------------------------------------- the ticket --

/**
 * One ticket's words, already in the reader's language, for the shared
 * ticket component. A value left empty hides its block.
 */
export interface TicketFace {
  readonly lang: Lang;
  readonly brand: string;
  readonly logoUrl: string;
  readonly film: string;
  readonly when: string;
  /** "Chair" and "A4", or "Seats" and "A4, A5". */
  readonly seatLabel: string;
  readonly seat: string;
  readonly zone: string;
  readonly people: string;
  readonly price: string;
  readonly name: string;
  /** "Pay by 18:00 · at the front desk…"; empty when nothing to pay. */
  readonly pay: string;
  readonly codeLabel: string;
  readonly code: string;
  /** What the QR code holds: the ticket page's address. */
  readonly qrText: string;
  readonly scan: string;
  /** "Cancelled", "Expired"…; empty for a good ticket. */
  readonly stamp: string;
}

/** The owner's three lines, in this language. */
export function ticketLines(d: TicketDesign, lang: Lang): string[] {
  return d.lines.map(
    (l) =>
      l[lang]?.trim() || l.fr?.trim() || l.en?.trim() || l.ar?.trim() || '',
  );
}

/** The time to pay, as the reader says it: "18:00" today, else the day. */
export function payByLabel(
  payBy: string,
  lang: Lang,
  now = new Date(),
): string {
  const at = new Date(payBy);
  const locale = lang === 'ar' ? 'ar-TN' : lang;
  const sameDay =
    at.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' }) ===
    now.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });
  return new Intl.DateTimeFormat(locale, {
    ...(sameDay ? {} : { weekday: 'long', day: 'numeric', month: 'long' }),
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Tunis',
  }).format(at);
}

/** Booked, unpaid, and its time to pay is over. */
export function payLapsed(
  b: { status: string; payBy: string | null; paid: boolean },
  now = Date.now(),
): boolean {
  return (
    b.status === 'booked' &&
    !b.paid &&
    b.payBy !== null &&
    Date.parse(b.payBy) <= now
  );
}
