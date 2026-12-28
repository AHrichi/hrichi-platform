import * as v from 'valibot';
import type { AssistantProfile } from '@ah/shared/assistant';
import { layoutFor } from '../arena/plan';
import type { ZoneId } from '../match/arena';
import type { ModeId } from '../match/log';
import { topZone } from '../match/summary';
import type { MatchView } from '../match/upload';

/**
 * A match recap (ADR-0033, P6): the facts of the player's own game, then
 * lines the app words in the reader's language. Always available, offline
 * included. An AI can tell the same facts as a commentator would, but only
 * from these facts, with no names: other players stay out of the prompt.
 */
export interface RecapFacts {
  readonly mode: ModeId;
  readonly won: boolean;
  readonly draw: boolean;
  readonly placement: number;
  readonly players: number;
  readonly mvp: boolean;
  readonly tags: number;
  readonly deaths: number;
  readonly assists: number;
  /** Whole percent. */
  readonly accuracy: number;
  readonly shots: number;
  readonly headshots: number;
  readonly longestStreak: number;
  readonly infections: number;
  /** Seconds into the game when the player was infected; null if never. */
  readonly infectedAtS: number | null;
  readonly durationS: number;
  readonly zone: ZoneId | null;
  /** Whole percent of the game spent in `zone`. */
  readonly zoneShare: number;
  readonly hasNemesis: boolean;
  readonly hasVictim: boolean;
}

export function recapFacts(view: MatchView): RecapFacts | null {
  const mine = view.mine;
  if (!mine) return null;
  const s = mine.stats;
  const where = topZone(mine.heatmap, layoutFor(view.arena));
  return {
    mode: view.mode as ModeId,
    won: mine.won,
    draw: view.winner === 'draw',
    placement: s.placement,
    players: view.players.length,
    mvp: view.mvp === s.slot,
    tags: s.tags,
    deaths: s.deaths,
    assists: s.assists,
    accuracy: Math.round(s.accuracy * 100),
    shots: s.shots,
    headshots: s.headshots,
    longestStreak: s.longestStreak,
    infections: s.infections,
    infectedAtS: s.infectedAtS,
    durationS: view.durationS,
    zone: where?.zone ?? null,
    zoneShare: Math.round((where?.share ?? 0) * 100),
    hasNemesis: s.nemesis !== null,
    hasVictim: s.victim !== null,
  };
}

/** One line of the recap: a copy key and its numbers. */
export type RecapLine =
  | {
      readonly key: 'won' | 'lost' | 'draw';
      readonly placement: number;
      readonly players: number;
    }
  | { readonly key: 'mvp' }
  | { readonly key: 'tags'; readonly tags: number; readonly deaths: number }
  | { readonly key: 'streak'; readonly streak: number }
  | { readonly key: 'sharp'; readonly accuracy: number; readonly shots: number }
  | { readonly key: 'headshots'; readonly headshots: number }
  | { readonly key: 'assists'; readonly assists: number }
  | { readonly key: 'infections'; readonly infections: number }
  | { readonly key: 'survived' }
  | { readonly key: 'infected'; readonly seconds: number }
  | { readonly key: 'zone'; readonly zone: ZoneId; readonly share: number }
  | { readonly key: 'next' };

/**
 * The lines worth saying, in order: the result, the best thing the player
 * did, where they played, and an invitation back. At most five, so it
 * reads in ten seconds.
 */
export function recapLines(f: RecapFacts): RecapLine[] {
  const lines: RecapLine[] = [
    {
      key: f.draw ? 'draw' : f.won ? 'won' : 'lost',
      placement: f.placement,
      players: f.players,
    },
  ];
  if (f.mvp) lines.push({ key: 'mvp' });
  const highlights: RecapLine[] = [];
  if (f.longestStreak >= 3)
    highlights.push({ key: 'streak', streak: f.longestStreak });
  if (f.mode === 'infection' && f.infections >= 2) {
    highlights.push({ key: 'infections', infections: f.infections });
  }
  if (f.shots >= 15 && f.accuracy >= 45) {
    highlights.push({ key: 'sharp', accuracy: f.accuracy, shots: f.shots });
  }
  if (f.headshots >= 3)
    highlights.push({ key: 'headshots', headshots: f.headshots });
  if (f.assists >= 3) highlights.push({ key: 'assists', assists: f.assists });
  if (highlights.length === 0)
    lines.push({ key: 'tags', tags: f.tags, deaths: f.deaths });
  lines.push(...highlights.slice(0, 2));
  if (f.mode === 'infection') {
    lines.push(
      f.infectedAtS === null
        ? { key: 'survived' }
        : { key: 'infected', seconds: f.infectedAtS },
    );
  }
  if (f.zone && f.zoneShare >= 30)
    lines.push({ key: 'zone', zone: f.zone, share: f.zoneShare });
  return [...lines.slice(0, 4), { key: 'next' }];
}

/** What the recap profile accepts as the app's state: the facts only. */
const RecapContextSchema = v.object({
  mode: v.picklist(['team-deathmatch', 'free-for-all', 'infection']),
  won: v.boolean(),
  draw: v.boolean(),
  placement: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(64)),
  players: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(64)),
  mvp: v.boolean(),
  tags: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(999)),
  deaths: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(999)),
  assists: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(999)),
  accuracy: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  shots: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(9999)),
  headshots: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(999)),
  longestStreak: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.maxValue(999),
  ),
  infections: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(64)),
  infectedAtS: v.nullable(v.pipe(v.number(), v.minValue(0), v.maxValue(7200))),
  durationS: v.pipe(v.number(), v.minValue(0), v.maxValue(7200)),
  zone: v.nullable(v.picklist(['nw', 'n', 'ne', 'sw', 's', 'se'])),
  zoneShare: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
  hasNemesis: v.boolean(),
  hasVictim: v.boolean(),
});

const LANGUAGE: Record<string, string> = {
  en: 'English',
  fr: 'French',
  ar: 'Modern Standard Arabic',
  it: 'Italian',
  de: 'German',
};

/**
 * The assistant Worker's profile for recaps (ADR-0031): no tools, so the
 * model can only answer in words, and the state is the facts above.
 */
export const BARQ_RECAP: AssistantProfile<typeof RecapContextSchema> = {
  id: 'barq-recap',
  version: 1,
  tools: [],
  context: RecapContextSchema,
  system: (locale) =>
    [
      'You are the announcer at BARQ, a laser tag arena in Tunisia.',
      `Write a recap of the player's last game in ${LANGUAGE[locale] ?? 'English'}: two to four short sentences, upbeat, like a sports commentator speaking to the player ("you").`,
      "Use only the facts inside <data>. Invent nothing: no names, places, times or events that are not there. Zones are the arena's north-west, north, north-east, south-west, south and south-east.",
      'Players may be children: keep it friendly, never mocking, no violence beyond the game itself ("tag", never "kill").',
      'Plain text only: no markdown, no emoji, no lists. End with one line that invites them back for the next game.',
    ].join('\n'),
};
