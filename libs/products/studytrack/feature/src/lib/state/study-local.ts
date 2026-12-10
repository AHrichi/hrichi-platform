import { Injectable } from '@angular/core';
import { readSyncState, syncStateKey } from '@ah/platform/sync';
import {
  applyParts,
  blankState,
  changedParts,
  normalizeState,
  partId,
  STUDY_SYNC,
  studyParts,
  type TrackState,
} from '@ah/products/studytrack/domain';
import type { StoredRecord, SyncRecord } from '@ah/shared/sync';

/** The tracker, in the single-page tracker's shape (backups restore). */
export const STATE_KEY = 'studytrack.v1';
/** Changes not yet sent to the sync server, by record. */
export const OUTBOX_KEY = 'studytrack.outbox';
/** When each record last changed, so a device joining a space sends true times. */
export const STAMPS_KEY = 'studytrack.stamps';
/** A record never edited here: any real edit elsewhere is newer. */
export const NEVER = '1970-01-01T00:00:00.000Z';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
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
 * Where the tracker lives on this device: localStorage, which holds it in
 * one small JSON document. Each save writes the tracker, the time each
 * changed record was edited, and (while sync is on) the outbox, in one
 * synchronous step, so no edit is lost between them (ADR-0034). It answers
 * the sync engine as its `SyncLocalStore`.
 */
@Injectable({ providedIn: 'root' })
export class StudyLocal {
  load(): TrackState {
    return normalizeState(read<unknown>(STATE_KEY, blankState()));
  }

  /**
   * Saves `after`, recording which records changed since `before`, and
   * queues them for sync when this device is in a space. False when the
   * browser refused to store it.
   */
  save(before: TrackState, after: TrackState, at = new Date()): boolean {
    const changes = changedParts(before, after);
    const updatedAt = at.toISOString();
    const stamps = read<Record<string, string>>(STAMPS_KEY, {});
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
    const saved = write(STATE_KEY, after);
    if (!saved) return false;
    write(STAMPS_KEY, stamps);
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
    const next = applyParts(this.load(), records);
    const stamps = read<Record<string, string>>(STAMPS_KEY, {});
    for (const record of records) {
      if (record.deleted) delete stamps[partId(record)];
      else stamps[partId(record)] = record.updatedAt;
    }
    write(STATE_KEY, next);
    write(STAMPS_KEY, stamps);
  }

  async queueAll(deviceId: string): Promise<void> {
    const stamps = read<Record<string, string>>(STAMPS_KEY, {});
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
