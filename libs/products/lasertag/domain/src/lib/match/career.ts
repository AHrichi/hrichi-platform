import type { ModeId } from './log';
import type { SlotStats } from './summary';
import type { WeaponId } from './weapons';

/** One match as a player's career sees it. */
export interface CareerEntry {
  readonly mode: ModeId;
  readonly durationS: number;
  readonly won: boolean;
  readonly stats: SlotStats;
}

export interface Career {
  readonly matches: number;
  readonly wins: number;
  readonly winRate: number;
  readonly timePlayedS: number;
  readonly tags: number;
  readonly deaths: number;
  /** Tags per death; tags alone when never tagged. */
  readonly kd: number;
  readonly accuracy: number;
  readonly headshots: number;
  readonly assists: number;
  readonly infections: number;
  readonly bestStreak: number;
  readonly distanceM: number;
  readonly bestScore: number;
  readonly favouriteWeapon: WeaponId | null;
  readonly byMode: Readonly<
    Partial<Record<ModeId, { matches: number; wins: number }>>
  >;
}

const round = (value: number, places = 2) =>
  Math.round(value * 10 ** places) / 10 ** places;

export function career(entries: readonly CareerEntry[]): Career {
  const sum = (pick: (s: SlotStats) => number) =>
    entries.reduce((total, e) => total + pick(e.stats), 0);
  const shots = sum((s) => s.shots);
  const hits = sum((s) => s.hits);
  const tags = sum((s) => s.tags);
  const deaths = sum((s) => s.deaths);
  const weapons = new Map<WeaponId, number>();
  const byMode: Partial<Record<ModeId, { matches: number; wins: number }>> = {};
  for (const e of entries) {
    weapons.set(e.stats.weapon, (weapons.get(e.stats.weapon) ?? 0) + 1);
    const mode = byMode[e.mode] ?? { matches: 0, wins: 0 };
    byMode[e.mode] = {
      matches: mode.matches + 1,
      wins: mode.wins + (e.won ? 1 : 0),
    };
  }
  const wins = entries.filter((e) => e.won).length;
  const favourite = [...weapons.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    matches: entries.length,
    wins,
    winRate: entries.length ? round(wins / entries.length) : 0,
    timePlayedS: entries.reduce((t, e) => t + e.durationS, 0),
    tags,
    deaths,
    kd: deaths === 0 ? tags : round(tags / deaths),
    accuracy: shots === 0 ? 0 : round(hits / shots, 3),
    headshots: sum((s) => s.headshots),
    assists: sum((s) => s.assists),
    infections: sum((s) => s.infections),
    bestStreak: entries.reduce(
      (best, e) => Math.max(best, e.stats.longestStreak),
      0,
    ),
    distanceM: sum((s) => s.distanceM),
    bestScore: entries.reduce((best, e) => Math.max(best, e.stats.score), 0),
    favouriteWeapon: favourite?.[0] ?? null,
    byMode,
  };
}
