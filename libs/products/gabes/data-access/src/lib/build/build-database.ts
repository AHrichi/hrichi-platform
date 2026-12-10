import type { BuildEvent } from '@ah/products/gabes/domain';
import Dexie, { type Table } from 'dexie';
import type { Queued } from '../park-database';

/** A build event waiting to be sent. */
export type BuildOutboxRow = Queued<BuildEvent>;

/** A photo kept on the phone, sent to the build-photos bucket when it can be. */
export interface BuildPhotoRow {
  readonly id: string;
  readonly bytes: ArrayBuffer;
  /** `sent` photos stay on the phone too: the site has no signal. */
  status: 'pending' | 'sent' | 'rejected';
  savedAt: string;
  attempts: number;
}

export interface BuildMeta {
  readonly key: string;
  readonly value: string;
}

/**
 * The construction module's own database (ADR-0037), apart from the park
 * one so it can grow without touching it. `events` holds every event the
 * phone knows, its own and those pulled from the server: the app folds
 * them into its state, so everything works with no network at all.
 */
export class BuildDatabase extends Dexie {
  events!: Table<BuildEvent, string>;
  outbox!: Table<BuildOutboxRow, string>;
  photos!: Table<BuildPhotoRow, string>;
  meta!: Table<BuildMeta, string>;

  constructor(name = 'gabes-build') {
    super(name);
    this.version(1).stores({
      events: 'id, kind, at',
      outbox: 'id, status, savedAt',
      photos: 'id, status, savedAt',
      meta: 'key',
    });
  }
}
