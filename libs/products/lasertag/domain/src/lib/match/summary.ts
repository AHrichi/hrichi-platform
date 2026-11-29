import { type ArenaLayout, type ZoneId, zoneAt } from './arena';
import {
  HIT_ZONES,
  type HitZone,
  type MatchLog,
  type ModeId,
  type TeamId,
} from './log';
import type { WeaponId } from './weapons';

/** Everything one slot did in a match, computed from the log alone. */
export interface SlotStats {
  readonly slot: number;
  readonly team: TeamId;
  readonly weapon: WeaponId;
  readonly shots: number;
  readonly hits: number;
  /** Hits over shots, 0 to 1. */
  readonly accuracy: number;
  readonly tags: number;
  readonly deaths: number;
  readonly assists: number;
  readonly headshots: number;
  readonly hitsTaken: Readonly<Record<HitZone, number>>;
  readonly longestStreak: number;
  readonly respawns: number;
  readonly timeAliveS: number;
  readonly distanceM: number;
  /** Players this slot infected (Infection). */
  readonly infections: number;
  /** When this slot was infected, seconds from the start; null if never. */
  readonly infectedAtS: number | null;
  readonly score: number;
  readonly placement: number;
  /** The slot that tagged this one most, and the one it tagged most. */
  readonly nemesis: number | null;
  readonly victim: number | null;
}

/** Time spent per cell of the arena, from the position samples. */
export interface Heatmap {
  readonly cols: number;
  readonly rows: number;
  readonly cellM: number;
  readonly counts: readonly number[];
}

export interface MatchSummary {
  readonly mode: ModeId;
  /** How long it actually lasted. */
  readonly durationS: number;
  /** 'red', 'blue', 'human', 'infected', 'slot:N' or 'draw'. */
  readonly winner: string;
  readonly teamScores: Readonly<Record<string, number>>;
  readonly mvp: number;
  readonly slots: readonly SlotStats[];
  readonly heatmaps: readonly Heatmap[];
}

/** How score is made: the same everywhere, so it can be recomputed. */
export const SCORE = { tag: 100, assist: 50, infection: 100, hit: 5 } as const;

const SAMPLE_JUMP_M = 6;

function mostOften(counts: Map<number, number>): number | null {
  let best: number | null = null;
  let bestCount = 0;
  for (const [slot, count] of [...counts.entries()].sort(
    (a, b) => a[0] - b[0],
  )) {
    if (count > bestCount) {
      best = slot;
      bestCount = count;
    }
  }
  return best;
}

export function summarize(log: MatchLog, cellM = 1): MatchSummary {
  const n = log.slots.length;
  const blank = () => Array.from({ length: n }, () => 0);
  const shots = blank();
  const hits = blank();
  const tags = blank();
  const deaths = blank();
  const assists = blank();
  const headshots = blank();
  const respawns = blank();
  const infections = blank();
  const streak = blank();
  const longest = blank();
  const alive = blank();
  const distanceM = blank();
  const hitsTaken = Array.from({ length: n }, () => ({
    head: 0,
    front: 0,
    back: 0,
    shoulder: 0,
  }));
  const aliveSince: (number | null)[] = Array.from({ length: n }, () => 0);
  const infectedAt: (number | null)[] = Array.from({ length: n }, () => null);
  const team: TeamId[] = log.slots.map((s) => s.team);
  const taggedBy = Array.from({ length: n }, () => new Map<number, number>());
  const tagged = Array.from({ length: n }, () => new Map<number, number>());
  const lastPos: ({ x: number; y: number } | null)[] = Array.from(
    { length: n },
    () => null,
  );

  const cols = Math.max(1, Math.ceil(log.arena.widthM / cellM));
  const rows = Math.max(1, Math.ceil(log.arena.lengthM / cellM));
  const cells = Array.from({ length: n }, () =>
    Array.from({ length: cols * rows }, () => 0),
  );

  let endMs = log.durationS * 1000;
  let winner = 'draw';
  for (const e of log.events) {
    switch (e[0]) {
      case 's':
        shots[e[2]] += 1;
        break;
      case 'h': {
        const [, , shooter, victim, zone] = e;
        hits[shooter] += 1;
        if (zone === 0) headshots[shooter] += 1;
        hitsTaken[victim][HIT_ZONES[zone] ?? 'front'] += 1;
        break;
      }
      case 'k': {
        const [, t, shooter, victim, helped] = e;
        tags[shooter] += 1;
        deaths[victim] += 1;
        for (const a of helped) assists[a] += 1;
        streak[shooter] += 1;
        longest[shooter] = Math.max(longest[shooter], streak[shooter]);
        streak[victim] = 0;
        const since = aliveSince[victim];
        if (since !== null) alive[victim] += t - since;
        aliveSince[victim] = null;
        lastPos[victim] = null;
        taggedBy[victim].set(shooter, (taggedBy[victim].get(shooter) ?? 0) + 1);
        tagged[shooter].set(victim, (tagged[shooter].get(victim) ?? 0) + 1);
        break;
      }
      case 'r':
        respawns[e[2]] += 1;
        aliveSince[e[2]] = e[1];
        break;
      case 'i': {
        const [, t, slot, by] = e;
        infectedAt[slot] = t;
        team[slot] = 'infected';
        if (by >= 0) infections[by] += 1;
        break;
      }
      case 'p': {
        const [, , slot, xDm, yDm] = e;
        const p = { x: xDm / 10, y: yDm / 10 };
        const previous = lastPos[slot];
        if (previous) {
          const step = Math.hypot(p.x - previous.x, p.y - previous.y);
          if (step <= SAMPLE_JUMP_M) distanceM[slot] += step;
        }
        lastPos[slot] = p;
        const col = Math.min(cols - 1, Math.max(0, Math.floor(p.x / cellM)));
        const row = Math.min(rows - 1, Math.max(0, Math.floor(p.y / cellM)));
        cells[slot][row * cols + col] += 1;
        break;
      }
      case 'e':
        endMs = e[1];
        winner = e[2];
        break;
    }
  }
  for (let s = 0; s < n; s++) {
    const since = aliveSince[s];
    if (since !== null) alive[s] += endMs - since;
  }

  const score = log.slots.map(
    (_, s) =>
      tags[s] * SCORE.tag +
      assists[s] * SCORE.assist +
      infections[s] * SCORE.infection +
      hits[s] * SCORE.hit,
  );
  const order = log.slots
    .map((_, s) => s)
    .sort(
      (a, b) =>
        score[b] - score[a] ||
        tags[b] - tags[a] ||
        deaths[a] - deaths[b] ||
        a - b,
    );
  const placement = blank();
  order.forEach((slot, i) => (placement[slot] = i + 1));

  const teamScores: Record<string, number> = {};
  if (log.mode === 'infection') {
    teamScores['human'] = team.filter((t) => t === 'human').length;
    teamScores['infected'] = infections.reduce((a, b) => a + b, 0);
  } else if (log.mode === 'team-deathmatch') {
    for (let s = 0; s < n; s++) {
      teamScores[log.slots[s].team] =
        (teamScores[log.slots[s].team] ?? 0) + tags[s];
    }
  }

  const slots: SlotStats[] = log.slots.map((slotInfo, s) => ({
    slot: s,
    team: slotInfo.team,
    weapon: slotInfo.weapon,
    shots: shots[s],
    hits: hits[s],
    accuracy:
      shots[s] === 0 ? 0 : Math.round((hits[s] / shots[s]) * 1000) / 1000,
    tags: tags[s],
    deaths: deaths[s],
    assists: assists[s],
    headshots: headshots[s],
    hitsTaken: hitsTaken[s],
    longestStreak: longest[s],
    respawns: respawns[s],
    timeAliveS: Math.round(alive[s] / 1000),
    distanceM: Math.round(distanceM[s]),
    infections: infections[s],
    infectedAtS:
      infectedAt[s] === null
        ? null
        : Math.round((infectedAt[s] as number) / 1000),
    score: score[s],
    placement: placement[s],
    nemesis: mostOften(taggedBy[s]),
    victim: mostOften(tagged[s]),
  }));

  return {
    mode: log.mode,
    durationS: Math.round(endMs / 1000),
    winner,
    teamScores,
    mvp: order[0] ?? 0,
    slots,
    heatmaps: cells.map((counts) => ({ cols, rows, cellM, counts })),
  };
}

/** Where a slot spent most of the match, and what share, for words. */
export function topZone(
  heatmap: Heatmap,
  layout: ArenaLayout,
): { readonly zone: ZoneId; readonly share: number } | null {
  const total = heatmap.counts.reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  const perZone = new Map<ZoneId, number>();
  heatmap.counts.forEach((count, i) => {
    if (!count) return;
    const x = ((i % heatmap.cols) + 0.5) * heatmap.cellM;
    const y = (Math.floor(i / heatmap.cols) + 0.5) * heatmap.cellM;
    const zone = zoneAt(layout, { x, y });
    perZone.set(zone, (perZone.get(zone) ?? 0) + count);
  });
  const [zone, count] = [...perZone.entries()].sort((a, b) => b[1] - a[1])[0];
  return { zone, share: count / total };
}

/** Whether a slot was on the winning side. */
export function won(summary: MatchSummary, slot: number): boolean {
  const stats = summary.slots[slot];
  if (!stats) return false;
  if (summary.winner === `slot:${slot}`) return true;
  if (summary.mode === 'infection') {
    // Survivors win as humans; the infected win together.
    return summary.winner === 'human'
      ? stats.infectedAtS === null
      : stats.infectedAtS !== null;
  }
  return summary.winner === stats.team;
}
