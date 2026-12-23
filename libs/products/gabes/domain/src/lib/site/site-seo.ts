import type { Lang } from '../models';
import { PATH_WORDS } from './site-paths';
import type { OpeningPeriod, Price } from '../park-info';
import type { PublicScreening } from './cinema';
import { courseEnds, type PublicCourse } from './courses';
import type { SiteActivity, SiteContent, SiteOffer } from './site-content';
import { shownActivities, shownSections, text } from './site-content';

/**
 * The public site's addresses and what search engines read (ADR-0041).
 * Every page exists in the three languages, at `/fr/...`, `/ar/...` and
 * `/en/...`, each naming the others (hreflang), so a search in French finds
 * the French page and one in Arabic the Arabic page.
 */

/** Until the venue has its own domain (AI_HANDOFF §6). One place to change. */
export const SITE_URL = 'https://gabes-adventure.ahmed-hrichi.workers.dev';

export const SITE_LANGS: readonly Lang[] = ['fr', 'ar', 'en'];
/** The language of `/` and of search engines that ask for none. */
export const DEFAULT_SITE_LANG: Lang = 'fr';

export type SitePage =
  | 'home'
  | 'activities'
  | 'activity'
  | 'offer'
  | 'cinema'
  | 'seats'
  | 'book'
  | 'info'
  | 'ticket'
  | 'check'
  | 'openday'
  | 'courses';

export { PATH_WORDS } from './site-paths';

/**
 * A page's path, from the site root, with no trailing slash. Seat picking,
 * tickets and courses are one prerendered page each, told which screening,
 * ticket or course by the query: the site is static, with no server to
 * answer `/cinema/<any id>`, and a course the owner adds shows at once.
 */
export function pathOf(lang: Lang, page: SitePage, id?: string): string {
  const w = (k: keyof typeof PATH_WORDS) => PATH_WORDS[k][lang];
  switch (page) {
    case 'home':
      return `/${lang}`;
    case 'activities':
      return `/${lang}/${w('activities')}`;
    case 'activity':
      return `/${lang}/${w('activities')}/${id ?? ''}`;
    case 'offer':
      return `/${lang}/${id ?? ''}`;
    case 'cinema':
      return `/${lang}/${w('cinema')}`;
    case 'seats':
      return `/${lang}/${w('cinema')}/${w('seats')}${id ? `?s=${encodeURIComponent(id)}` : ''}`;
    case 'book':
      return `/${lang}/${w('book')}`;
    case 'info':
      return `/${lang}/${w('info')}`;
    case 'ticket':
      return `/${lang}/${w('ticket')}${id ? `?code=${encodeURIComponent(id)}` : ''}`;
    case 'check':
      return `/${lang}/${w('check')}${id ? `?ref=${encodeURIComponent(id)}` : ''}`;
    case 'openday':
      return `/${lang}/${w('openday')}`;
    case 'courses':
      return `/${lang}/${w('courses')}${id ? `?c=${encodeURIComponent(id)}` : ''}`;
  }
}

/** The same page in each language, for hreflang and the language switch. */
export function alternatesOf(
  page: SitePage,
  id?: string,
): Readonly<Record<Lang, string>> {
  return {
    fr: pathOf('fr', page, id),
    ar: pathOf('ar', page, id),
    en: pathOf('en', page, id),
  };
}

export const absolute = (path: string) => new URL(path, SITE_URL).href;

/**
 * Every page worth finding, for the prerender and the sitemap: home,
 * activities, each activity and offer, the cinema, the courses when there
 * are any, booking and the visit page, in each language. Seat picking and
 * tickets are not in it.
 */
export function indexedPaths(
  c: SiteContent,
  courses: readonly PublicCourse[] = [],
): string[] {
  const out: string[] = [];
  for (const lang of SITE_LANGS) {
    out.push(pathOf(lang, 'home'), pathOf(lang, 'activities'));
    for (const a of shownActivities(c))
      out.push(pathOf(lang, 'activity', a.slug));
    for (const o of c.offers.filter((o) => o.visible)) {
      out.push(pathOf(lang, 'offer', o.slug));
    }
    if (shownSections(c).includes('cinema')) out.push(pathOf(lang, 'cinema'));
    if (courses.length) out.push(pathOf(lang, 'courses'));
    out.push(pathOf(lang, 'book'), pathOf(lang, 'info'));
  }
  return out;
}

// ------------------------------------------------------------ JSON-LD --

const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/**
 * schema.org's picture of the park: what Google shows beside the results
 * (name, address, hours, links). Only what the owner gave is in it.
 */
export function parkJsonLd(
  c: SiteContent,
  lang: Lang,
  week: readonly OpeningPeriod[],
  prices: readonly Price[],
): object {
  const k = c.contact;
  const sameAs = [k.instagram, k.facebook, k.tiktok].filter(Boolean);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['AmusementPark', 'TouristAttraction', 'LocalBusiness'],
    '@id': `${SITE_URL}/#park`,
    name: c.brandName,
    description: text(c.seo.description, lang),
    url: absolute(pathOf(lang, 'home')),
    inLanguage: lang,
    address: {
      '@type': 'PostalAddress',
      streetAddress: text(k.address, lang) || undefined,
      addressLocality: 'Gabès',
      addressRegion: 'Gabès',
      addressCountry: 'TN',
    },
    touristType: ['Families', 'Groups', 'Companies', 'Schools'],
    keywords: text(c.seo.keywords, lang),
  };
  if (k.phone) data['telephone'] = k.phone;
  if (k.email) data['email'] = k.email;
  if (sameAs.length) data['sameAs'] = sameAs;
  if (k.lat !== null && k.lng !== null) {
    data['geo'] = {
      '@type': 'GeoCoordinates',
      latitude: k.lat,
      longitude: k.lng,
    };
  }
  if (k.mapsUrl) data['hasMap'] = k.mapsUrl;
  const image = c.seo.shareImage || c.heroImage?.url;
  if (image) data['image'] = absolute(image);
  if (c.logoUrl) data['logo'] = absolute(c.logoUrl);
  if (week.length) {
    data['openingHoursSpecification'] = week.map((p) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: `https://schema.org/${DAY_NAMES[p.weekday - 1]}`,
      opens: p.opens,
      closes: p.closes === '24:00' ? '23:59' : p.closes,
    }));
  }
  if (prices.length) {
    data['currenciesAccepted'] = 'TND';
    data['paymentAccepted'] = 'Cash';
  }
  data['amenityFeature'] = shownActivities(c).map((a) => ({
    '@type': 'LocationFeatureSpecification',
    name: text(a.name, lang),
    value: true,
  }));
  return data;
}

export function activityJsonLd(
  c: SiteContent,
  a: SiteActivity,
  lang: Lang,
  fromMillimes: number | null,
): object {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: `${text(a.name, lang)} · ${c.brandName}`,
    description: text(a.short, lang),
    url: absolute(pathOf(lang, 'activity', a.slug)),
    inLanguage: lang,
    keywords: text(a.keywords, lang),
    isPartOf: { '@id': `${SITE_URL}/#park` },
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Gabès',
      addressCountry: 'TN',
    },
  };
  if (a.image) data['image'] = absolute(a.image.url);
  if (fromMillimes !== null) {
    data['offers'] = {
      '@type': 'Offer',
      price: (fromMillimes / 1000).toFixed(3),
      priceCurrency: 'TND',
      url: absolute(pathOf(lang, 'book')),
    };
  }
  return data;
}

export function offerJsonLd(c: SiteContent, o: SiteOffer, lang: Lang): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: text(o.name, lang),
    serviceType: text(o.name, lang),
    description: text(o.short, lang),
    url: absolute(pathOf(lang, 'offer', o.slug)),
    inLanguage: lang,
    areaServed: { '@type': 'Country', name: 'Tunisia' },
    provider: { '@id': `${SITE_URL}/#park`, name: c.brandName },
    ...(o.image ? { image: absolute(o.image.url) } : {}),
  };
}

/** A course and its dates, from what the owner wrote about it. */
export function courseJsonLd(
  c: SiteContent,
  course: PublicCourse,
  lang: Lang,
): object {
  const url = absolute(pathOf(lang, 'courses', course.slug));
  const name = text(course.title, lang);
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name,
    description: text(course.body.summary, lang) || name,
    url,
    inLanguage: lang,
    provider: { '@id': `${SITE_URL}/#park`, name: c.brandName },
    ...(course.body.pictureUrl
      ? { image: absolute(course.body.pictureUrl) }
      : {}),
    ...(course.personMillimes === null
      ? {}
      : {
          offers: {
            '@type': 'Offer',
            category: 'Paid',
            price: (course.personMillimes / 1000).toFixed(3),
            priceCurrency: 'TND',
            url,
          },
        }),
    ...(course.sessions.length
      ? {
          hasCourseInstance: course.sessions.map((s) => ({
            '@type': 'CourseInstance',
            courseMode: 'Onsite',
            startDate: s.startsOn,
            endDate: courseEnds(s.startsOn, s.days),
            location: {
              '@type': 'Place',
              name: c.brandName,
              address: {
                '@type': 'PostalAddress',
                addressLocality: 'Gabès',
                addressCountry: 'TN',
              },
            },
          })),
        }
      : {}),
  };
}

/** The list of courses, each with its address. */
export function coursesJsonLd(
  courses: readonly PublicCourse[],
  lang: Lang,
): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: courses.map((x, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: text(x.title, lang),
      url: absolute(pathOf(lang, 'courses', x.slug)),
    })),
  };
}

export function screeningsJsonLd(
  c: SiteContent,
  screenings: readonly PublicScreening[],
  lang: Lang,
): object[] {
  return screenings.map((s) => ({
    '@context': 'https://schema.org',
    '@type': 'ScreeningEvent',
    name: s.title,
    startDate: s.startsAt,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    description: text(s.synopsis, lang) || text(c.texts.cinemaIntro, lang),
    ...(s.posterUrl ? { image: absolute(s.posterUrl) } : {}),
    workPresented: { '@type': 'Movie', name: s.title },
    location: {
      '@type': 'Place',
      name: c.brandName,
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Gabès',
        addressCountry: 'TN',
      },
    },
    offers: {
      '@type': 'Offer',
      url: absolute(pathOf(lang, 'seats', s.id)),
      availability:
        s.bookable && s.capacityLeft > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/SoldOut',
    },
    organizer: { '@id': `${SITE_URL}/#park`, name: c.brandName },
  }));
}

export function faqJsonLd(c: SiteContent, lang: Lang): object | null {
  const items = c.faq.filter((f) => text(f.q, lang) && text(f.a, lang));
  if (!items.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: text(f.q, lang),
      acceptedAnswer: { '@type': 'Answer', text: text(f.a, lang) },
    })),
  };
}

export function breadcrumbJsonLd(
  trail: readonly { readonly name: string; readonly path: string }[],
): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: t.name,
      item: absolute(t.path),
    })),
  };
}

/** The lowest price set for an activity, or null. */
export function priceFrom(
  prices: readonly Price[],
  activityId: string | null,
): number | null {
  const own = prices.filter((p) => p.activityId === activityId);
  if (!own.length) return null;
  return Math.min(...own.map((p) => p.amountMillimes));
}

/** `25.500 DT`, `25 DT` in the reader's way. */
export function formatDinars(millimes: number, lang: Lang): string {
  const n = new Intl.NumberFormat(
    lang === 'ar' ? 'ar-TN-u-nu-latn' : `${lang}-TN`,
    {
      minimumFractionDigits: millimes % 1000 ? 3 : 0,
      maximumFractionDigits: 3,
    },
  ).format(millimes / 1000);
  return lang === 'ar' ? `${n} د.ت` : `${n} DT`;
}
