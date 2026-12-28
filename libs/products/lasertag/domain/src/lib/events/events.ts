import * as v from 'valibot';
import { ARENA_THEME_IDS, type ArenaThemeId } from '../booking/themes';
import type { Launch } from './launch';

/**
 * Evenings in the removable arena (ADR-0070): where it stands, when, for
 * how many. Players say they are coming and can ask to hear about the next
 * ones; the manager's news reaches them in the app and on their phones.
 */
export const EVENT_KINDS = ['demo', 'open', 'tournament'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const EVENT_LIMITS = {
  title: 60,
  place: 120,
  mapUrl: 300,
  note: 400,
  news: 160,
  hours: 14,
  places: 200,
  /** In the currency's smallest unit: 1,000 TND. */
  price: 1_000_000,
  /** Events a venue has ahead of it. */
  ahead: 30,
  daysAhead: 400,
} as const;

const line = (min: number, max: number) =>
  v.pipe(v.string(), v.trim(), v.minLength(min), v.maxLength(max));

export const EventBodySchema = v.object({
  kind: v.picklist(EVENT_KINDS),
  title: line(3, EVENT_LIMITS.title),
  place: line(2, EVENT_LIMITS.place),
  /** A link to the place on a map. */
  mapUrl: v.nullable(
    v.pipe(
      v.string(),
      v.trim(),
      v.maxLength(EVENT_LIMITS.mapUrl),
      v.url(),
      v.startsWith('https://'),
    ),
  ),
  start: v.pipe(v.string(), v.maxLength(40), v.isoTimestamp()),
  hours: v.pipe(
    v.number(),
    v.minValue(0.5),
    v.maxValue(EVENT_LIMITS.hours),
    v.multipleOf(0.5),
  ),
  places: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(2),
    v.maxValue(EVENT_LIMITS.places),
  ),
  /** Per player; null when it isn't said, 0 when it's free. */
  price: v.nullable(
    v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.maxValue(EVENT_LIMITS.price),
    ),
  ),
  theme: v.nullable(v.picklist(ARENA_THEME_IDS)),
  note: v.pipe(v.string(), v.trim(), v.maxLength(EVENT_LIMITS.note)),
});
export type EventBody = v.InferOutput<typeof EventBodySchema>;

const DAY_MS = 86_400_000;

/** What a well-formed event still gets wrong. */
export function eventProblem(
  body: EventBody,
  now: Date,
): 'event-past' | 'event-far' | null {
  const start = Date.parse(body.start);
  if (start + body.hours * 3_600_000 <= now.getTime()) return 'event-past';
  return start > now.getTime() + EVENT_LIMITS.daysAhead * DAY_MS
    ? 'event-far'
    : null;
}

/** A draft shows to the team alone; a cancelled event says so. */
export type EventStatus = 'draft' | 'announced' | 'cancelled';

export interface EventView {
  readonly id: string;
  readonly kind: EventKind;
  readonly title: string;
  readonly place: string;
  readonly mapUrl: string | null;
  readonly start: string;
  readonly end: string;
  readonly places: number;
  /** How many players said they are coming: a number, never who. */
  readonly going: number;
  readonly price: number | null;
  readonly theme: ArenaThemeId | null;
  readonly note: string;
  readonly status: EventStatus;
  /** The teams are drawn: there is a table to look at. */
  readonly drawn: boolean;
}

/** What someone sees on the events page, signed in or not. */
export interface EventsView {
  readonly events: readonly EventView[];
  readonly currency: string;
  /** The reader's own; null while nobody is signed in. */
  readonly mine: {
    readonly going: readonly string[];
    readonly following: boolean;
  } | null;
  /** The key phones need to receive news; null when it isn't set up. */
  readonly pushKey: string | null;
}

export const FollowBodySchema = v.object({ on: v.boolean() });

/** What the venue says to everyone's app, before anyone signs in. */
export interface VenueNow {
  readonly launch: Launch;
  /** The arena's theme today; null leaves it to the calendar's themes. */
  readonly theme: ArenaThemeId | null;
  readonly next: EventView | null;
}

/** News for the people it concerns: all who follow, or those coming. */
export type NewsKind = 'announced' | 'message' | 'cancelled';
export const NewsBodySchema = v.object({ text: line(2, EVENT_LIMITS.news) });

/** One piece of news and how far it got. */
export interface NewsView {
  readonly id: string;
  readonly kind: NewsKind;
  readonly text: string;
  readonly at: string;
  /** People who find it in the app. */
  readonly people: number;
  /** Phones it was sent to so far. */
  readonly phones: number;
  /** Phones it didn't reach: switched off for good, or refused. */
  readonly missed: number;
  readonly done: boolean;
}

/** An event as the team sees it. */
export interface TeamEventView extends EventView {
  readonly news: readonly NewsView[];
}
export interface TeamEventsView {
  readonly events: readonly TeamEventView[];
  readonly currency: string;
  readonly followers: number;
  /** Phones that asked to be told. */
  readonly phones: number;
  /** Whether news can reach phones: the keys are set. */
  readonly pushOn: boolean;
}

/** Events that are over, for the start-to-finish list. */
export function isOver(event: Pick<EventView, 'end' | 'status'>, now: Date) {
  return event.status === 'announced' && Date.parse(event.end) <= now.getTime();
}

/**
 * The services browsers use to wake a phone. The server only ever sends to
 * these, whatever address a request claims to be a phone.
 */
export const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
] as const;
const PUSH_HOST_ENDINGS = [
  '.push.services.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
];

export function isPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    url.port === '' &&
    url.username === '' &&
    ((PUSH_HOSTS as readonly string[]).includes(url.hostname) ||
      PUSH_HOST_ENDINGS.some((end) => url.hostname.endsWith(end)))
  );
}

const base64Url = (min: number, max: number) =>
  v.pipe(
    v.string(),
    v.minLength(min),
    v.maxLength(max),
    v.regex(/^[A-Za-z0-9_-]+$/),
  );
export const PushBodySchema = v.object({
  endpoint: v.pipe(v.string(), v.maxLength(1024), v.check(isPushEndpoint)),
  keys: v.object({ p256dh: base64Url(80, 100), auth: base64Url(16, 32) }),
});
export type PushBody = v.InferOutput<typeof PushBodySchema>;
export const PushOffSchema = v.object({
  endpoint: v.pipe(v.string(), v.maxLength(1024)),
});
