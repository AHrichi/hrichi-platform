import type {
  Lang,
  Price,
  SiteActivity,
  SiteContent,
  SiteOffer,
} from '@ah/products/gabes/domain/site';
import {
  dinars,
  discountPercent,
  formatDinars,
  priceFrom,
  text,
} from '@ah/products/gabes/domain/site';

import { LOCALES, UI } from '../i18n/ui-copy';
import type { ArtKind } from '../ui/activity-art';

/** The facts shown on an activity's card and page, only those set. */
export function activityChips(
  a: SiteActivity,
  lang: Lang,
  prices: readonly Price[],
): string[] {
  const ui = UI[lang].common;
  const out: string[] = [];
  const from = a.activityId ? priceFrom(prices, a.activityId) : null;
  if (from !== null) out.push(ui.from(formatDinars(from, lang)));
  if (a.minAge !== null) out.push(ui.minAge(a.minAge));
  if (a.minHeightCm !== null) out.push(ui.minHeight(a.minHeightCm));
  if (a.durationMin !== null) out.push(ui.duration(a.durationMin));
  return out;
}

/** An offer's drawing, from its address. */
export function offerArt(o: SiteOffer): ArtKind {
  if (/team|entreprise|seminaire/.test(o.slug)) return 'team';
  if (/anniv|birthday|fete/.test(o.slug)) return 'party';
  if (/ecole|school|colonie|camp/.test(o.slug)) return 'school';
  return 'group';
}

/** A meta description from a text: one line, at most 160 characters. */
export function describe(...parts: string[]): string {
  const s = parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return s.length > 160 ? `${s.slice(0, 157).trimEnd()}…` : s;
}

export function keywordsOf(
  c: SiteContent,
  lang: Lang,
  ...own: string[]
): string {
  return [...own, text(c.seo.keywords, lang)].filter(Boolean).join(', ');
}

/** A path with a query (`/fr/billet?code=X`) as routerLink wants it. */
export function linkOf(path: string): {
  path: string;
  query: Record<string, string>;
} {
  const [p = '', q = ''] = path.split('?');
  return { path: p, query: Object.fromEntries(new URLSearchParams(q)) };
}

/** "samedi 3 juillet · 21:00", at the park's time. */
export function screeningWhen(
  startsAt: string,
  lang: Lang,
): { day: string; time: string } {
  const d = new Date(startsAt);
  const locale = LOCALES[lang];
  return {
    day: new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'Africa/Tunis',
    }).format(d),
    time: new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Africa/Tunis',
    }).format(d),
  };
}

/** The day a night is on, in Gabès: `YYYY-MM-DD`. */
export function filmDay(startsAt: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(startsAt));
}

export type FilmSoon = 'tonight' | 'tomorrow' | 'week' | 'later';

/** How near a night is, from the park's today (both `YYYY-MM-DD`). */
export function filmSoon(day: string, today: string): FilmSoon {
  const days = Math.round(
    (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      86_400_000,
  );
  if (days <= 0) return 'tonight';
  if (days === 1) return 'tomorrow';
  return days < 7 ? 'week' : 'later';
}

/** The directions link: the owner's, else the map pin, else a search. */
export function directionsOf(c: SiteContent): string {
  const k = c.contact;
  if (k.mapsUrl) return k.mapsUrl;
  if (k.lat !== null && k.lng !== null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${k.lat},${k.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.brandName} Gabès`)}`;
}

/** "à Gabès": the words people search with, in the title. */
export const IN_GABES: Readonly<Record<Lang, string>> = {
  fr: 'à Gabès',
  en: 'in Gabès',
  ar: 'في قابس',
};

const MY_TICKETS = 'gabes-site.my-tickets';
const MY_REQUESTS = 'gabes-site.my-requests';

/** The codes booked from this browser, newest first, so they can be found again. */
export function myTickets(): string[] {
  return readList(MY_TICKETS);
}

export function rememberTicket(code: string): void {
  remember(MY_TICKETS, code, myTickets());
}

/** The booking requests sent from this browser, newest first. */
export function myRequests(): string[] {
  return readList(MY_REQUESTS);
}

export function rememberRequest(ref: string): void {
  remember(MY_REQUESTS, ref, myRequests());
}

function readList(key: string): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(raw)
      ? raw.filter((x): x is string => typeof x === 'string').slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

function remember(key: string, item: string, list: string[]): void {
  try {
    localStorage.setItem(
      key,
      JSON.stringify([item, ...list.filter((c) => c !== item)].slice(0, 10)),
    );
  } catch {
    // Private mode: the address still works.
  }
}

/** "samedi 3 juillet" for a `YYYY-MM-DD` day. */
export function longDay(day: string, lang: Lang): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  return new Intl.DateTimeFormat(LOCALES[lang], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));
}

/** An offer's price line, when it has one: price, before, saving, last day. */
export interface DealView {
  readonly price: string;
  readonly note: string;
  readonly was: string;
  readonly save: string;
  readonly until: string;
}

export function dealOf(o: SiteOffer, lang: Lang): DealView | null {
  const ui = UI[lang].deal;
  if (o.priceMillimes === null && !o.endsOn) return null;
  const pct = discountPercent(o);
  return {
    price: o.priceMillimes === null ? '' : ui.price(dinars(o.priceMillimes)),
    note: text(o.priceNote, lang),
    was:
      pct !== null && o.wasMillimes !== null
        ? ui.was(dinars(o.wasMillimes))
        : '',
    save: pct !== null ? ui.save(pct) : '',
    until: o.endsOn ? ui.until(longDay(o.endsOn, lang)) : '',
  };
}

/** "300 places" while plenty are free; "Plus que 12 places" once few are. */
export function placesLine(limit: number, left: number, lang: Lang): string {
  const ui = UI[lang].openDay;
  return left <= Math.max(10, Math.floor(limit / 4))
    ? ui.left(left)
    : ui.places(left);
}
