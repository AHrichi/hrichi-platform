import { distanceM, type LatLon } from './build/measure';
import type { Localized } from './models';

/**
 * Teammates (ADR-0066): nudge someone on the team, and see on a map who
 * shares their place. The database decides who sees whom; this says how it
 * is read.
 */

// ------------------------------------------------------------- nudges --

/** The five everyone has: chosen, so each reads it in their own language. */
export const NUDGE_KINDS = ['hello', 'call', 'come', 'where', 'ok'] as const;
export type NudgeKind = (typeof NUDGE_KINDS)[number];

/** A nudge says one of the five, or `own`: words from a list (ADR-0067). */
export type NudgeSaid = NudgeKind | 'own';

/** Words the team wrote: one's own, or for everyone on it. */
export interface NudgeWords {
  readonly id: string;
  /** As written, in one language. */
  readonly words: string;
  /** For the whole team; otherwise only for this person. */
  readonly everyone: boolean;
  /** This person may take it off the list. */
  readonly removable: boolean;
}

/** As the database keeps them: this long, and this many a person. */
export const NUDGE_WORDS_MAX = 80;
export const NUDGE_WORDS_MOST = 20;

/** What will be kept of what was typed: one line, no spare spaces. */
export function tidyWords(typed: string): string {
  return typed.replace(/\s+/gu, ' ').trim();
}

/** The words' own picture: the emoji they start with, if words follow it. */
const PICTURED =
  /^(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*)\s*(\S.*)$/u;

export function pictured(words: string): {
  readonly picture: string | null;
  readonly text: string;
} {
  const found = PICTURED.exec(words);
  return found
    ? { picture: found[1], text: found[2] }
    : { picture: null, text: words };
}

export const NUDGE_ANSWERS = ['ok', 'coming', 'later'] as const;
export type NudgeAnswer = (typeof NUDGE_ANSWERS)[number];

export interface Nudge {
  readonly id: string;
  readonly kind: NudgeSaid;
  /** What it said, when `kind` is `own`. */
  readonly words: string | null;
  readonly fromId: string;
  readonly fromName: string;
  readonly toId: string;
  readonly toName: string;
  readonly at: string;
  readonly answer: NudgeAnswer | null;
  readonly answeredAt: string | null;
  /** Shared by the nudges sent to the whole team at once (ADR-0068). */
  readonly round: string | null;
}

/** After this, an unanswered nudge is only in the list, not over the page. */
export const NUDGE_FRESH_MS = 2 * 60 * 60_000;

/** The nudges still asking this person for an answer, the newest first. */
export function waitingFor(
  nudges: readonly Nudge[],
  me: string,
  now: Date,
): Nudge[] {
  return nudges
    .filter(
      (n) =>
        n.toId === me &&
        n.answer === null &&
        now.getTime() - Date.parse(n.at) < NUDGE_FRESH_MS,
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** Each time someone nudged: one nudge, or one a person for the team. */
export function nudgeRounds(nudges: readonly Nudge[]): (readonly Nudge[])[] {
  const rounds = new Map<string, Nudge[]>();
  for (const n of nudges) {
    const key = n.round ?? n.id;
    const round = rounds.get(key);
    if (round) round.push(n);
    else rounds.set(key, [n]);
  }
  return [...rounds.values()];
}

/** Who answered what, those on their way first and the silent ones last. */
export function byAnswer(
  round: readonly Nudge[],
): { readonly answer: NudgeAnswer | null; readonly nudges: Nudge[] }[] {
  return (['coming', 'ok', 'later', null] as const)
    .map((answer) => ({
      answer,
      nudges: round.filter((n) => n.answer === answer),
    }))
    .filter((group) => group.nudges.length > 0);
}

// ------------------------------------------------------------- places --

/** Where someone was when their phone last said so. */
export interface Place extends LatLon {
  readonly accuracyM: number;
  readonly at: string;
}

export interface Teammate {
  readonly id: string;
  readonly fullName: string;
  readonly role: Localized;
  /** Their role has pages in this app: they would see a nudge here. */
  readonly opens: boolean;
  /** Has a phone that rings when nudged. */
  readonly hears: boolean;
  /** May see on the map the places people share. */
  readonly sees: boolean;
  /** When the app last had them on it; null when unknown or not told. */
  readonly seenAt: string | null;
  /** They share their place until then; null when they don't. */
  readonly until: string | null;
  /** Null until their phone has a first position. */
  readonly place: Place | null;
}

/** How long a place can be shared for, in hours: it always ends. */
export const SHARE_HOURS = [1, 4, 8] as const;
export type ShareHours = (typeof SHARE_HOURS)[number];

/**
 * How much a place is worth: `live` while the phone is saying it, `recent`
 * for a quarter of an hour, then `old` (the phone is locked or the app is
 * closed: a web app can't read the GPS then).
 */
export type PlaceAge = 'live' | 'recent' | 'old';

export function placeAge(at: string, now: Date): PlaceAge {
  const age = now.getTime() - Date.parse(at);
  if (age <= 2 * 60_000) return 'live';
  return age <= 15 * 60_000 ? 'recent' : 'old';
}

/** Whole minutes since a moment, never below 0. */
export function minutesSince(at: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(at)) / 60_000));
}

/** Say it again at least this often: it shows the phone is still there. */
export const PLACE_EVERY_MS = 60_000;
/** And no more often than this, however fast someone walks. */
const PLACE_LEAST_MS = 10_000;
/** A move worth telling, m. */
const MOVED_M = 12;

/** What this phone last told the server. */
export interface SentPlace extends LatLon {
  readonly accuracyM: number;
  readonly at: number;
}

/**
 * Whether a new reading is worth sending: the first, one a minute, a real
 * move, or a much surer one. A phone standing still says little, and saves
 * its battery and the server.
 */
export function worthSending(
  last: SentPlace | null,
  next: LatLon & { readonly accuracyM: number },
  now: number,
): boolean {
  if (!last) return true;
  const age = now - last.at;
  if (age < PLACE_LEAST_MS) return false;
  if (age >= PLACE_EVERY_MS) return true;
  if (next.accuracyM < last.accuracyM / 2) return true;
  // A jump smaller than the GPS's own doubt isn't a move.
  return distanceM(last, next) > Math.max(MOVED_M, next.accuracyM);
}

/** A thing on the plan people can be near. */
export interface Landmark extends LatLon {
  readonly id: string;
  readonly name: string;
}

/** Close enough to say "near …", m. */
export const NEAR_M = 40;

/** The landmark someone is at, or null out in the open. */
export function nearestLandmark(
  place: LatLon,
  landmarks: readonly Landmark[],
): { readonly landmark: Landmark; readonly metres: number } | null {
  let best: { landmark: Landmark; metres: number } | null = null;
  for (const landmark of landmarks) {
    const metres = distanceM(place, landmark);
    if (metres <= NEAR_M && (!best || metres < best.metres)) {
      best = { landmark, metres };
    }
  }
  return best;
}

/**
 * Gabès, where the map opens until the plan is tied to it (a palm or an
 * element with both a place on the plan and a GPS position).
 */
export const GABES_AT: LatLon = { lat: 33.8815, lon: 10.0982 };

/** Around the park, for the map's first view, m. */
export const PARK_RADIUS_M = 1500;

/**
 * What the map opens on: the people at the park, or, when none is, the
 * park itself. Someone in town would shrink the park to a dot; "Everyone"
 * shows them too.
 */
export function atThePark<T extends LatLon>(
  places: readonly T[],
  park: LatLon,
): T[] {
  return places.filter((p) => distanceM(p, park) <= PARK_RADIUS_M);
}

/**
 * Oneself first, then who shares their place (the freshest first), then by
 * name.
 */
export function teamOrder(
  team: readonly Teammate[],
  me: string | null,
): Teammate[] {
  const placed = (t: Teammate) => (t.place ? Date.parse(t.place.at) : 0);
  return [...team].sort(
    (a, b) =>
      Number(b.id === me) - Number(a.id === me) ||
      placed(b) - placed(a) ||
      a.fullName.localeCompare(b.fullName),
  );
}

/** One or two letters for a marker: "Yassine B." is YB. */
export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((w) => [...w].find((c) => /\p{L}/u.test(c)) ?? '')
    .filter(Boolean);
  const two = [letters[0], letters.length > 1 ? letters.at(-1) : ''].join('');
  // Arabic letters would join into a word: a thin gap keeps them apart.
  return /\p{Script=Arabic}/u.test(two)
    ? [...two].join('\u200c')
    : two.toUpperCase();
}

/**
 * Markers that would cover each other, moved apart: those closer than
 * `room` go round their middle, in the order given, so each can be seen and
 * tapped. In any unit; the result has the same order.
 */
export function spreadOut(
  points: readonly { readonly x: number; readonly y: number }[],
  room: number,
): { readonly x: number; readonly y: number }[] {
  const group = points.map((_, i) => i);
  points.forEach((a, i) => {
    points.slice(0, i).forEach((b, j) => {
      if (Math.hypot(a.x - b.x, a.y - b.y) >= room) return;
      const [keep, drop] = [group[j] as number, group[i] as number];
      group.forEach((g, k) => {
        if (g === drop) group[k] = keep;
      });
    });
  });
  return points.map((p, i) => {
    const mates = points.filter((_, k) => group[k] === group[i]);
    if (mates.length === 1) return p;
    const x = mates.reduce((n, m) => n + m.x, 0) / mates.length;
    const y = mates.reduce((n, m) => n + m.y, 0) / mates.length;
    const turn = (mates.indexOf(p) / mates.length) * 2 * Math.PI;
    // Round enough that neighbours on the ring have their room.
    const r = room / 2 / Math.sin(Math.PI / mates.length);
    return { x: x + r * Math.cos(turn), y: y + r * Math.sin(turn) };
  });
}
