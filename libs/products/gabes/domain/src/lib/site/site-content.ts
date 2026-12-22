import type { Lang, Localized } from '../models';
import { RESERVED_SLUGS } from './site-paths';
import {
  checkCountdown,
  checkDeal,
  checkOpenDay,
  DEFAULT_OPEN_DAY,
  MAX_COUNTDOWNS,
  NO_DEAL,
  type OfferDeal,
  offerEnded,
  type OpenDay,
  readCountdowns,
  readDeal,
  readOpenDay,
  type SiteCountdown,
} from './promos';
import {
  checkCustom,
  type CustomSection,
  type CustomSectionId,
  DEFAULT_STYLE,
  isCustomId,
  MAX_CUSTOM_SECTIONS,
  readCustom,
  readDesign,
  readStyle,
  type SectionStyle,
  type SiteDesign,
} from './site-design';
import {
  type CinemaZone,
  planProblems,
  type SeatingPlan,
  ZONE_KINDS,
  type ZoneKind,
} from './cinema';
import {
  isSeasonId,
  PARTICLE_LEVELS,
  type ParticleLevel,
  MAX_SEASON_WINDOWS,
  seasonWindowProblem,
  type SeasonId,
  type SiteTheme,
} from './seasons';
import {
  BUILT_IN_LOGO,
  filmKey,
  MAX_FILM_TICKETS,
  readTickets,
  ticketProblems,
  type TicketSettings,
} from './ticket-design';

/**
 * Everything the public site shows that the owner edits (ADR-0041): texts,
 * photos, the order of the home page's sections, the seasonal theme, the
 * activities and offers, the FAQ, contact details and what search engines
 * read. One document, saved as a draft and published whole.
 *
 * Prices and opening hours are not here: the site reads the ones the team
 * app already keeps (feature 6), so there is one place to change them.
 */
export const SITE_SCHEMA = 1;

export const SECTION_IDS = [
  'hero',
  'openday',
  'activities',
  'cinema',
  'offers',
  'soon',
  'why',
  'gallery',
  'hours',
  'faq',
  'location',
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

/** A built-in section, or one the owner made (ADR-0042). */
export type SectionKey = SectionId | CustomSectionId;

export interface SectionSetting {
  readonly id: SectionKey;
  readonly visible: boolean;
  /** How it looks (ADR-0042); missing means the built-in look. */
  readonly style?: SectionStyle;
  /** Only on the owner's own sections: what they say. */
  readonly custom?: CustomSection;
}

/** A section's look, the built-in one when it has none. */
export function styleOf(s: SectionSetting): SectionStyle {
  return s.style ?? DEFAULT_STYLE;
}

export function isBuiltin(id: SectionKey): id is SectionId {
  return (SECTION_IDS as readonly string[]).includes(id);
}

/** How the hero is laid out. */
export type HeroStyle = 'cinematic' | 'split' | 'centered';
export const HERO_STYLES: readonly HeroStyle[] = [
  'cinematic',
  'split',
  'centered',
];

/** How lists of activities and offers are laid out. */
export type CardStyle = 'grid' | 'rail';
export const CARD_STYLES: readonly CardStyle[] = ['grid', 'rail'];

export interface SiteLayout {
  /** The home page's sections, top to bottom; the hero is always first. */
  readonly sections: readonly SectionSetting[];
  readonly hero: HeroStyle;
  readonly cards: CardStyle;
  /** The site-wide font and corners (ADR-0042). */
  readonly design: SiteDesign;
}

/** A photo: a link to the site's media store (or any https image). */
export interface SiteImage {
  readonly url: string;
  /** What it shows, for people who can't see it and for search engines. */
  readonly alt: Localized;
}

/** What the illustration and the schema.org type follow. */
export type SiteActivityKind =
  | 'ropes'
  | 'zipline'
  | 'climbing'
  | 'archery'
  | 'paintball'
  | 'mini-golf'
  | 'cinema'
  | 'camping'
  | 'other';

export const SITE_ACTIVITY_KINDS: readonly SiteActivityKind[] = [
  'ropes',
  'zipline',
  'climbing',
  'archery',
  'paintball',
  'mini-golf',
  'cinema',
  'camping',
  'other',
];

export interface SiteActivity {
  /** Its address: `/fr/activites/<slug>`. Lower case, dashes. */
  readonly slug: string;
  readonly kind: SiteActivityKind;
  /** The team app's activity it is, for its prices; null: none set. */
  readonly activityId: string | null;
  readonly name: Localized;
  /** One line on the card. */
  readonly short: Localized;
  /** The activity's page. Blank lines make paragraphs. */
  readonly body: Localized;
  readonly image: SiteImage | null;
  /** Set by the team; null shows "ask us". */
  readonly minAge: number | null;
  readonly minHeightCm: number | null;
  readonly durationMin: number | null;
  /** Words people search for, comma separated, per language. */
  readonly keywords: Localized;
  readonly visible: boolean;
  /** Shown first and larger on the home page. */
  readonly featured: boolean;
}

/** A way to come: team building, birthdays, schools, groups. */
/** A way to come: and, with a price and an end, a bundle (ADR-0043). */
export interface SiteOffer extends OfferDeal {
  readonly slug: string;
  readonly name: Localized;
  readonly short: Localized;
  readonly body: Localized;
  /** What is included, one per line. */
  readonly points: Localized;
  readonly image: SiteImage | null;
  readonly keywords: Localized;
  readonly visible: boolean;
  /**
   * The park's activities this offer takes in, by slug, in the owner's
   * order: a team day with the ropes, paintball and a private movie night.
   * Empty: the page shows the park's activities, as before.
   */
  readonly activities: readonly string[];
}

/** How many activities one offer can name. */
export const MAX_OFFER_ACTIVITIES = 12;

export interface FaqItem {
  readonly q: Localized;
  readonly a: Localized;
}

export interface WhyItem {
  readonly title: Localized;
  readonly body: Localized;
}

export interface SiteContact {
  /** As people dial it: `+216 ...`. Empty hides it. */
  readonly phone: string;
  readonly whatsapp: string;
  readonly email: string;
  readonly instagram: string;
  readonly facebook: string;
  readonly tiktok: string;
  readonly address: Localized;
  /** A Google Maps link to the gate. */
  readonly mapsUrl: string;
  readonly lat: number | null;
  readonly lng: number | null;
}

export interface SiteTexts {
  readonly tagline: Localized;
  readonly heroTitle: Localized;
  readonly heroSubtitle: Localized;
  readonly heroCta: Localized;
  readonly activitiesTitle: Localized;
  readonly activitiesIntro: Localized;
  readonly cinemaTitle: Localized;
  readonly cinemaIntro: Localized;
  readonly offersTitle: Localized;
  readonly offersIntro: Localized;
  readonly whyTitle: Localized;
  readonly galleryTitle: Localized;
  readonly hoursTitle: Localized;
  readonly hoursNote: Localized;
  readonly faqTitle: Localized;
  readonly locationTitle: Localized;
  readonly bookTitle: Localized;
  readonly bookIntro: Localized;
  /** A line across the top of every page (an offer, a closure). */
  readonly banner: Localized;
}

export interface SiteSeo {
  /** The home page's title in search results. */
  readonly title: Localized;
  readonly description: Localized;
  /** Words for the whole site, comma separated. */
  readonly keywords: Localized;
  /** The picture shown when a link is shared. */
  readonly shareImage: string;
}

export interface SiteContent {
  readonly schema: typeof SITE_SCHEMA;
  readonly brandName: string;
  readonly logoUrl: string;
  readonly theme: SiteTheme;
  readonly layout: SiteLayout;
  readonly heroImage: SiteImage | null;
  readonly texts: SiteTexts;
  readonly why: readonly WhyItem[];
  readonly activities: readonly SiteActivity[];
  readonly offers: readonly SiteOffer[];
  readonly gallery: readonly SiteImage[];
  readonly faq: readonly FaqItem[];
  readonly contact: SiteContact;
  readonly seo: SiteSeo;
  /** The movie nights' plan when a screening has none of its own. */
  readonly cinema: SeatingPlan;
  /** The open day (ADR-0043): off until the owner sets it. */
  readonly openDay: OpenDay;
  /** What's coming to the park, counted down to on the home page. */
  readonly countdowns: readonly SiteCountdown[];
  /** The movie ticket's design and how to pay (2026-12-24). */
  readonly tickets: TicketSettings;
}

export const MAX_ACTIVITIES = 24;
export const MAX_OFFERS = 12;
export const MAX_GALLERY = 40;
export const MAX_FAQ = 30;
export const MAX_WHY = 6;
export const MAX_SHORT = 160;
export const MAX_BODY = 4000;
export const MAX_LINE = 120;

export const LANGS: readonly Lang[] = ['fr', 'ar', 'en'];

export function text(l: Localized | null | undefined, lang: Lang): string {
  if (!l) return '';
  return l[lang]?.trim() || l.fr?.trim() || l.en?.trim() || l.ar?.trim() || '';
}

/** Paragraphs of a body text: blank lines split them. */
export function paragraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Lines of a list text. */
export function lines(body: string): string[] {
  return body
    .split('\n')
    .map((p) => p.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

export function isSlug(s: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 60;
}

/** An image link the site may show: https, or a path on the site itself. */
/**
 * The logo the site and its tickets show: the owner's upload, else the
 * park's own, built into both apps.
 */
export function siteLogo(c: Pick<SiteContent, 'logoUrl'>): string {
  return c.logoUrl || BUILT_IN_LOGO;
}

export function isImageUrl(url: string): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export type ContentProblemKind =
  | 'missing-text'
  | 'too-long'
  | 'bad-slug'
  | 'duplicate-slug'
  | 'bad-image'
  | 'bad-number'
  | 'too-many'
  | 'bad-season'
  | 'bad-contact'
  | 'bad-cinema'
  | 'bad-link'
  | 'bad-date'
  | 'bad-ticket';

/** A problem and where it is, for the editor to point at. */
export interface ContentProblem {
  readonly kind: ContentProblemKind;
  /** `activities.2.name.ar`, `theme.windows.0`. */
  readonly at: string;
}

/**
 * What stops the content from being published. A text the site needs is
 * filled in every language: a visitor in Arabic should never meet French.
 */
export function contentProblems(c: SiteContent): ContentProblem[] {
  const out: ContentProblem[] = [];
  const need = (l: Localized, at: string, max: number) => {
    for (const lang of LANGS) {
      const v = l?.[lang]?.trim() ?? '';
      if (!v) out.push({ kind: 'missing-text', at: `${at}.${lang}` });
      else if (v.length > max)
        out.push({ kind: 'too-long', at: `${at}.${lang}` });
    }
  };
  const may = (l: Localized, at: string, max: number) => {
    for (const lang of LANGS) {
      if ((l?.[lang]?.trim().length ?? 0) > max) {
        out.push({ kind: 'too-long', at: `${at}.${lang}` });
      }
    }
  };
  const image = (img: SiteImage | null, at: string) => {
    if (img && !isImageUrl(img.url)) out.push({ kind: 'bad-image', at });
    if (img) may(img.alt, `${at}.alt`, MAX_LINE);
  };
  const whole = (v: number | null, max: number, at: string) => {
    if (v !== null && (!Number.isInteger(v) || v < 0 || v > max)) {
      out.push({ kind: 'bad-number', at });
    }
  };

  if (!c.brandName.trim() || c.brandName.length > 60) {
    out.push({ kind: 'missing-text', at: 'brandName' });
  }
  if (c.logoUrl && !isImageUrl(c.logoUrl)) {
    out.push({ kind: 'bad-image', at: 'logoUrl' });
  }

  // texts: the hero's and the titles are needed; intros may be empty.
  const t = c.texts;
  need(t.heroTitle, 'texts.heroTitle', MAX_LINE);
  need(t.heroCta, 'texts.heroCta', 40);
  for (const k of [
    'activitiesTitle',
    'cinemaTitle',
    'offersTitle',
    'whyTitle',
    'galleryTitle',
    'hoursTitle',
    'faqTitle',
    'locationTitle',
    'bookTitle',
  ] as const) {
    need(t[k], `texts.${k}`, MAX_LINE);
  }
  for (const k of [
    'tagline',
    'heroSubtitle',
    'activitiesIntro',
    'cinemaIntro',
    'offersIntro',
    'hoursNote',
    'bookIntro',
    'banner',
  ] as const) {
    may(
      t[k],
      `texts.${k}`,
      k === 'tagline' || k === 'banner' ? MAX_LINE : MAX_SHORT * 2,
    );
  }
  image(c.heroImage, 'heroImage');

  if (c.why.length > MAX_WHY) out.push({ kind: 'too-many', at: 'why' });
  c.why.forEach((w, i) => {
    need(w.title, `why.${i}.title`, MAX_LINE);
    need(w.body, `why.${i}.body`, MAX_SHORT * 2);
  });

  const slugs = (
    items: readonly { slug: string }[],
    at: string,
    max: number,
  ) => {
    if (items.length > max) out.push({ kind: 'too-many', at });
    const seen = new Set<string>();
    items.forEach((it, i) => {
      if (!isSlug(it.slug))
        out.push({ kind: 'bad-slug', at: `${at}.${i}.slug` });
      else if (seen.has(it.slug)) {
        out.push({ kind: 'duplicate-slug', at: `${at}.${i}.slug` });
      }
      seen.add(it.slug);
    });
  };
  slugs(c.activities, 'activities', MAX_ACTIVITIES);
  c.activities.forEach((a, i) => {
    const at = `activities.${i}`;
    need(a.name, `${at}.name`, 60);
    need(a.short, `${at}.short`, MAX_SHORT);
    may(a.body, `${at}.body`, MAX_BODY);
    may(a.keywords, `${at}.keywords`, 300);
    image(a.image, `${at}.image`);
    whole(a.minAge, 99, `${at}.minAge`);
    whole(a.minHeightCm, 250, `${at}.minHeightCm`);
    whole(a.durationMin, 24 * 60, `${at}.durationMin`);
  });
  slugs(c.offers, 'offers', MAX_OFFERS);
  c.offers.forEach((o, i) => {
    const at = `offers.${i}`;
    need(o.name, `${at}.name`, 60);
    need(o.short, `${at}.short`, MAX_SHORT);
    may(o.body, `${at}.body`, MAX_BODY);
    may(o.points, `${at}.points`, 1200);
    may(o.keywords, `${at}.keywords`, 300);
    image(o.image, `${at}.image`);
  });
  // An offer can't take the address of one of the site's pages.
  c.offers.forEach((o, i) => {
    if (RESERVED_SLUGS.has(o.slug)) {
      out.push({ kind: 'duplicate-slug', at: `offers.${i}.slug` });
    }
  });
  // An activity and an offer can't share an address.
  const offerSlugs = new Set(c.offers.map((o) => o.slug));
  c.activities.forEach((a, i) => {
    if (offerSlugs.has(a.slug)) {
      out.push({ kind: 'duplicate-slug', at: `activities.${i}.slug` });
    }
  });

  if (c.gallery.length > MAX_GALLERY)
    out.push({ kind: 'too-many', at: 'gallery' });
  c.gallery.forEach((g, i) => image(g, `gallery.${i}`));
  if (c.faq.length > MAX_FAQ) out.push({ kind: 'too-many', at: 'faq' });
  c.faq.forEach((f, i) => {
    need(f.q, `faq.${i}.q`, 200);
    need(f.a, `faq.${i}.a`, 1200);
  });

  const k = c.contact;
  if (k.phone && !/^\+?[\d\s.-]{8,20}$/.test(k.phone)) {
    out.push({ kind: 'bad-contact', at: 'contact.phone' });
  }
  if (k.whatsapp && !/^\+?[\d\s.-]{8,20}$/.test(k.whatsapp)) {
    out.push({ kind: 'bad-contact', at: 'contact.whatsapp' });
  }
  if (k.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k.email)) {
    out.push({ kind: 'bad-contact', at: 'contact.email' });
  }
  for (const key of ['instagram', 'facebook', 'tiktok', 'mapsUrl'] as const) {
    if (k[key] && !/^https:\/\//.test(k[key])) {
      out.push({ kind: 'bad-contact', at: `contact.${key}` });
    }
  }
  if (
    (k.lat !== null && (k.lat < -90 || k.lat > 90)) ||
    (k.lng !== null && (k.lng < -180 || k.lng > 180))
  ) {
    out.push({ kind: 'bad-contact', at: 'contact.lat' });
  }
  may(k.address, 'contact.address', 200);

  need(c.seo.title, 'seo.title', 70);
  need(c.seo.description, 'seo.description', 170);
  may(c.seo.keywords, 'seo.keywords', 600);
  if (c.seo.shareImage && !isImageUrl(c.seo.shareImage)) {
    out.push({ kind: 'bad-image', at: 'seo.shareImage' });
  }

  // The open day, the countdowns and the offers' prices (ADR-0043).
  const promo = {
    need,
    may,
    image,
    badNumber: (at: string) => out.push({ kind: 'bad-number', at }),
    badDate: (at: string) => out.push({ kind: 'bad-date', at }),
  };
  checkOpenDay(c.openDay, promo);
  if (c.countdowns.length > MAX_COUNTDOWNS) {
    out.push({ kind: 'too-many', at: 'countdowns' });
  }
  c.countdowns.forEach((x, i) => checkCountdown(x, `countdowns.${i}`, promo));
  c.offers.forEach((o, i) => checkDeal(o, `offers.${i}`, promo));

  if (!isSeasonId(c.theme.fixed))
    out.push({ kind: 'bad-season', at: 'theme.fixed' });
  if (c.theme.windows.length > MAX_SEASON_WINDOWS) {
    out.push({ kind: 'too-many', at: 'theme.windows' });
  }
  c.theme.windows.forEach((w, i) => {
    if (seasonWindowProblem(w))
      out.push({ kind: 'bad-season', at: `theme.windows.${i}` });
  });
  for (const [season, url] of Object.entries(c.theme.heroImages)) {
    if (url && !isImageUrl(url)) {
      out.push({ kind: 'bad-image', at: `theme.heroImages.${season}` });
    }
  }

  if (planProblems(c.cinema).length)
    out.push({ kind: 'bad-cinema', at: 'cinema' });
  may(c.tickets.payNote, 'tickets.payNote', 400);
  for (const p of ticketProblems(c.tickets.design)) {
    out.push({ kind: 'bad-ticket', at: `tickets.design.${p}` });
  }
  if (c.tickets.films.length > MAX_FILM_TICKETS) {
    out.push({ kind: 'too-many', at: 'tickets.films' });
  }
  c.tickets.films.forEach((f, i) => {
    if (!filmKey(f.film)) {
      out.push({ kind: 'missing-text', at: `tickets.films.${i}.film` });
    }
    for (const p of ticketProblems(f.design)) {
      out.push({ kind: 'bad-ticket', at: `tickets.films.${i}.design.${p}` });
    }
  });

  // The owner's own sections (ADR-0042).
  const custom = c.layout.sections.filter((s) => s.custom);
  if (custom.length > MAX_CUSTOM_SECTIONS) {
    out.push({ kind: 'too-many', at: 'layout.sections' });
  }
  c.layout.sections.forEach((s, i) => {
    if (!s.custom) return;
    checkCustom(s.custom, `layout.sections.${i}.custom`, {
      need,
      may,
      image,
      tooMany: (at) => out.push({ kind: 'too-many', at }),
      badLink: (at) => out.push({ kind: 'bad-link', at }),
    });
  });
  return out;
}

// ------------------------------------------------------------ reading --

/**
 * The content from the server (or an older draft) made whole: what is
 * missing or of the wrong shape takes the default's value, so an older
 * document or a hand edit never breaks the site.
 */
export function readSiteContent(raw: unknown, base: SiteContent): SiteContent {
  if (!isObject(raw)) return base;
  const loc = (v: unknown, d: Localized): Localized =>
    isObject(v)
      ? {
          ar: str(v['ar'], d.ar),
          fr: str(v['fr'], d.fr),
          en: str(v['en'], d.en),
        }
      : d;
  const EMPTY: Localized = { ar: '', fr: '', en: '' };
  const img = (v: unknown): SiteImage | null =>
    isObject(v) && typeof v['url'] === 'string' && v['url']
      ? { url: v['url'], alt: loc(v['alt'], EMPTY) }
      : null;
  const num = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

  const texts = isObject(raw['texts']) ? raw['texts'] : {};
  const readTexts = Object.fromEntries(
    Object.entries(base.texts).map(([k, d]) => [k, loc(texts[k], d)]),
  ) as unknown as SiteTexts;

  const layout = isObject(raw['layout']) ? raw['layout'] : {};
  const sections = readSections(layout['sections'], base.layout.sections);

  const theme = isObject(raw['theme']) ? raw['theme'] : {};
  const windows = Array.isArray(theme['windows'])
    ? theme['windows'].filter(isObject).map((w) => ({
        season: isSeasonId(w['season']) ? w['season'] : ('none' as SeasonId),
        from: str(w['from'], ''),
        to: str(w['to'], ''),
      }))
    : base.theme.windows;
  const greetings: Partial<Record<SeasonId, Localized>> = {};
  if (isObject(theme['greetings'])) {
    for (const [k, v] of Object.entries(theme['greetings'])) {
      if (isSeasonId(k)) greetings[k] = loc(v, EMPTY);
    }
  }
  const heroImages: Partial<Record<SeasonId, string>> = {};
  if (isObject(theme['heroImages'])) {
    for (const [k, v] of Object.entries(theme['heroImages'])) {
      if (isSeasonId(k) && typeof v === 'string' && v) heroImages[k] = v;
    }
  }

  const activities = Array.isArray(raw['activities'])
    ? raw['activities'].filter(isObject).map((a): SiteActivity => {
        const d =
          base.activities.find((b) => b.slug === a['slug']) ?? BLANK_ACTIVITY;
        return {
          slug: str(a['slug'], d.slug),
          kind: (SITE_ACTIVITY_KINDS as readonly unknown[]).includes(a['kind'])
            ? (a['kind'] as SiteActivityKind)
            : d.kind,
          activityId:
            typeof a['activityId'] === 'string' && a['activityId']
              ? a['activityId']
              : null,
          name: loc(a['name'], d.name),
          short: loc(a['short'], d.short),
          body: loc(a['body'], d.body),
          image: 'image' in a ? img(a['image']) : d.image,
          minAge: 'minAge' in a ? num(a['minAge']) : d.minAge,
          minHeightCm:
            'minHeightCm' in a ? num(a['minHeightCm']) : d.minHeightCm,
          durationMin:
            'durationMin' in a ? num(a['durationMin']) : d.durationMin,
          keywords: loc(a['keywords'], d.keywords),
          visible: bool(a['visible'], true),
          featured: bool(a['featured'], false),
        };
      })
    : base.activities;

  const offers = Array.isArray(raw['offers'])
    ? raw['offers'].filter(isObject).map((o): SiteOffer => {
        const d = base.offers.find((b) => b.slug === o['slug']) ?? BLANK_OFFER;
        return {
          slug: str(o['slug'], d.slug),
          name: loc(o['name'], d.name),
          short: loc(o['short'], d.short),
          body: loc(o['body'], d.body),
          points: loc(o['points'], d.points),
          image: 'image' in o ? img(o['image']) : d.image,
          keywords: loc(o['keywords'], d.keywords),
          visible: bool(o['visible'], true),
          activities: Array.isArray(o['activities'])
            ? [
                ...new Set(
                  o['activities'].filter(
                    (s): s is string =>
                      typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s),
                  ),
                ),
              ].slice(0, MAX_OFFER_ACTIVITIES)
            : d.activities,
          ...readDeal(o, d),
        };
      })
    : base.offers;

  const contact = isObject(raw['contact']) ? raw['contact'] : {};
  const seo = isObject(raw['seo']) ? raw['seo'] : {};
  const cinema = readPlan(raw['cinema'], base.cinema);

  return {
    schema: SITE_SCHEMA,
    brandName: str(raw['brandName'], base.brandName),
    logoUrl: str(raw['logoUrl'], base.logoUrl),
    theme: {
      mode:
        theme['mode'] === 'fixed'
          ? 'fixed'
          : theme['mode'] === 'auto'
            ? 'auto'
            : base.theme.mode,
      fixed: isSeasonId(theme['fixed']) ? theme['fixed'] : base.theme.fixed,
      windows,
      greetings: isObject(theme['greetings'])
        ? greetings
        : base.theme.greetings,
      heroImages: isObject(theme['heroImages'])
        ? heroImages
        : base.theme.heroImages,
      particles: (PARTICLE_LEVELS as readonly unknown[]).includes(
        theme['particles'],
      )
        ? (theme['particles'] as ParticleLevel)
        : base.theme.particles,
      motifs:
        typeof theme['motifs'] === 'boolean'
          ? theme['motifs']
          : base.theme.motifs,
    },
    layout: {
      sections,
      hero: (HERO_STYLES as readonly unknown[]).includes(layout['hero'])
        ? (layout['hero'] as HeroStyle)
        : base.layout.hero,
      cards: (CARD_STYLES as readonly unknown[]).includes(layout['cards'])
        ? (layout['cards'] as CardStyle)
        : base.layout.cards,
      design: readDesign(layout['design'], base.layout.design),
    },
    heroImage: 'heroImage' in raw ? img(raw['heroImage']) : base.heroImage,
    texts: readTexts,
    why: Array.isArray(raw['why'])
      ? raw['why'].filter(isObject).map((w) => ({
          title: loc(w['title'], EMPTY),
          body: loc(w['body'], EMPTY),
        }))
      : base.why,
    activities,
    offers,
    gallery: Array.isArray(raw['gallery'])
      ? raw['gallery'].map(img).filter((g): g is SiteImage => g !== null)
      : base.gallery,
    faq: Array.isArray(raw['faq'])
      ? raw['faq'].filter(isObject).map((f) => ({
          q: loc(f['q'], EMPTY),
          a: loc(f['a'], EMPTY),
        }))
      : base.faq,
    contact: {
      phone: str(contact['phone'], base.contact.phone),
      whatsapp: str(contact['whatsapp'], base.contact.whatsapp),
      email: str(contact['email'], base.contact.email),
      instagram: str(contact['instagram'], base.contact.instagram),
      facebook: str(contact['facebook'], base.contact.facebook),
      tiktok: str(contact['tiktok'], base.contact.tiktok),
      address: loc(contact['address'], base.contact.address),
      mapsUrl: str(contact['mapsUrl'], base.contact.mapsUrl),
      lat: 'lat' in contact ? num(contact['lat']) : base.contact.lat,
      lng: 'lng' in contact ? num(contact['lng']) : base.contact.lng,
    },
    seo: {
      title: loc(seo['title'], base.seo.title),
      description: loc(seo['description'], base.seo.description),
      keywords: loc(seo['keywords'], base.seo.keywords),
      shareImage: str(seo['shareImage'], base.seo.shareImage),
    },
    cinema,
    openDay: readOpenDay(raw['openDay'], base.openDay),
    countdowns: readCountdowns(raw['countdowns'], base.countdowns),
    tickets: readTickets(raw['tickets'], base.tickets),
  };
}

function readSections(
  raw: unknown,
  base: readonly SectionSetting[],
): SectionSetting[] {
  const out: SectionSetting[] = [{ id: 'hero', visible: true }];
  const seen = new Set<SectionKey>(['hero']);
  if (Array.isArray(raw)) {
    for (const s of raw) {
      if (!isObject(s)) continue;
      const id = s['id'];
      const visible = s['visible'] !== false;
      if ((SECTION_IDS as readonly unknown[]).includes(id)) {
        if (seen.has(id as SectionId)) continue;
        seen.add(id as SectionId);
        out.push(
          'style' in s
            ? { id: id as SectionId, visible, style: readStyle(s['style']) }
            : { id: id as SectionId, visible },
        );
      } else if (isCustomId(id) && !seen.has(id)) {
        // An owner's section without a layout it could show is dropped.
        const custom = readCustom(s['custom']);
        if (!custom) continue;
        seen.add(id);
        out.push({ id, visible, style: readStyle(s['style']), custom });
      }
    }
  }
  // A section added to the site later shows up where the default puts it:
  // after the section it follows there when the owner's layout has that
  // one (the open day right under the hero), else at the end.
  const saved = new Set(seen);
  base.forEach((s, i) => {
    if (seen.has(s.id)) return;
    const before = base[i - 1]?.id;
    const at =
      before && saved.has(before) ? out.findIndex((x) => x.id === before) : -1;
    out.splice(at < 0 ? out.length : at + 1, 0, s);
    seen.add(s.id);
  });
  return out;
}

export function readPlan(raw: unknown, base: SeatingPlan): SeatingPlan {
  if (!isObject(raw) || !Array.isArray(raw['zones'])) return base;
  const zones = raw['zones'].filter(isObject).map((z): CinemaZone => ({
    id: str(z['id'], ''),
    name: {
      ar: str(isObject(z['name']) ? z['name']['ar'] : '', ''),
      fr: str(isObject(z['name']) ? z['name']['fr'] : '', ''),
      en: str(isObject(z['name']) ? z['name']['en'] : '', ''),
    },
    blurb: {
      ar: str(isObject(z['blurb']) ? z['blurb']['ar'] : '', ''),
      fr: str(isObject(z['blurb']) ? z['blurb']['fr'] : '', ''),
      en: str(isObject(z['blurb']) ? z['blurb']['en'] : '', ''),
    },
    kind: ZONE_KINDS.includes(z['kind'] as ZoneKind)
      ? (z['kind'] as ZoneKind)
      : 'chair',
    priceMillimes:
      typeof z['priceMillimes'] === 'number' ? z['priceMillimes'] : null,
    rows: typeof z['rows'] === 'number' ? z['rows'] : 1,
    // `perRow` is the plan before blocks: one block of that many.
    blocks: Array.isArray(z['blocks'])
      ? z['blocks'].map((n) => (typeof n === 'number' ? n : 0))
      : [typeof z['perRow'] === 'number' ? z['perRow'] : 1],
    aisle: typeof z['aisle'] === 'number' ? z['aisle'] : 1,
    seatsPer: typeof z['seatsPer'] === 'number' ? z['seatsPer'] : 1,
    color: str(z['color'], '#b4460f'),
  }));
  const plan = { zones };
  return planProblems(plan).length ? base : plan;
}

const BLANK: Localized = { ar: '', fr: '', en: '' };

const BLANK_ACTIVITY: SiteActivity = {
  slug: '',
  kind: 'other',
  activityId: null,
  name: BLANK,
  short: BLANK,
  body: BLANK,
  image: null,
  minAge: null,
  minHeightCm: null,
  durationMin: null,
  keywords: BLANK,
  visible: true,
  featured: false,
};

const BLANK_OFFER: SiteOffer = {
  slug: '',
  name: BLANK,
  short: BLANK,
  body: BLANK,
  points: BLANK,
  image: null,
  keywords: BLANK,
  visible: true,
  activities: [],
  ...NO_DEAL,
};

export function blankActivity(slug: string): SiteActivity {
  return { ...BLANK_ACTIVITY, slug };
}

export function blankOffer(slug: string): SiteOffer {
  return { ...BLANK_OFFER, slug };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function str(v: unknown, d: string): string {
  return typeof v === 'string' ? v : d;
}

/** The built-in sections shown, in order (what the menus follow). */
export function visibleSections(layout: SiteLayout): SectionId[] {
  return layout.sections
    .filter((s) => s.visible)
    .map((s) => s.id)
    .filter(isBuiltin);
}

/**
 * Every section the home page draws, the owner's own included, in order,
 * with the cinema off as `shownSections` says.
 */
export function pageSections(c: SiteContent): SectionSetting[] {
  const shown = new Set<SectionKey>(shownSections(c));
  return c.layout.sections.filter(
    (s) => s.visible && (s.custom ? true : shown.has(s.id)),
  );
}

/**
 * The home page's sections as visitors get them, and what the menus
 * follow. The movie nights are off when the owner hides their section or
 * hides the cinema activity: either way, hiding it takes it everywhere.
 */
export function shownSections(c: SiteContent): SectionId[] {
  const cinemas = c.activities.filter((a) => a.kind === 'cinema');
  const cinemaHidden = cinemas.length > 0 && !cinemas.some((a) => a.visible);
  return visibleSections(c.layout).filter(
    (id) => !(id === 'cinema' && cinemaHidden),
  );
}

/** The activities shown, featured first, in the owner's order otherwise. */
/**
 * What an offer's page shows under its activities, and picks on the
 * request form: the ones it names that are on the site, in its order; or,
 * when it names none (or none of them is shown), the park's first six.
 */
export function offerActivities(
  c: SiteContent,
  o: SiteOffer,
): { list: SiteActivity[]; named: boolean } {
  const shown = shownActivities(c);
  const named = o.activities
    .map((slug) => shown.find((a) => a.slug === slug))
    .filter((a): a is SiteActivity => !!a);
  return named.length
    ? { list: named, named: true }
    : { list: shown.slice(0, 6), named: false };
}

/** The offers on the site: shown, and not past their last day. */
export function shownOffers(c: SiteContent, now: number): SiteOffer[] {
  return c.offers.filter((o) => o.visible && !offerEnded(o, now));
}

export function shownActivities(c: SiteContent): SiteActivity[] {
  const shown = c.activities.filter((a) => a.visible);
  return [
    ...shown.filter((a) => a.featured),
    ...shown.filter((a) => !a.featured),
  ];
}
