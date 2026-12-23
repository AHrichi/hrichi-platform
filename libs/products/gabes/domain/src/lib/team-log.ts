import type { AuditEntry } from './audit';
import { parkDay } from './status';

/**
 * The action log in the team app (ADR-0055): the audit log the database
 * writes (feature 23), read by what it is about, by person and by period.
 */
export const LOG_AREAS = {
  team: ['staff', 'role', 'role_permission', 'staff_password', 'staff_session'],
  visitors: [
    'cinema_booking',
    'reservation_request',
    'open_day_signup',
    'camp_booking',
    'course_request',
    'course_person',
  ],
  plans: [
    'screening',
    'park_event',
    'camp',
    'camp_site',
    'course',
    'course_session',
  ],
  park: [
    'activity',
    'checklist_item',
    'duty',
    'equipment',
    'inspection_plan',
    'qualification',
    'emergency_contact',
    'emergency_section',
    'opening_exception',
    'opening_period',
    'park_text',
    'price',
  ],
} as const;

export type LogArea = keyof typeof LOG_AREAS;
export type LogTable = (typeof LOG_AREAS)[LogArea][number];
export const LOG_AREA_KEYS = Object.keys(LOG_AREAS) as LogArea[];

const ALL_TABLES: readonly string[] = Object.values(LOG_AREAS).flat();

export function isLogTable(table: string): table is LogTable {
  return ALL_TABLES.includes(table);
}

export function logAreaOf(table: string): LogArea | null {
  return (
    LOG_AREA_KEYS.find((a) =>
      (LOG_AREAS[a] as readonly string[]).includes(table),
    ) ?? null
  );
}

/** Who: a person's id, or `SYSTEM_ACTOR` for what nobody signed in did. */
export const SYSTEM_ACTOR = 'system';

export interface AuditFilter {
  /** Only these tables (null or empty: all). */
  readonly tables?: readonly string[] | null;
  readonly actor?: string | null;
  /** From this time on (ISO). */
  readonly since?: string | null;
}

export type LogPeriod = 'today' | 'week' | 'month' | 'all';
export const LOG_PERIODS: readonly LogPeriod[] = [
  'today',
  'week',
  'month',
  'all',
];

/** Where a period starts: today from midnight at the park. */
export function periodStart(period: LogPeriod, now: Date): string | null {
  if (period === 'all') return null;
  if (period === 'today') {
    const day = parkDay(now);
    // Midnight at the park (UTC+1, no summer time) as an instant.
    return new Date(`${day}T00:00:00+01:00`).toISOString();
  }
  const days = period === 'week' ? 7 : 30;
  return new Date(now.getTime() - days * 864e5).toISOString();
}

/** What an entry did, in a word the page can say. */
export type LogVerb =
  | 'added'
  | 'changed'
  | 'removed'
  | 'cancelled'
  | 'paid'
  | 'unpaid'
  | 'used'
  | 'confirmed'
  | 'declined'
  | 'deactivated'
  | 'reactivated'
  | 'signed-out-one'
  | 'signed-out-all'
  | 'password-chosen'
  | 'password-reset';

export function logVerb(e: AuditEntry): LogVerb {
  if (e.table === 'staff_session') {
    return e.before?.['all'] === false ? 'signed-out-one' : 'signed-out-all';
  }
  if (e.table === 'staff_password') {
    return e.after?.['password'] === 'reset'
      ? 'password-reset'
      : 'password-chosen';
  }
  if (e.action === 'insert') return 'added';
  if (e.action === 'delete') return 'removed';
  const after = e.after ?? {};
  const before = e.before ?? {};
  if ('cancelled' in after && after['cancelled'] === true) return 'cancelled';
  if ('status' in after) {
    const s = after['status'];
    if (s === 'cancelled') return 'cancelled';
    if (s === 'used') return 'used';
    if (s === 'confirmed') return 'confirmed';
    if (s === 'declined') return 'declined';
  }
  if ('paid_at' in after) {
    if (after['paid_at'] && !before['paid_at']) return 'paid';
    if (!after['paid_at'] && before['paid_at']) return 'unpaid';
  }
  if (e.table === 'staff' && 'active' in after) {
    return after['active'] ? 'reactivated' : 'deactivated';
  }
  return 'changed';
}

/** Entries by day at the park, newest first, as they came. */
export function logDays(
  entries: readonly AuditEntry[],
): readonly { readonly day: string; readonly entries: AuditEntry[] }[] {
  const out: { day: string; entries: AuditEntry[] }[] = [];
  for (const e of entries) {
    const day = parkDay(new Date(e.at));
    const last = out.at(-1);
    if (last?.day === day) last.entries.push(e);
    else out.push({ day, entries: [e] });
  }
  return out;
}
