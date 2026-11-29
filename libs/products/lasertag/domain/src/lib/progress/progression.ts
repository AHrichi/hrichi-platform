import type { ModeId } from '../match/log';
import type { SlotStats } from '../match/summary';
import { type Period, weekOf } from './calendar';

/** One of a player's games, as progression reads it. */
export interface ProgressEntry {
  readonly matchId: string;
  readonly at: string;
  readonly mode: ModeId;
  readonly durationS: number;
  readonly won: boolean;
  readonly stats: SlotStats;
}

/**
 * XP rewards playing well and playing together, never paying: there is
 * nothing to buy (ADR-0033). Every game is worth something, so a new
 * player always moves forward.
 */
export function xpFor(e: ProgressEntry): number {
  const s = e.stats;
  return (
    50 +
    10 * s.tags +
    5 * s.assists +
    2 * s.headshots +
    20 * s.infections +
    (e.won ? 30 : 0) +
    Math.min(30, Math.floor(s.timeAliveS / 20))
  );
}

/** Level L starts at 50·L·(L−1) XP: 0, 100, 300, 600… */
export function levelStart(level: number): number {
  return 50 * level * (level - 1);
}

export function levelFor(xp: number): number {
  let level = 1;
  while (levelStart(level + 1) <= xp) level += 1;
  return level;
}

export type BadgeTier = 'bronze' | 'silver' | 'gold';

/** What a badge rule sees: this game, and the career up to and including it. */
export interface BadgeContext {
  readonly entry: ProgressEntry;
  readonly games: number;
  readonly tags: number;
  readonly firstPlaces: number;
  readonly winsInARow: number;
  readonly modes: ReadonlySet<ModeId>;
}

export interface BadgeRule {
  readonly id: string;
  readonly tier: BadgeTier;
  readonly earned: (c: BadgeContext) => boolean;
}

const minutes = (c: BadgeContext) => c.entry.durationS / 60;

/** Twenty badges. Their names and how to earn them are in the app's copy. */
export const BADGES: readonly BadgeRule[] = [
  { id: 'first-game', tier: 'bronze', earned: (c) => c.games >= 1 },
  { id: 'regular', tier: 'bronze', earned: (c) => c.games >= 10 },
  { id: 'veteran', tier: 'silver', earned: (c) => c.games >= 50 },
  { id: 'first-tag', tier: 'bronze', earned: (c) => c.tags >= 1 },
  { id: 'tags-100', tier: 'silver', earned: (c) => c.tags >= 100 },
  { id: 'tags-1000', tier: 'gold', earned: (c) => c.tags >= 1000 },
  {
    id: 'sharpshooter',
    tier: 'bronze',
    earned: (c) => c.entry.stats.shots >= 20 && c.entry.stats.accuracy >= 0.5,
  },
  {
    id: 'eagle-eye',
    tier: 'gold',
    earned: (c) => c.entry.stats.shots >= 30 && c.entry.stats.accuracy >= 0.7,
  },
  {
    id: 'headhunter',
    tier: 'silver',
    earned: (c) => c.entry.stats.headshots >= 5,
  },
  {
    id: 'unkillable',
    tier: 'gold',
    earned: (c) => c.entry.stats.deaths === 0 && minutes(c) >= 3,
  },
  {
    id: 'streak-5',
    tier: 'silver',
    earned: (c) => c.entry.stats.longestStreak >= 5,
  },
  {
    id: 'streak-10',
    tier: 'gold',
    earned: (c) => c.entry.stats.longestStreak >= 10,
  },
  { id: 'mvp', tier: 'bronze', earned: (c) => c.entry.stats.placement === 1 },
  { id: 'mvp-10', tier: 'gold', earned: (c) => c.firstPlaces >= 10 },
  {
    id: 'team-player',
    tier: 'silver',
    earned: (c) => c.entry.stats.assists >= 5,
  },
  {
    id: 'survivor',
    tier: 'silver',
    earned: (c) =>
      c.entry.mode === 'infection' &&
      c.entry.stats.infectedAtS === null &&
      minutes(c) >= 3,
  },
  {
    id: 'outbreak',
    tier: 'gold',
    earned: (c) =>
      c.entry.mode === 'infection' && c.entry.stats.infections >= 5,
  },
  {
    id: 'marathon',
    tier: 'bronze',
    earned: (c) => c.entry.stats.distanceM >= 1000,
  },
  { id: 'all-modes', tier: 'silver', earned: (c) => c.modes.size >= 3 },
  { id: 'win-streak-3', tier: 'silver', earned: (c) => c.winsInARow >= 3 },
];

export interface EarnedBadge {
  readonly id: string;
  readonly tier: BadgeTier;
  readonly earnedAt: string;
  readonly matchId: string;
}

/** A weekly challenge: three a week, the same for everyone. */
export interface ChallengeRule {
  readonly id: string;
  readonly target: number;
  readonly rewardXp: number;
  /** Progress over the week's games; per-game challenges take the best game. */
  readonly measure: (week: readonly ProgressEntry[]) => number;
}

const best = (
  week: readonly ProgressEntry[],
  pick: (e: ProgressEntry) => number,
) => week.reduce((m, e) => Math.max(m, pick(e)), 0);
const total = (
  week: readonly ProgressEntry[],
  pick: (e: ProgressEntry) => number,
) => week.reduce((m, e) => m + pick(e), 0);

export const CHALLENGES: readonly ChallengeRule[] = [
  { id: 'play-3', target: 3, rewardXp: 100, measure: (w) => w.length },
  {
    id: 'win-2',
    target: 2,
    rewardXp: 150,
    measure: (w) => w.filter((e) => e.won).length,
  },
  {
    id: 'tags-30',
    target: 30,
    rewardXp: 150,
    measure: (w) => total(w, (e) => e.stats.tags),
  },
  {
    id: 'assists-10',
    target: 10,
    rewardXp: 120,
    measure: (w) => total(w, (e) => e.stats.assists),
  },
  {
    id: 'headshots-3',
    target: 3,
    rewardXp: 120,
    measure: (w) => best(w, (e) => e.stats.headshots),
  },
  {
    id: 'accuracy-50',
    target: 50,
    rewardXp: 150,
    measure: (w) =>
      best(w, (e) =>
        e.stats.shots >= 20 ? Math.round(e.stats.accuracy * 100) : 0,
      ),
  },
  {
    id: 'distance-2000',
    target: 2000,
    rewardXp: 100,
    measure: (w) => total(w, (e) => e.stats.distanceM),
  },
  {
    id: 'streak-3',
    target: 3,
    rewardXp: 120,
    measure: (w) => best(w, (e) => e.stats.longestStreak),
  },
];

/** The week's three challenges, picked from the week's date. */
export function challengesOf(weekKey: string): readonly ChallengeRule[] {
  let seed = [...weekKey].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pool = [...CHALLENGES];
  const picked: ChallengeRule[] = [];
  while (picked.length < 3 && pool.length > 0) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    picked.push(pool.splice(seed % pool.length, 1)[0]);
  }
  return picked;
}

export interface ChallengeProgress {
  readonly id: string;
  readonly progress: number;
  readonly target: number;
  readonly rewardXp: number;
  readonly done: boolean;
}

export interface Progression {
  readonly xp: number;
  readonly level: number;
  readonly levelStartXp: number;
  readonly nextLevelXp: number;
  readonly badges: readonly EarnedBadge[];
  readonly week: Period & { readonly challenges: readonly ChallengeProgress[] };
}

function weekProgress(weekKey: string, week: readonly ProgressEntry[]) {
  return challengesOf(weekKey).map((rule) => {
    const progress = Math.min(rule.target, rule.measure(week));
    return {
      id: rule.id,
      progress,
      target: rule.target,
      rewardXp: rule.rewardXp,
      done: progress >= rule.target,
    };
  });
}

/**
 * A player's XP, level, badges and this week's challenges, all from their
 * games: nothing here is stored, so a rule change or a corrected game
 * changes everyone's progress the same way.
 */
export function progression(
  entries: readonly ProgressEntry[],
  now: Date,
): Progression {
  const games = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  let xp = 0;
  let tags = 0;
  let firstPlaces = 0;
  let winsInARow = 0;
  const modes = new Set<ModeId>();
  const earned = new Map<string, EarnedBadge>();
  const weeks = new Map<string, ProgressEntry[]>();

  games.forEach((entry, i) => {
    xp += xpFor(entry);
    tags += entry.stats.tags;
    if (entry.stats.placement === 1) firstPlaces += 1;
    winsInARow = entry.won ? winsInARow + 1 : 0;
    modes.add(entry.mode);
    const context: BadgeContext = {
      entry,
      games: i + 1,
      tags,
      firstPlaces,
      winsInARow,
      modes,
    };
    for (const rule of BADGES) {
      if (!earned.has(rule.id) && rule.earned(context)) {
        earned.set(rule.id, {
          id: rule.id,
          tier: rule.tier,
          earnedAt: entry.at,
          matchId: entry.matchId,
        });
      }
    }
    const key = weekOf(new Date(entry.at)).key;
    weeks.set(key, [...(weeks.get(key) ?? []), entry]);
  });

  for (const [key, week] of weeks) {
    for (const c of weekProgress(key, week)) if (c.done) xp += c.rewardXp;
  }

  const thisWeek = weekOf(now);
  const level = levelFor(xp);
  return {
    xp,
    level,
    levelStartXp: levelStart(level),
    nextLevelXp: levelStart(level + 1),
    badges: [...earned.values()],
    week: {
      start: thisWeek.start,
      end: thisWeek.end,
      challenges: weekProgress(thisWeek.key, weeks.get(thisWeek.key) ?? []),
    },
  };
}
