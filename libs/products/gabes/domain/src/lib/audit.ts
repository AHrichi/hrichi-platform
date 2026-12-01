/**
 * The audit log (feature 23): who changed what, and when. The database
 * writes it from triggers on every table that can change after it's
 * written; the owner reads it.
 */
export const AUDIT_TABLES = [
  'activity',
  'checklist_item',
  'duty',
  'emergency_contact',
  'emergency_section',
  'equipment',
  'inspection_plan',
  'opening_exception',
  'opening_period',
  'park_text',
  'price',
  'qualification',
  'role',
  'role_permission',
  'screening',
  'staff',
] as const;

export type AuditTable = (typeof AUDIT_TABLES)[number];

export type AuditAction = 'insert' | 'update' | 'delete';

export interface AuditEntry {
  readonly id: number;
  readonly at: string;
  /** Null when no one was signed in (the account service, a migration). */
  readonly actorId: string | null;
  readonly actorName: string | null;
  readonly table: string;
  readonly action: AuditAction;
  readonly rowKey: string | null;
  /** The row's name, title, label, or the person it's about. */
  readonly subject: unknown;
  /** The whole row for an insert or delete; what changed for an update. */
  readonly before: Readonly<Record<string, unknown>> | null;
  readonly after: Readonly<Record<string, unknown>> | null;
}

export interface AuditChange {
  readonly field: string;
  readonly before: unknown;
  readonly after: unknown;
}

/** Bookkeeping, not something anyone changed on purpose. */
const NOISE = new Set([
  'id',
  'user_id',
  'created_at',
  'updated_at',
  'updated_by',
  'recorded_at',
  'recorded_by',
  'received_at',
]);

/** The fields an entry is about, in a stable order. */
export function auditChanges(entry: AuditEntry): AuditChange[] {
  const fields = new Set([
    ...Object.keys(entry.before ?? {}),
    ...Object.keys(entry.after ?? {}),
  ]);
  return [...fields]
    .filter((f) => !NOISE.has(f))
    .sort()
    .map((field) => ({
      field,
      before: entry.before?.[field] ?? null,
      after: entry.after?.[field] ?? null,
    }));
}

/** Whether the table is one this app knows how to name. */
export function isAuditTable(table: string): table is AuditTable {
  return (AUDIT_TABLES as readonly string[]).includes(table);
}

/** A page of the log: up to `limit` entries older than `beforeId`. */
export const AUDIT_PAGE = 50;
