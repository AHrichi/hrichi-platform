import type { Lang, Localized } from '../models';

/**
 * The website's design engine (ADR-0042): how each home section looks,
 * the owner's own sections made from ready-made ones, and the site-wide
 * font and corners. All of it lives in the site's content document, so
 * it is saved as a draft and published with the rest.
 *
 * Every choice is a named option, never a raw colour or size: whatever
 * the owner picks stays readable, keeps the season's colours, and works
 * in Arabic as in French.
 */

// ------------------------------------------------------------- styles --

/**
 * A section's background. `auto` keeps the section's own look (the
 * cinema's night sky); the others paint it: the page's sand, white
 * paper, a tint of the season's colour, the season's colour itself, or
 * night.
 */
export type SectionTone =
  'auto' | 'sand' | 'paper' | 'soft' | 'accent' | 'dark';
export const SECTION_TONES: readonly SectionTone[] = [
  'auto',
  'sand',
  'paper',
  'soft',
  'accent',
  'dark',
];

export type SectionWidth = 'narrow' | 'normal' | 'wide';
export const SECTION_WIDTHS: readonly SectionWidth[] = [
  'narrow',
  'normal',
  'wide',
];

/** The room above and below the section. */
export type SectionSpace = 'compact' | 'normal' | 'roomy';
export const SECTION_SPACES: readonly SectionSpace[] = [
  'compact',
  'normal',
  'roomy',
];

/** Where the title and text sit: the reading side, or the middle. */
export type SectionAlign = 'start' | 'center';
export const SECTION_ALIGNS: readonly SectionAlign[] = ['start', 'center'];

export interface SectionStyle {
  readonly tone: SectionTone;
  readonly width: SectionWidth;
  readonly space: SectionSpace;
  readonly align: SectionAlign;
}

export const DEFAULT_STYLE: SectionStyle = {
  tone: 'auto',
  width: 'normal',
  space: 'normal',
  align: 'start',
};

// ----------------------------------------------------- custom sections --

/** How the owner's own section is laid out. */
export type CustomLayout =
  'text' | 'photo-start' | 'photo-end' | 'banner' | 'cards' | 'quote';
export const CUSTOM_LAYOUTS: readonly CustomLayout[] = [
  'text',
  'photo-start',
  'photo-end',
  'banner',
  'cards',
  'quote',
];

/** Where a section's button goes. */
export type ButtonTarget =
  'book' | 'cinema' | 'activities' | 'check' | 'whatsapp' | 'phone' | 'url';
export const BUTTON_TARGETS: readonly ButtonTarget[] = [
  'book',
  'cinema',
  'activities',
  'check',
  'whatsapp',
  'phone',
  'url',
];

export interface SectionButton {
  readonly label: Localized;
  readonly target: ButtonTarget;
  /** Only for `url`: an https link. */
  readonly url: string;
}

/** A photo, as the rest of the content keeps them. */
export interface DesignImage {
  readonly url: string;
  readonly alt: Localized;
}

export interface CustomItem {
  readonly title: Localized;
  readonly body: Localized;
  readonly image: DesignImage | null;
}

export interface CustomSection {
  readonly layout: CustomLayout;
  /** The heading; for a quote, who said it. */
  readonly title: Localized;
  /** The text; for a quote, the words. */
  readonly body: Localized;
  readonly image: DesignImage | null;
  /** The cards, for the `cards` layout. */
  readonly items: readonly CustomItem[];
  readonly button: SectionButton | null;
}

export const MAX_CUSTOM_SECTIONS = 12;
export const MAX_CUSTOM_ITEMS = 6;

/** An owner's section's id: `custom-` and a few letters, unique. */
export type CustomSectionId = `custom-${string}`;

export function isCustomId(id: unknown): id is CustomSectionId {
  return typeof id === 'string' && /^custom-[a-z0-9]{1,24}$/.test(id);
}

/** A new id that none of `taken` has. */
export function newCustomId(
  taken: readonly string[],
  random: () => number = Math.random,
): CustomSectionId {
  const used = new Set(taken);
  for (;;) {
    const id: CustomSectionId = `custom-${Math.floor(random() * 36 ** 6)
      .toString(36)
      .padStart(6, '0')}`;
    if (!used.has(id)) return id;
  }
}

// ----------------------------------------------------- site-wide look --

/** The headings' letters. Arabic keeps its own, readable stack. */
export type SiteFont = 'sans' | 'rounded' | 'serif';
export const SITE_FONTS: readonly SiteFont[] = ['sans', 'rounded', 'serif'];

export type SiteCorners = 'sharp' | 'soft' | 'round';
export const SITE_CORNERS: readonly SiteCorners[] = ['sharp', 'soft', 'round'];

export interface SiteDesign {
  readonly font: SiteFont;
  readonly corners: SiteCorners;
}

export const DEFAULT_DESIGN: SiteDesign = { font: 'sans', corners: 'soft' };

// ---------------------------------------------------------- templates --

/** The ready-made sections the owner starts from. */
export type SectionTemplateId =
  'announcement' | 'story' | 'highlights' | 'quote' | 'call' | 'text';
export const SECTION_TEMPLATES: readonly SectionTemplateId[] = [
  'announcement',
  'story',
  'highlights',
  'quote',
  'call',
  'text',
];

const L = (fr: string, ar: string, en: string): Localized => ({ fr, ar, en });
const NO_TEXT: Localized = { fr: '', ar: '', en: '' };

/**
 * A ready-made section, filled with example words in the three languages
 * so the owner sees it on the page at once and changes what it says.
 */
export function sectionFromTemplate(id: SectionTemplateId): {
  readonly style: SectionStyle;
  readonly custom: CustomSection;
} {
  const base = {
    title: NO_TEXT,
    body: NO_TEXT,
    image: null,
    items: [],
    button: null,
  };
  switch (id) {
    case 'announcement':
      return {
        style: { ...DEFAULT_STYLE, tone: 'accent', align: 'center' },
        custom: {
          ...base,
          layout: 'banner',
          title: L(
            'Nouveau cette saison',
            'جديد هذا الموسم',
            'New this season',
          ),
          body: L(
            'Dites en une phrase ce qui change au parc.',
            'قل في جملة واحدة ما الجديد في الحديقة.',
            'Say in one sentence what is new at the park.',
          ),
          button: {
            label: L('Réserver', 'احجز', 'Book'),
            target: 'book',
            url: '',
          },
        },
      };
    case 'story':
      return {
        style: DEFAULT_STYLE,
        custom: {
          ...base,
          layout: 'photo-start',
          title: L('Notre histoire', 'قصتنا', 'Our story'),
          body: L(
            'Qui vous êtes, depuis quand, et ce qui vous tient à cœur.',
            'من أنتم، ومنذ متى، وما الذي يهمكم.',
            'Who you are, since when, and what you care about.',
          ),
        },
      };
    case 'highlights': {
      const item = (fr: string, ar: string, en: string): CustomItem => ({
        title: L(fr, ar, en),
        body: NO_TEXT,
        image: null,
      });
      return {
        style: { ...DEFAULT_STYLE, tone: 'paper' },
        custom: {
          ...base,
          layout: 'cards',
          title: L('À ne pas manquer', 'لا تفوّتوا', 'Don’t miss'),
          items: [
            item('Premier point', 'النقطة الأولى', 'First thing'),
            item('Deuxième point', 'النقطة الثانية', 'Second thing'),
            item('Troisième point', 'النقطة الثالثة', 'Third thing'),
          ],
        },
      };
    }
    case 'quote':
      return {
        style: { ...DEFAULT_STYLE, tone: 'soft', align: 'center' },
        custom: {
          ...base,
          layout: 'quote',
          title: L('Un visiteur', 'زائر', 'A visitor'),
          body: L(
            'Ce qu’un visiteur a dit de sa journée.',
            'ما قاله زائر عن يومه.',
            'What a visitor said about their day.',
          ),
        },
      };
    case 'call':
      return {
        style: { ...DEFAULT_STYLE, tone: 'dark', align: 'center' },
        custom: {
          ...base,
          layout: 'banner',
          title: L(
            'Une question ? Écrivez-nous',
            'سؤال؟ راسلونا',
            'A question? Write to us',
          ),
          button: {
            label: L('WhatsApp', 'واتساب', 'WhatsApp'),
            target: 'whatsapp',
            url: '',
          },
        },
      };
    case 'text':
      return {
        style: DEFAULT_STYLE,
        custom: {
          ...base,
          layout: 'text',
          title: L('Un titre', 'عنوان', 'A title'),
          body: L('Votre texte.', 'نصّك.', 'Your text.'),
        },
      };
  }
}

// ------------------------------------------------------------ reading --

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function oneOf<T>(v: unknown, all: readonly T[], d: T): T {
  return (all as readonly unknown[]).includes(v) ? (v as T) : d;
}

function readLoc(v: unknown): Localized {
  const s = (x: unknown) => (typeof x === 'string' ? x : '');
  return isObj(v)
    ? { ar: s(v['ar']), fr: s(v['fr']), en: s(v['en']) }
    : NO_TEXT;
}

function readImage(v: unknown): DesignImage | null {
  return isObj(v) && typeof v['url'] === 'string' && v['url']
    ? { url: v['url'], alt: readLoc(v['alt']) }
    : null;
}

export function readStyle(raw: unknown): SectionStyle {
  if (!isObj(raw)) return DEFAULT_STYLE;
  return {
    tone: oneOf(raw['tone'], SECTION_TONES, DEFAULT_STYLE.tone),
    width: oneOf(raw['width'], SECTION_WIDTHS, DEFAULT_STYLE.width),
    space: oneOf(raw['space'], SECTION_SPACES, DEFAULT_STYLE.space),
    align: oneOf(raw['align'], SECTION_ALIGNS, DEFAULT_STYLE.align),
  };
}

/** An owner's section, or null when it has no layout it could show. */
export function readCustom(raw: unknown): CustomSection | null {
  if (!isObj(raw)) return null;
  const layout = raw['layout'];
  if (!(CUSTOM_LAYOUTS as readonly unknown[]).includes(layout)) return null;
  const b = raw['button'];
  return {
    layout: layout as CustomLayout,
    title: readLoc(raw['title']),
    body: readLoc(raw['body']),
    image: readImage(raw['image']),
    items: Array.isArray(raw['items'])
      ? raw['items'].filter(isObj).map((it) => ({
          title: readLoc(it['title']),
          body: readLoc(it['body']),
          image: readImage(it['image']),
        }))
      : [],
    button:
      isObj(b) && (BUTTON_TARGETS as readonly unknown[]).includes(b['target'])
        ? {
            label: readLoc(b['label']),
            target: b['target'] as ButtonTarget,
            url: typeof b['url'] === 'string' ? b['url'] : '',
          }
        : null,
  };
}

export function readDesign(raw: unknown, base: SiteDesign): SiteDesign {
  if (!isObj(raw)) return base;
  return {
    font: oneOf(raw['font'], SITE_FONTS, base.font),
    corners: oneOf(raw['corners'], SITE_CORNERS, base.corners),
  };
}

// ----------------------------------------------------------- checking --

/** What the content checks need from an owner's section. */
export interface CustomChecks {
  need(l: Localized, at: string, max: number): void;
  may(l: Localized, at: string, max: number): void;
  image(img: DesignImage | null, at: string): void;
  tooMany(at: string): void;
  badLink(at: string): void;
}

/**
 * An owner's section's problems: its heading in every language, the
 * quote's words, the cards' titles, the button's label and link.
 */
export function checkCustom(
  s: CustomSection,
  at: string,
  check: CustomChecks,
): void {
  check.need(s.title, `${at}.title`, 120);
  if (s.layout === 'quote') check.need(s.body, `${at}.body`, 600);
  else check.may(s.body, `${at}.body`, 4000);
  if (s.layout === 'photo-start' || s.layout === 'photo-end') {
    check.image(s.image, `${at}.image`);
  }
  if (s.layout === 'cards') {
    if (s.items.length === 0 || s.items.length > MAX_CUSTOM_ITEMS) {
      check.tooMany(`${at}.items`);
    }
    s.items.forEach((it, i) => {
      check.need(it.title, `${at}.items.${i}.title`, 80);
      check.may(it.body, `${at}.items.${i}.body`, 320);
      check.image(it.image, `${at}.items.${i}.image`);
    });
  }
  if (s.button) {
    check.need(s.button.label, `${at}.button.label`, 40);
    if (s.button.target === 'url' && !/^https:\/\/\S+$/.test(s.button.url)) {
      check.badLink(`${at}.button.url`);
    }
  }
}

// ------------------------------------------------------------ showing --

/** The text in the visitor's language, as the rest of the site picks it. */
function pick(l: Localized, lang: Lang): string {
  return l[lang]?.trim() || l.fr?.trim() || l.en?.trim() || l.ar?.trim() || '';
}

/** A short name for an owner's section in the editor's list. */
export function customName(s: CustomSection, lang: Lang): string {
  return pick(s.title, lang) || pick(s.body, lang).slice(0, 40);
}
