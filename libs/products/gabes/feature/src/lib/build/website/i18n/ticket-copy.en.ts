import type {
  BlockAlign,
  BlockSize,
  ImagePlacement,
  TicketBorder,
  TicketCorners,
  TicketField,
  TicketFont,
  TicketLayout,
  TicketPresetId,
  TicketProblem,
  TicketSize,
} from '@ah/products/gabes/domain/site';

/** The ticket designer's words (Website page, Tickets tab). */
export interface TicketCopy {
  readonly title: string;
  readonly lead: string;
  readonly designFor: string;
  readonly everyFilm: string;
  readonly ownMark: string;
  readonly filmsHint: string;
  readonly usesDefault: (film: string) => string;
  readonly giveOwn: string;
  readonly giveOwnHint: string;
  readonly ownNote: (film: string) => string;
  readonly dropOwn: string;
  readonly usePoster: string;
  readonly noImage: string;
  readonly shownMeta: (n: string, total: string) => string;
  readonly linesMeta: (n: string) => string;
  readonly hardToRead: string;
  readonly blockOptions: (field: string) => string;
  readonly printsAt: (w: string, h: string) => string;
  readonly taller: (h: string) => string;
  readonly presets: string;
  readonly presetsHint: string;
  readonly presetNames: Readonly<Record<TicketPresetId, string>>;
  readonly paperTitle: string;
  readonly size: string;
  readonly sizes: Readonly<Record<TicketSize, string>>;
  readonly receiptNote: string;
  readonly layout: string;
  readonly layouts: Readonly<Record<TicketLayout, string>>;
  readonly font: string;
  readonly fonts: Readonly<Record<TicketFont, string>>;
  readonly border: string;
  readonly borders: Readonly<Record<TicketBorder, string>>;
  readonly corners: string;
  readonly cornerNames: Readonly<Record<TicketCorners, string>>;
  readonly colorsTitle: string;
  readonly paper: string;
  readonly ink: string;
  readonly accent: string;
  readonly contrast: (ratio: string) => string;
  readonly imageTitle: string;
  readonly imageHint: string;
  readonly placement: string;
  readonly placements: Readonly<Record<ImagePlacement, string>>;
  readonly strength: string;
  readonly blocksTitle: string;
  readonly blocksHint: string;
  readonly fields: Readonly<Record<TicketField, string>>;
  readonly show: (field: string) => string;
  readonly up: (field: string) => string;
  readonly down: (field: string) => string;
  readonly blockSize: string;
  readonly sizeNames: Readonly<Record<BlockSize, string>>;
  readonly align: string;
  readonly alignNames: Readonly<Record<BlockAlign, string>>;
  readonly accentBlock: string;
  readonly drag: string;
  readonly linesTitle: string;
  readonly line: (n: string) => string;
  readonly payTitle: string;
  readonly payNote: string;
  readonly payNoteHint: string;
  readonly preview: string;
  readonly previewHint: string;
  readonly previewLang: string;
  readonly previewPay: string;
  readonly testPrint: string;
  readonly sample: {
    readonly film: string;
    readonly seat: string;
    readonly zone: string;
    readonly name: string;
    readonly people: string;
    readonly price: string;
    readonly payBy: string;
    readonly scan: string;
    readonly seatLabel: string;
    readonly codeLabel: string;
  };
  readonly problems: Readonly<Record<TicketProblem, string>>;
}

export const TICKET_EN: TicketCopy = {
  title: 'The movie ticket',
  lead: 'One default ticket for every film, and a film’s own ticket when you want one: the chair tickets printed at the park and the tickets visitors open on the website use them. Saved and published with the rest of the site.',
  designFor: 'Ticket for',
  everyFilm: 'Every film (the default ticket)',
  ownMark: ' · its own ticket',
  filmsHint:
    'Every night of a film prints its ticket. A film shows here once it has a night.',
  usesDefault: (f) => `“${f}” prints the default ticket.`,
  giveOwn: 'Give this film its own ticket',
  giveOwnHint:
    'It starts as a copy of the default; other films keep the default.',
  ownNote: (f) =>
    `You’re designing the ticket of “${f}”: its nights print it, other films keep the default.`,
  dropOwn: 'Back to the default ticket',
  usePoster: 'Use the film’s poster',
  noImage: 'No picture',
  shownMeta: (n, t) => `${n} of ${t} shown`,
  linesMeta: (n) => `${n} of 3 written`,
  hardToRead: '⚠ hard to read',
  blockOptions: (f) => `Settings for “${f}”`,
  printsAt: (w, h) => `Prints at ${w} × ${h} mm`,
  taller: (h) =>
    `Taller than its paper (${h} mm): what it shows needs more room. Hide or shrink a block to keep it smaller.`,
  presets: 'Start from',
  presetsHint:
    'A ready-made design replaces the colours, paper and blocks; your lines and how-to-pay text stay.',
  presetNames: {
    classic: 'Classic',
    night: 'Night sky',
    receipt: 'Receipt printer',
    festive: 'Festive card',
  },
  paperTitle: 'Paper',
  size: 'Size',
  sizes: {
    'receipt-58': 'Receipt roll 58 mm',
    'receipt-80': 'Receipt roll 80 mm',
    a6: 'A6 card (4 per A4)',
    card: 'Small card (10 per A4)',
  },
  receiptNote:
    'A receipt printer prints black only and in one column: colours, the picture and the tear-off side are left off.',
  layout: 'Layout',
  layouts: { stack: 'One column', stub: 'Tear-off side with the QR code' },
  font: 'Lettering',
  fonts: {
    sans: 'Plain',
    rounded: 'Rounded',
    serif: 'Classic serif',
    mono: 'Typewriter',
    display: 'Poster',
  },
  border: 'Edge',
  borders: {
    none: 'None',
    line: 'Line',
    dashed: 'Dashes',
    double: 'Double line',
    notched: 'Torn-ticket notches',
  },
  corners: 'Corners',
  cornerNames: { square: 'Square', soft: 'Soft', round: 'Round' },
  colorsTitle: 'Colours',
  paper: 'Paper',
  ink: 'Text',
  accent: 'Highlight',
  contrast: (r) => `Contrast ${r} : 1`,
  imageTitle: 'Picture',
  imageHint:
    'A band across the top, or faded behind the text. The QR code always stays black on white.',
  placement: 'Where',
  placements: { top: 'Band on top', background: 'Behind, faded' },
  strength: 'How strong',
  blocksTitle: 'What the ticket shows',
  blocksHint:
    'Drag to reorder, or use the arrows. Hidden blocks are not printed. The gate needs the QR code or the code.',
  fields: {
    logo: 'Logo',
    brand: 'Park name',
    film: 'Film',
    when: 'Day and time',
    seat: 'Chair',
    zone: 'Zone',
    people: 'People',
    price: 'Price',
    name: 'Name',
    pay: 'Time to pay',
    qr: 'QR code',
    code: 'Code',
    scan: '“Show at the gate”',
    line1: 'Your line 1',
    line2: 'Your line 2',
    line3: 'Your line 3',
  },
  show: (f) => `Show “${f}”`,
  up: (f) => `Move “${f}” up`,
  down: (f) => `Move “${f}” down`,
  blockSize: 'Size',
  sizeNames: { s: 'S', m: 'M', l: 'L', xl: 'XL' },
  align: 'Align',
  alignNames: { start: 'Start', center: 'Centre', end: 'End' },
  accentBlock: 'Highlight colour',
  drag: 'Drag to move',
  linesTitle: 'Your own lines',
  line: (n) => `Line ${n}`,
  payTitle: 'How to pay',
  payNote: 'Text shown while a booking waits to be paid',
  payNoteHint:
    'Where and how to pay: the desk’s hours, or the transfer details (D17, RIB). Shown on the ticket page when a night gives a time to pay.',
  preview: 'Preview',
  previewHint: 'A sample ticket, as it prints and as visitors see it.',
  previewLang: 'Language',
  previewPay: 'Waiting to be paid',
  testPrint: 'Print a test ticket',
  sample: {
    film: 'The Lion King',
    seat: 'A4',
    zone: 'Deckchairs',
    name: 'Salma B.',
    people: '1 person',
    price: '12.000 DT',
    payBy: 'To pay by 18:00',
    scan: 'Show this code at the gate.',
    seatLabel: 'Chair',
    codeLabel: 'Code',
  },
  problems: {
    'bad-color': 'A colour is not valid.',
    'low-contrast':
      'The text is hard to read on this paper: pick a darker or lighter colour.',
    'low-accent-contrast':
      'The highlight colour is hard to read on this paper.',
    'no-code': 'Show the QR code or the code: the gate needs one.',
    'bad-image': 'The picture is not valid.',
    'bad-blocks':
      'The blocks are mixed up: pick a ready-made design to reset them.',
  },
};
