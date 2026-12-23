import type { Lang } from '../models';

/** The words in the address, per language. Arabic keeps the French ones. */
export const PATH_WORDS: Readonly<
  Record<
    | 'activities'
    | 'cinema'
    | 'seats'
    | 'book'
    | 'info'
    | 'ticket'
    | 'check'
    | 'openday'
    | 'courses',
    Readonly<Record<Lang, string>>
  >
> = {
  activities: { fr: 'activites', ar: 'activites', en: 'activities' },
  cinema: { fr: 'cinema', ar: 'cinema', en: 'cinema' },
  seats: { fr: 'places', ar: 'places', en: 'seats' },
  book: { fr: 'reserver', ar: 'reserver', en: 'book' },
  info: { fr: 'infos-pratiques', ar: 'infos-pratiques', en: 'visit' },
  ticket: { fr: 'billet', ar: 'billet', en: 'ticket' },
  check: { fr: 'suivi', ar: 'suivi', en: 'check' },
  openday: { fr: 'portes-ouvertes', ar: 'portes-ouvertes', en: 'open-day' },
  courses: { fr: 'formations', ar: 'formations', en: 'courses' },
};

/**
 * The words no offer may take as its address: an offer's page is
 * `/<lang>/<slug>`, beside the site's own pages.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set(
  Object.values(PATH_WORDS).flatMap((w) => Object.values(w)),
);
