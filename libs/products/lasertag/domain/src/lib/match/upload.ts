import * as v from 'valibot';
import { type ArenaPlan, ArenaPlanSchema, planProblem } from '../arena/plan';
import { MATCH_LIMITS, MODES } from './log';
import type { SlotStats } from './summary';

/**
 * What the venue hub uploads after a match: who played which slot, and the
 * summary it computed with `summarize`. A Worker on the free plan has about
 * 10 ms of CPU per request, too little to parse and score a full log, so the
 * hub (a staff-run device) does it and the raw log is stored apart, unread,
 * for audits and recomputes (ADR-0033). The server still checks the shape,
 * the bounds and that the parts agree.
 */
const count = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(1_000_000),
);
const TeamSchema = v.picklist(['red', 'blue', 'solo', 'human', 'infected']);
const WeaponSchema = v.picklist([
  'pistol',
  'smg',
  'rifle',
  'sniper',
  'shotgun',
  'claw',
]);
const slotRef = v.nullable(
  v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.maxValue(MATCH_LIMITS.slots),
  ),
);

const SlotStatsSchema = v.object({
  slot: count,
  team: TeamSchema,
  weapon: WeaponSchema,
  shots: count,
  hits: count,
  accuracy: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
  tags: count,
  deaths: count,
  assists: count,
  headshots: count,
  hitsTaken: v.object({
    head: count,
    front: count,
    back: count,
    shoulder: count,
  }),
  longestStreak: count,
  respawns: count,
  timeAliveS: count,
  distanceM: count,
  infections: count,
  infectedAtS: v.nullable(count),
  score: count,
  placement: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.maxValue(MATCH_LIMITS.slots),
  ),
  nemesis: slotRef,
  victim: slotRef,
});

const HeatmapSchema = v.object({
  cols: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(200)),
  rows: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(200)),
  cellM: v.pipe(v.number(), v.minValue(0.25), v.maxValue(10)),
  counts: v.pipe(v.array(count), v.maxLength(40_000)),
});

export const MatchUploadSchema = v.object({
  mode: v.picklist(MODES),
  startedAt: v.pipe(v.string(), v.isoTimestamp()),
  durationS: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(MATCH_LIMITS.minDurationS),
    v.maxValue(MATCH_LIMITS.maxDurationS),
  ),
  seed: v.pipe(v.number(), v.integer()),
  simulated: v.boolean(),
  arena: v.object({
    widthM: v.pipe(v.number(), v.minValue(1), v.maxValue(500)),
    lengthM: v.pipe(v.number(), v.minValue(1), v.maxValue(500)),
    measured: v.boolean(),
    plan: v.optional(v.nullable(ArenaPlanSchema)),
  }),
  slots: v.pipe(
    v.array(
      v.object({
        gearId: v.nullable(v.pipe(v.string(), v.maxLength(64))),
        team: TeamSchema,
        weapon: WeaponSchema,
        label: v.pipe(v.string(), v.maxLength(40)),
      }),
    ),
    v.minLength(2),
    v.maxLength(MATCH_LIMITS.slots),
  ),
  summary: v.object({
    mode: v.picklist(MODES),
    durationS: count,
    winner: v.pipe(v.string(), v.maxLength(20)),
    teamScores: v.record(v.pipe(v.string(), v.maxLength(20)), count),
    mvp: count,
    slots: v.array(SlotStatsSchema),
    heatmaps: v.array(HeatmapSchema),
  }),
});
export type MatchUpload = v.InferOutput<typeof MatchUploadSchema>;

/** Why the parts of an upload don't agree, or null when they do. */
export function uploadProblem(upload: MatchUpload): string | null {
  const n = upload.slots.length;
  const { summary } = upload;
  const { plan } = upload.arena;
  if (
    plan &&
    (planProblem(plan) ||
      plan.widthM !== upload.arena.widthM ||
      plan.lengthM !== upload.arena.lengthM)
  ) {
    return 'arena';
  }
  if (summary.mode !== upload.mode) return 'mode';
  if (summary.slots.length !== n || summary.heatmaps.length !== n)
    return 'slots';
  if (summary.slots.some((s, i) => s.slot !== i)) return 'slot-order';
  if (summary.mvp >= n) return 'mvp';
  if (summary.durationS > upload.durationS + 5) return 'duration';
  const gear = upload.slots.map((s) => s.gearId).filter((g) => g !== null);
  if (new Set(gear).size !== gear.length) return 'gear-twice';
  for (const s of summary.slots) {
    if (s.hits > s.shots || s.placement > n) return 'stats';
    if (
      (s.nemesis !== null && s.nemesis >= n) ||
      (s.victim !== null && s.victim >= n)
    ) {
      return 'stats';
    }
  }
  for (const h of summary.heatmaps) {
    if (h.counts.length !== h.cols * h.rows) return 'heatmap';
  }
  return null;
}

/** A player's line on a scoreboard. */
export interface MatchPlayerView {
  readonly slot: number;
  /** `@handle`, a guest's nickname, or the hub's bot label. */
  readonly name: string;
  readonly kind: 'player' | 'guest' | 'bot';
  readonly team: string;
  readonly weapon: string;
  readonly tags: number;
  readonly deaths: number;
  readonly assists: number;
  readonly accuracy: number;
  readonly score: number;
  readonly placement: number;
  readonly you: boolean;
}

export interface MatchView {
  readonly id: string;
  readonly venue: string;
  readonly mapName: string;
  readonly mode: string;
  readonly startedAt: string;
  readonly durationS: number;
  readonly winner: string;
  readonly simulated: boolean;
  readonly teamScores: Readonly<Record<string, number>>;
  readonly mvp: number;
  readonly hasLog: boolean;
  readonly arena: {
    readonly widthM: number;
    readonly lengthM: number;
    readonly measured: boolean;
    readonly plan?: ArenaPlan | null | undefined;
  };
  readonly players: readonly MatchPlayerView[];
  /** The caller's own line in full, with where they went; private. */
  readonly mine: {
    readonly stats: SlotStats;
    readonly won: boolean;
    readonly heatmap: {
      readonly cols: number;
      readonly rows: number;
      readonly cellM: number;
      readonly counts: readonly number[];
    };
    /** Skill points this game moved; null for a guest or before P3. */
    readonly ratingDelta: number | null;
  } | null;
}

export interface MatchListItem {
  readonly id: string;
  readonly startedAt: string;
  readonly mode: string;
  readonly durationS: number;
  readonly team: string;
  readonly placement: number;
  readonly players: number;
  readonly tags: number;
  readonly deaths: number;
  readonly score: number;
  readonly won: boolean;
}

export interface UploadedMatch {
  readonly matchId: string;
  /**
   * Where the hub sends the raw log (PUT, JSON); null when this server
   * keeps no raw logs (no R2 bucket), so the hub doesn't send it.
   */
  readonly logPath: string | null;
}
