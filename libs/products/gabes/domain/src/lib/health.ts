/**
 * The system health page (feature 22): the team sees trouble before it
 * hurts, without a developer. These are reminders about the free plans
 * and the backups, not safety limits.
 */

/**
 * The free plans' limits, as checked in the architecture review (§2):
 * Supabase Free has 500 MB of database and 1 GB of file storage;
 * Cloudflare R2's free tier has 10 GB. Counted in decimal units, the
 * smaller reading, so a warning comes early rather than late.
 */
export const FREE_LIMITS = {
  databaseBytes: 500_000_000,
  storageBytes: 1_000_000_000,
  backupBytes: 10_000_000_000,
} as const;

/** Backups kept on R2: 7 daily and 4 weekly (review §3.4). */
export const BACKUPS_KEPT = 11;

export type HealthLevel = 'ok' | 'warning' | 'danger';

/** At 80% of a limit it's time to look; at 95% it's urgent. */
export function usageLevel(used: number, limit: number): HealthLevel {
  const share = used / limit;
  return share >= 0.95 ? 'danger' : share >= 0.8 ? 'warning' : 'ok';
}

/** Whole percent of a limit used, for "120 MB of 500 MB (24%)". */
export function percentOf(used: number, limit: number): number {
  return Math.round((100 * used) / limit);
}

/**
 * The nightly backup: fine within 36 hours (a night's run and some
 * slack), late within a week, and urgent after that or if there's none.
 * A week also matters because a free project with no activity for a week
 * is paused, and the backup's connection is activity.
 */
export function backupLevel(
  lastFinishedAt: string | null,
  now: Date,
): HealthLevel {
  if (lastFinishedAt === null) return 'danger';
  const hours = (now.getTime() - Date.parse(lastFinishedAt)) / 3_600_000;
  return hours <= 36 ? 'ok' : hours <= 7 * 24 ? 'warning' : 'danger';
}

/** About what the kept backups take on R2, from the latest one's size. */
export function backupsKeptEstimate(lastSizeBytes: number): number {
  return lastSizeBytes * BACKUPS_KEPT;
}

export interface ServerHealth {
  readonly databaseBytes: number;
  readonly storageBytes: number;
  readonly lastBackup: {
    readonly finishedAt: string;
    readonly sizeBytes: number;
  } | null;
  /** From ADR-0055 on; an older server leaves these out. */
  readonly tables?: readonly TableSize[];
  readonly buckets?: readonly BucketSize[];
  readonly connections?: number;
  readonly maxConnections?: number;
  readonly counts?: ServerCounts;
  readonly version?: string;
}

/** One of the biggest tables: its size with indexes, and about its rows. */
export interface TableSize {
  readonly name: string;
  readonly bytes: number;
  readonly rows: number;
}

/** The files of one storage bucket. */
export interface BucketSize {
  readonly name: string;
  readonly files: number;
  readonly bytes: number;
}

export interface ServerCounts {
  /** Active members of staff. */
  readonly staff: number;
  /** Signed-in devices, everyone's. */
  readonly devices: number;
  readonly onNow: number;
  readonly audit: number;
  readonly errorsWeek: number;
  readonly pushDevices: number;
}

/**
 * Connections in use against the plan's limit: the free plan's database
 * takes 60 direct connections, and Supabase's own services use some.
 */
export function connectionLevel(used: number, max: number): HealthLevel {
  return max > 0 ? usageLevel(used, max) : 'ok';
}

/** What waits on this phone, from every outbox. */
export interface PhoneQueue {
  readonly pending: number;
  /** When the oldest unsent item was saved; null if none waits. */
  readonly oldestPendingAt: string | null;
  readonly refused: number;
}

/** Waiting over an hour, or anything refused, needs a look. */
export function phoneLevel(queue: PhoneQueue, now: Date): HealthLevel {
  if (queue.refused > 0) return 'warning';
  if (
    queue.oldestPendingAt !== null &&
    now.getTime() - Date.parse(queue.oldestPendingAt) > 3_600_000
  ) {
    return 'warning';
  }
  return 'ok';
}

/** The worst of several levels: the page's summary. */
export function worstLevel(levels: readonly HealthLevel[]): HealthLevel {
  return levels.includes('danger')
    ? 'danger'
    : levels.includes('warning')
      ? 'warning'
      : 'ok';
}
