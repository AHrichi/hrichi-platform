export type FoundGroup = 'people' | 'planned' | 'pages' | 'guides' | 'site';

/** The quick search (ADR-0052). French and Arabic follow this shape. */
export interface SearchCopy {
  readonly title: string;
  readonly close: string;
  readonly label: string;
  readonly hint: string;
  readonly start: string;
  readonly groups: Readonly<Record<FoundGroup, string>>;
  readonly found: (count: string) => string;
  readonly none: (typed: string) => string;
  readonly noneHint: string;
  readonly reading: string;
  readonly offline: string;
  readonly failed: string;
}

export const SEARCH_EN: SearchCopy = {
  title: 'Search',
  close: 'Close the search',
  label: 'What are you looking for?',
  hint: 'A name, a booking code, a phone number or a page.',
  start: 'Often opened',
  groups: {
    people: 'People and bookings',
    planned: 'Films, camps, courses and events',
    pages: 'Pages',
    guides: 'Guides and materials',
    site: 'On the site',
  },
  found: (count) => (count === '1' ? '1 result' : `${count} results`),
  none: (typed) => `Nothing for “${typed}”.`,
  noneHint: 'Try one word, the start of the code, or the last four digits.',
  reading: 'Looking through the bookings…',
  offline: 'No connection: the bookings aren’t searched.',
  failed: 'The bookings couldn’t be read: they aren’t searched.',
};
