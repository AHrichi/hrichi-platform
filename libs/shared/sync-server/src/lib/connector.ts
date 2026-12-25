import type { StoredRecord, SyncRejection } from '@ah/shared/sync';

/** A record an assistant writes: its whole new data. */
export interface ConnectorWrite {
  readonly kind: string;
  readonly key: string;
  readonly data: object;
}

/**
 * What an assistant's key opens (ADR-0064): the records of the kinds the
 * app's spec names, in one space. It reads them and writes new versions;
 * it can't delete, and it can't reach another kind. One lasts for one
 * request.
 */
export interface ConnectorAccess {
  readonly app: string;
  /** Its id in the space, as the writer of what it saves. */
  readonly deviceId: string;
  /** Its owner's time zone, for the day it is there. */
  readonly timeZone: string;
  readonly now: Date;
  /** Every record of these kinds, deletions too. */
  ofKinds(kinds: readonly string[]): Promise<StoredRecord[]>;
  /** These records, deletions too. */
  find(
    records: readonly { kind: string; key: string }[],
  ): Promise<StoredRecord[]>;
  /**
   * Saves all of these or none, and says why not. `stale`: one of them has
   * changed since it was read here, or was there and not read.
   */
  write(records: readonly ConnectorWrite[]): Promise<SyncRejection | null>;
}

/** A time zone this runtime knows, or UTC. */
export function knownTimeZone(name: string | undefined): string {
  try {
    return new Intl.DateTimeFormat('en', {
      timeZone: name || 'UTC',
    }).resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}
