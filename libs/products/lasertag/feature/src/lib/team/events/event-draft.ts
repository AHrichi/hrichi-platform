import {
  type ArenaThemeId,
  type EventBody,
  type EventKind,
  FIRST_VENUE_BOOKING,
  localDay,
  localTime,
  momentOf,
  type TeamEventView,
} from '@ah/products/lasertag/domain';

/** An event as its form holds it: the venue's clock, whole dinars. */
export interface EventDraft {
  readonly kind: EventKind;
  readonly title: string;
  readonly place: string;
  readonly mapUrl: string;
  readonly day: string;
  readonly time: string;
  readonly hours: number;
  readonly places: number;
  /** Null says nothing about it, 0 says it is free. */
  readonly price: number | null;
  readonly theme: ArenaThemeId | 'none';
  readonly note: string;
}

const HOUR_MS = 3_600_000;
const WEEK_MS = 7 * 24 * HOUR_MS;

/** A new evening: a week away, once it is dark, where the last one was. */
export function newDraft(
  known: readonly TeamEventView[],
  now: Date,
): EventDraft {
  const last = known.reduce<TeamEventView | null>(
    (a, b) => (a && a.start > b.start ? a : b),
    null,
  );
  return {
    // The first one is for friends.
    kind: last ? 'open' : 'demo',
    title: '',
    place: last?.place ?? '',
    mapUrl: last?.mapUrl ?? '',
    day: localDay(new Date(now.getTime() + WEEK_MS), FIRST_VENUE_BOOKING),
    time: '19:00',
    hours: 3,
    places: last?.places ?? 12,
    price: null,
    theme: 'none',
    note: '',
  };
}

export function draftOf(event: TeamEventView): EventDraft {
  const start = new Date(event.start);
  return {
    kind: event.kind,
    title: event.title,
    place: event.place,
    mapUrl: event.mapUrl ?? '',
    day: localDay(start, FIRST_VENUE_BOOKING),
    time: localTime(start, FIRST_VENUE_BOOKING),
    hours: (Date.parse(event.end) - start.getTime()) / HOUR_MS,
    places: event.places,
    price: event.price === null ? null : event.price / 1000,
    theme: event.theme ?? 'none',
    note: event.note,
  };
}

/** What the server takes; `wrongParts` says what isn't right yet. */
export function bodyOf(draft: EventDraft): EventBody {
  const { day, time, mapUrl, price, theme, ...rest } = draft;
  return {
    ...rest,
    title: rest.title.trim(),
    place: rest.place.trim(),
    note: rest.note.trim(),
    mapUrl: mapUrl.trim() || null,
    start: momentOf(day, time, FIRST_VENUE_BOOKING) ?? '',
    price: price === null ? null : Math.round(price * 1000),
    theme: theme === 'none' ? null : theme,
  };
}
