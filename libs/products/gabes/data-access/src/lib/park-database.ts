import type { CheckEvent } from '@ah/products/gabes/domain';
import Dexie, { type Table } from 'dexie';

/**
 * Where a check stands between the phone and the server:
 * - `pending`: saved on the phone, waiting for a signal;
 * - `sent`: the server has it;
 * - `rejected`: the server refused it for good. It stays on the phone so
 *   the person can see why.
 * Checks are never edited (review §3.2), so there is no "update" to send.
 */
export type OutboxStatus = 'pending' | 'sent' | 'rejected';

export interface OutboxRow extends CheckEvent {
  status: OutboxStatus;
  /** When it was saved on the phone, for sending oldest first. */
  savedAt: string;
  /** Failed sends since it was saved, for backing off. */
  attempts: number;
  /** Why the server refused it, when `rejected`. */
  error: string | null;
}

/** The phone's own database: checks wait here until they're sent. */
export class ParkDatabase extends Dexie {
  outbox!: Table<OutboxRow, string>;

  constructor(name = 'gabes-park') {
    super(name);
    this.version(1).stores({
      outbox: 'id, status, savedAt',
    });
  }
}
