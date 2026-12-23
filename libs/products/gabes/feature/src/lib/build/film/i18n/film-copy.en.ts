/** A film's own page (ADR-0052). French and Arabic follow this shape. */
export interface FilmCopy {
  readonly back: string;
  readonly loading: string;
  readonly notFound: string;
  readonly failed: string;
  readonly offline: string;
  readonly ready: string;
  readonly left: string;
  readonly steps: Readonly<
    Record<'licence' | 'on-site' | 'poster' | 'story', string>
  >;
  readonly done: string;
  readonly night: string;
  readonly nightHint: string;
  readonly places: (count: string) => string;
  readonly licence: string;
  readonly noLicence: string;
  readonly site: string;
  readonly complete: string;
  readonly missing: (what: string) => string;
  readonly bookings: string;
  readonly noBookings: string;
  readonly booked: (taken: string, all: string) => string;
  readonly tickets: string;
  readonly ticketsHint: string;
  readonly saved: string;
}

export const FILM_EN: FilmCopy = {
  back: 'Movie nights',
  loading: 'Loading…',
  notFound: 'This movie night isn’t there any more.',
  failed: 'The film couldn’t be read. Try again.',
  offline: 'No connection: this page needs one.',
  ready: 'Ready for the evening',
  left: 'Before the evening',
  steps: {
    licence: 'Screening licence',
    'on-site': 'On the website',
    poster: 'Poster',
    story: 'Story',
  },
  done: 'done',
  night: 'The film and its time',
  nightHint: 'Its name, when it starts, how many may come in, and the licence.',
  places: (count) => `${count} places`,
  licence: 'licence saved',
  noLicence: 'no licence yet',
  site: 'What visitors see',
  complete: 'On the website, with its poster and story.',
  missing: (what) => `Missing: ${what}.`,
  bookings: 'Who booked',
  noBookings: 'Nobody has booked yet.',
  booked: (taken, all) => `${taken} of ${all} places booked`,
  tickets: 'Tickets',
  ticketsHint:
    'The ticket each visitor gets, and the ones to print, chair by chair.',
  saved: 'Saved.',
};
