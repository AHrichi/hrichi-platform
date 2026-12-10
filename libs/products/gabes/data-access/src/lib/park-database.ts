import type {
  CheckEvent,
  DoorCount,
  Ride,
  WindReading,
} from '@ah/products/gabes/domain';
import type { IncidentReport } from './park-remote';
import Dexie, { type Table } from 'dexie';

/**
 * Where an event stands between the phone and the server:
 * - `pending`: saved on the phone, waiting for a signal;
 * - `sent`: the server has it;
 * - `rejected`: the server refused it for good. It stays on the phone so
 *   the person can see why.
 * Events are never edited (review §3.2), so there is no "update" to send.
 */
export type OutboxStatus = 'pending' | 'sent' | 'rejected';

/** What the outbox adds to an event while it waits. */
export interface OutboxFields {
  status: OutboxStatus;
  /** When it was saved on the phone, for sending oldest first. */
  savedAt: string;
  /** Failed sends since it was saved, for backing off. */
  attempts: number;
  /** Why the server refused it, when `rejected`. */
  error: string | null;
}

export type Queued<T> = T & OutboxFields;

/** A check waiting on the phone. */
export type OutboxRow = Queued<CheckEvent>;

/** A gust reading waiting on the phone. */
export type WindRow = Queued<WindReading>;

/** An incident report, photos included, waiting on the phone. */
export type IncidentRow = Queued<IncidentReport>;

/** Someone in or out at the cinema door, waiting on the phone. */
export type DoorRow = Queued<DoorCount>;

/** A ride tap waiting on the phone. */
export type RideRow = Queued<Ride>;

/** The phone's own database: events wait here until they're sent. */
export class ParkDatabase extends Dexie {
  outbox!: Table<OutboxRow, string>;
  windOutbox!: Table<WindRow, string>;
  incidentOutbox!: Table<IncidentRow, string>;
  doorOutbox!: Table<DoorRow, string>;
  rideOutbox!: Table<RideRow, string>;

  constructor(name = 'gabes-park') {
    super(name);
    this.version(1).stores({
      outbox: 'id, status, savedAt',
    });
    this.version(2).stores({
      outbox: 'id, status, savedAt',
      windOutbox: 'id, status, savedAt',
    });
    this.version(3).stores({
      outbox: 'id, status, savedAt',
      windOutbox: 'id, status, savedAt',
      incidentOutbox: 'id, status, savedAt',
    });
    this.version(4).stores({
      outbox: 'id, status, savedAt',
      windOutbox: 'id, status, savedAt',
      incidentOutbox: 'id, status, savedAt',
      doorOutbox: 'id, status, savedAt',
    });
    this.version(5).stores({
      outbox: 'id, status, savedAt',
      windOutbox: 'id, status, savedAt',
      incidentOutbox: 'id, status, savedAt',
      doorOutbox: 'id, status, savedAt',
      rideOutbox: 'id, status, savedAt',
    });
  }
}
