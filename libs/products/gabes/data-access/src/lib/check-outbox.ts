import type { CheckEvent } from '@ah/products/gabes/domain';
import type { OutboxRow, ParkDatabase } from './park-database';
import type { ParkRemote } from './park-remote';
import { type RemoteErrorKind, remoteErrorKind } from './remote-error';

export interface FlushResult {
  sent: number;
  rejected: number;
  /** Still waiting after this run. */
  pending: number;
  /** Why the run stopped early; null when it got through everything. */
  stoppedBy: Exclude<RemoteErrorKind, 'rejected'> | null;
}

/**
 * Checks saved on the phone first, then sent (review §3.2, ADR-0026's
 * pattern):
 *
 * - `save()` writes to IndexedDB before anything else, so a check survives
 *   a dead battery or a closed app.
 * - `flush()` sends the pending ones oldest first. Each check's id was made
 *   on the phone, so resending after a lost reply stores it once.
 * - No network, an expired session or a server error stops the run and
 *   leaves the rest pending; a refused check is kept, marked `rejected`.
 * - Runs never overlap. Calls made during a run share one more run after
 *   it, so a request never ends up answered by a run that started before.
 */
export class CheckOutbox {
  private running: Promise<FlushResult> | null = null;
  private queued: Promise<FlushResult> | null = null;

  constructor(
    private readonly db: ParkDatabase,
    private readonly remote: ParkRemote,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async save(check: CheckEvent): Promise<void> {
    const existing = await this.db.outbox.get(check.id);
    if (existing) return; // the same check, saved twice
    await this.db.outbox.put({
      ...check,
      status: 'pending',
      savedAt: this.now().toISOString(),
      attempts: 0,
      error: null,
    });
  }

  /** Checks not yet on the server, oldest first: the board shows them. */
  async waiting(): Promise<OutboxRow[]> {
    const rows = await this.db.outbox
      .where('status')
      .anyOf('pending', 'rejected')
      .toArray();
    return rows.sort((a, b) => a.savedAt.localeCompare(b.savedAt));
  }

  flush(): Promise<FlushResult> {
    if (this.running) {
      // Asked again mid-run (the signal came back, "Send now"): the current
      // run may already have failed its send, so one more run follows it.
      this.queued ??= this.running.then(() => {
        this.queued = null;
        return this.flush();
      });
      return this.queued;
    }
    this.running = this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(): Promise<FlushResult> {
    let sent = 0;
    let rejected = 0;
    let stoppedBy: FlushResult['stoppedBy'] = null;
    const pending = (
      await this.db.outbox.where('status').equals('pending').toArray()
    ).sort((a, b) => a.savedAt.localeCompare(b.savedAt));

    for (const row of pending) {
      try {
        await this.remote.recordCheck(toCheck(row));
        await this.db.outbox.update(row.id, { status: 'sent', error: null });
        sent += 1;
      } catch (error) {
        const kind = remoteErrorKind(error);
        if (kind === 'rejected') {
          await this.db.outbox.update(row.id, {
            status: 'rejected',
            error: error instanceof Error ? error.message : String(error),
          });
          rejected += 1;
          continue;
        }
        await this.db.outbox.update(row.id, { attempts: row.attempts + 1 });
        stoppedBy = kind;
        break;
      }
    }

    const left = await this.db.outbox.where('status').equals('pending').count();
    return { sent, rejected, pending: left, stoppedBy };
  }
}

/** The check as it was made, without the outbox's own fields. */
function toCheck(row: OutboxRow): CheckEvent {
  return {
    id: row.id,
    activityId: row.activityId,
    kind: row.kind,
    passed: row.passed,
    at: row.at,
    by: row.by,
    ...(row.note === undefined ? {} : { note: row.note }),
    ...(row.answers === undefined ? {} : { answers: row.answers }),
  };
}
