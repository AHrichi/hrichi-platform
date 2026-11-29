import {
  cleanName,
  handleKey,
  type NameProblem,
  nameProblem,
} from '../players';
import { seasonOf } from '../progress/calendar';
import { moderate } from './moderation';

/**
 * Clans: a name, a short tag shown as `[BRQ]`, a motto and a home venue.
 * Tags are unique after folding case and Arabic variants, like handles.
 */
export const CLAN_NAME_MIN = 3;
export const CLAN_NAME_MAX = 24;
export const CLAN_TAG_MIN = 2;
export const CLAN_TAG_MAX = 5;
export const CLAN_MOTTO_MAX = 80;
export const CLAN_SIZE_MAX = 30;

const TAG = /^[A-Z0-9ء-ي]+$/;

export type ClanProblem = NameProblem | 'blocked';

export function clanTag(tag: string): string {
  return tag.normalize('NFKC').trim().toUpperCase();
}

export function clanTagKey(tag: string): string {
  return handleKey(clanTag(tag));
}

export function clanTagProblem(tag: string): ClanProblem | null {
  const text = clanTag(tag);
  if (text.length < CLAN_TAG_MIN) return 'too-short';
  if (text.length > CLAN_TAG_MAX) return 'too-long';
  if (!TAG.test(text)) return 'characters';
  return moderate(text) ? 'blocked' : null;
}

export function clanNameProblem(name: string): ClanProblem | null {
  const problem = nameProblem(name, CLAN_NAME_MIN, CLAN_NAME_MAX);
  if (problem) return problem;
  return moderate(cleanName(name)) ? 'blocked' : null;
}

export function mottoProblem(motto: string): ClanProblem | null {
  const problem = nameProblem(motto, 0, CLAN_MOTTO_MAX);
  if (problem) return problem;
  return moderate(cleanName(motto)) ? 'blocked' : null;
}

/** From the top: a leader, officers, members, and recruits on trial. */
export type ClanRole = 'leader' | 'officer' | 'member' | 'recruit';
export const CLAN_ROLES: readonly ClanRole[] = [
  'leader',
  'officer',
  'member',
  'recruit',
];
const RANK: Record<ClanRole, number> = {
  leader: 3,
  officer: 2,
  member: 1,
  recruit: 0,
};

export type ClanAction =
  | 'edit'
  | 'invite'
  | 'decide-requests'
  | 'schedule-meeting'
  | 'hide-message'
  | 'chat';

/** What each role may do. Recruits can talk; officers run the clan. */
export function can(role: ClanRole, action: ClanAction): boolean {
  if (action === 'chat') return true;
  return RANK[role] >= RANK.officer;
}

/**
 * Whether `actor` may set `target`'s role to `next` (or remove them, with
 * `next` null). Only someone above both the old and the new role may; the
 * leader hands over leadership with `next` = 'leader'.
 */
export function canSetRole(
  actor: ClanRole,
  target: ClanRole,
  next: ClanRole | null,
): boolean {
  if (actor === 'leader' && next === 'leader') return target !== 'leader';
  if (RANK[actor] < RANK.officer) return false;
  if (RANK[actor] <= RANK[target]) return false;
  return next === null || RANK[actor] > RANK[next];
}

/**
 * Transfer windows keep a fair "transfer market": the first week of each
 * season (between seasons) and the fifth week (mid-season). Outside them
 * a player may leave a clan but not join one. A player who left waits a
 * week before joining any clan, so nobody hops to whoever wins tonight.
 */
const DAY_MS = 86_400_000;
export const JOIN_COOLDOWN_DAYS = 7;
const WINDOWS: readonly (readonly [number, number])[] = [
  [0, 7],
  [28, 35],
];

export interface TransferWindow {
  readonly open: boolean;
  /** When the current window closes, or the next one opens. */
  readonly until: string;
}

export function transferWindow(now: Date): TransferWindow {
  const season = seasonOf(now);
  const start = Date.parse(season.start);
  const day = (now.getTime() - start) / DAY_MS;
  for (const [from, to] of WINDOWS) {
    if (day >= from && day < to) {
      return { open: true, until: new Date(start + to * DAY_MS).toISOString() };
    }
  }
  const next = WINDOWS.find(([from]) => from > day);
  const opens = next ? start + next[0] * DAY_MS : Date.parse(season.end);
  return { open: false, until: new Date(opens).toISOString() };
}

export type JoinProblem = 'in-clan' | 'window-closed' | 'cooldown' | 'full';

export interface JoinContext {
  readonly now: Date;
  readonly inClan: boolean;
  /** When the player last left a clan, if ever. */
  readonly lastLeftAt: string | null;
  readonly clanSize: number;
  /** A clan being founded doesn't wait for a window. */
  readonly founding?: boolean;
}

export function joinProblem(c: JoinContext): JoinProblem | null {
  if (c.inClan) return 'in-clan';
  if (
    c.lastLeftAt &&
    c.now.getTime() - Date.parse(c.lastLeftAt) < JOIN_COOLDOWN_DAYS * DAY_MS
  ) {
    return 'cooldown';
  }
  if (!c.founding && !transferWindow(c.now).open) return 'window-closed';
  if (c.clanSize >= CLAN_SIZE_MAX) return 'full';
  return null;
}

/** One stint in a clan, as the career history shows it. */
export interface ClanStint {
  readonly clanId: string;
  readonly tag: string;
  readonly name: string;
  readonly joinedAt: string;
  readonly leftAt: string | null;
}

export interface CareerLine {
  readonly tag: string;
  readonly name: string;
  readonly fromSeason: number;
  readonly toSeason: number;
  readonly current: boolean;
}

/** "Played for [ABC] seasons 1–2, [XYZ] season 3", newest first. */
export function clanCareer(
  stints: readonly ClanStint[],
  now: Date,
): CareerLine[] {
  return [...stints]
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt))
    .map((s) => ({
      tag: s.tag,
      name: s.name,
      fromSeason: seasonOf(new Date(s.joinedAt)).number,
      toSeason: seasonOf(s.leftAt ? new Date(s.leftAt) : now).number,
      current: s.leftAt === null,
    }));
}

/** Clan level from its points (members' scores while in the clan). */
export function clanLevel(points: number): number {
  let level = 1;
  while (2000 * level * level <= points) level += 1;
  return level;
}
