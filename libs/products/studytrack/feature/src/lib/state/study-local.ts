import { Injectable } from '@angular/core';
import { readSyncState, syncStateKey } from '@ah/platform/sync';
import {
  applyParts,
  blankState,
  changedParts,
  DATA_VERSION,
  newerParts,
  normalizeState,
  partId,
  STUDY_SYNC,
  type StudyPart,
  studyParts,
  type TrackState,
} from '@ah/products/studytrack/domain';
import type { StoredRecord, SyncRecord } from '@ah/shared/sync';

/** The tracker, in the single-page tracker's shape (backups restore). */
export const STATE_KEY = 'studytrack.v1';
/**
 * The texts kept with applications (ADR-0063), apart from the tracker: an
 * earlier version never writes here, so it can't lose them, and a tick on a
 * to-do doesn't write them all again.
 */
export const TEXTS_KEY = 'studytrack.job-texts';
/** Changes not yet sent to the sync server, by record. */
export const OUTBOX_KEY = 'studytrack.outbox';
/** When each record last changed, so a device joining a space sends true times. */
export const STAMPS_KEY = 'studytrack.stamps';
/** Where versions before DATA_VERSION 5 kept what one before them drops. */
export const OLD_KEEP_KEY = 'studytrack.keep';
/**
 * What an earlier version can't hold, for the day one saves. Each version
 * has a place of its own: the one before writes what *it* knows to its own,
 * and would take away the rest.
 */
export const KEEP_KEY = `${OLD_KEEP_KEY}.${DATA_VERSION}`;
/** Set when an earlier version saved here, until the next start. */
export const MISSED_KEY = 'studytrack.missed';
/** A record never edited here: any real edit elsewhere is newer. */
export const NEVER = '1970-01-01T00:00:00.000Z';

/** A record kept aside, with the time it last changed. */
type Kept = StudyPart & { readonly at?: string };
type Stamps = Record<string, string>;

function text(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = text(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether the tracker stored here was last saved by an earlier version: it
 * leaves out the number of what a tracker holds now. A quote inside the
 * learner's own words is escaped, so this text is only ever the field.
 */
function savedByOlder(): boolean {
  const raw = text(STATE_KEY);
  return raw !== null && !raw.includes(`"ver":${DATA_VERSION}`);
}

/**
 * Where the tracker lives on this device: localStorage, which holds it in
 * one small JSON document, and the texts of applications in another. Each
 * save writes the tracker, the time each changed record was edited, and
 * (while sync is on) the outbox, in one synchronous step, so no edit is
 * lost between them (ADR-0034). It answers the sync engine as its
 * `SyncLocalStore`.
 *
 * An older version may still be open in another tab. It drops what it
 * doesn't know each time it saves, so each save here also keeps those
 * records aside, and `load` puts them back (ADR-0059).
 */
@Injectable({ providedIn: 'root' })
export class StudyLocal {
  load(): TrackState {
    const state = normalizeState({
      ...read<object>(STATE_KEY, blankState()),
      jt: read<unknown>(TEXTS_KEY, {}),
    });
    if (!savedByOlder()) return state;
    const stamps = read<Stamps>(STAMPS_KEY, {});
    const kept = read<unknown>(
      text(KEEP_KEY) === null ? OLD_KEEP_KEY : KEEP_KEY,
      [],
    );
    return applyParts(
      state,
      // One changed since, there or on another device, isn't put back.
      (Array.isArray(kept) ? (kept as Kept[]) : []).filter(
        (part) => stamps[partId(part)] === part.at,
      ),
    );
  }

  /**
   * At the start: repairs the tracker if an older version saved it last.
   * True when one did since the last start: what it pulled from other
   * devices and didn't know, it dropped, so all of it has to come again.
   */
  mend(): boolean {
    if (savedByOlder()) this.put(this.load(), read<Stamps>(STAMPS_KEY, {}));
    const missed = text(MISSED_KEY) !== null;
    try {
      localStorage.removeItem(MISSED_KEY);
    } catch {
      // Nothing stored: nothing to clear.
    }
    return missed;
  }

  /** Writes the tracker and its stamps; false when the browser refused. */
  private put(state: TrackState, stamps: Stamps): boolean {
    if (savedByOlder()) write(MISSED_KEY, 1);
    const { jt, ...rest } = state;
    if (JSON.stringify(jt) !== (text(TEXTS_KEY) ?? '{}')) {
      if (!write(TEXTS_KEY, jt)) return false;
    }
    if (!write(STATE_KEY, rest)) return false;
    write(STAMPS_KEY, stamps);
    write(
      KEEP_KEY,
      newerParts(state).map((part): Kept => {
        const at = stamps[partId(part)];
        return at === undefined ? part : { ...part, at };
      }),
    );
    return true;
  }

  /**
   * Saves `after`, recording which records changed since `before`, and
   * queues them for sync when this device is in a space. False when the
   * browser refused to store it.
   */
  save(before: TrackState, after: TrackState, at = new Date()): boolean {
    const changes = changedParts(before, after);
    const updatedAt = at.toISOString();
    const stamps = read<Stamps>(STAMPS_KEY, {});
    for (const change of changes) {
      if (change.deleted) delete stamps[partId(change)];
      else stamps[partId(change)] = updatedAt;
    }
    // Read fresh: a tab opened before sync was turned on writes the outbox too.
    const device = readSyncState(syncStateKey(STUDY_SYNC.app))?.deviceId;
    let outbox: Record<string, SyncRecord> | null = null;
    if (device && changes.length) {
      outbox = read<Record<string, SyncRecord>>(OUTBOX_KEY, {});
      for (const change of changes) {
        outbox[partId(change)] = {
          kind: change.kind,
          key: change.key,
          updatedAt,
          by: device,
          ...(change.deleted ? { deleted: true } : { data: change.data }),
        };
      }
    }
    if (!this.put(after, stamps)) return false;
    if (outbox) write(OUTBOX_KEY, outbox);
    return true;
  }

  // The sync engine's side (SyncLocalStore).

  async outbox(): Promise<SyncRecord[]> {
    return Object.values(read<Record<string, SyncRecord>>(OUTBOX_KEY, {})).sort(
      (a, b) => a.updatedAt.localeCompare(b.updatedAt),
    );
  }

  async acknowledge(
    records: readonly { kind: string; key: string; updatedAt: string }[],
  ): Promise<void> {
    const outbox = read<Record<string, SyncRecord>>(OUTBOX_KEY, {});
    for (const record of records) {
      const id = partId(record);
      // A newer edit made since still has to go.
      if (outbox[id]?.updatedAt === record.updatedAt) delete outbox[id];
    }
    write(OUTBOX_KEY, outbox);
  }

  async apply(records: readonly StoredRecord[]): Promise<void> {
    const stamps = read<Stamps>(STAMPS_KEY, {});
    // Pulled from the start again, an old record can be behind an edit made
    // here since: that edit stays.
    const fresh = records.filter(
      (record) => !((stamps[partId(record)] ?? '') > record.updatedAt),
    );
    const next = applyParts(this.load(), fresh);
    for (const record of fresh) {
      if (record.deleted) delete stamps[partId(record)];
      else stamps[partId(record)] = record.updatedAt;
    }
    this.put(next, stamps);
  }

  async queueAll(deviceId: string): Promise<void> {
    const stamps = read<Stamps>(STAMPS_KEY, {});
    const outbox: Record<string, SyncRecord> = {};
    for (const part of studyParts(this.load())) {
      const id = partId(part);
      outbox[id] = {
        kind: part.kind,
        key: part.key,
        updatedAt: stamps[id] ?? NEVER,
        by: deviceId,
        data: part.data,
      };
    }
    write(OUTBOX_KEY, outbox);
  }

  async clearOutbox(): Promise<void> {
    try {
      localStorage.removeItem(OUTBOX_KEY);
    } catch {
      // Nothing stored: nothing to clear.
    }
  }
}
