import type { Table } from 'dexie';
import type { Queued } from './park-database';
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
 * Events saved on the phone first, then sent (review §3.2, ADR-0026's
 * pattern):
 *
 * - `save()` writes to IndexedDB before anything else, so an event
 *   survives a dead battery or a closed app.
 * - `flush()` sends the pending ones oldest first. Each event's id was made
 *   on the phone, so resending after a lost reply stores it once.
 * - No network, an expired session or a server error stops the run and
 *   leaves the rest pending; a refused event is kept, marked `rejected`.
 * - Runs never overlap. Calls made during a run share one more run after
 *   it, so a request never ends up answered by a run that started before.
 */
export class Outbox<T extends { readonly id: string }> {
  private running: Promise<FlushResult> | null = null;
  private queued: Promise<FlushResult> | null = null;

  constructor(
    private readonly table: Table<Queued<T>, string>,
    private readonly send: (event: T) => Promise<void>,
    private readonly strip: (row: Queued<T>) => T,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async save(event: T): Promise<void> {
    const existing = await this.table.get(event.id);
    if (existing) return; // the same event, saved twice
    await this.table.put({
      ...event,
      status: 'pending',
      savedAt: this.now().toISOString(),
      attempts: 0,
      error: null,
    });
  }

  /** Events not yet on the server, oldest first: the board shows them. */
  async waiting(): Promise<Queued<T>[]> {
    const rows = await this.table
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
      await this.table.where('status').equals('pending').toArray()
    ).sort((a, b) => a.savedAt.localeCompare(b.savedAt));

    for (const row of pending) {
      try {
        await this.send(this.strip(row));
        await this.mark(row.id, { status: 'sent', error: null });
        sent += 1;
      } catch (error) {
        const kind = remoteErrorKind(error);
        if (kind === 'rejected') {
          await this.mark(row.id, {
            status: 'rejected',
            error: error instanceof Error ? error.message : String(error),
          });
          rejected += 1;
          continue;
        }
        await this.mark(row.id, { attempts: row.attempts + 1 });
        stoppedBy = kind;
        break;
      }
    }

    const left = await this.table.where('status').equals('pending').count();
    return { sent, rejected, pending: left, stoppedBy };
  }

  private async mark(
    id: string,
    change: Partial<Queued<{ readonly id: string }>>,
  ): Promise<void> {
    const row = await this.table.get(id);
    if (row) await this.table.put({ ...row, ...change });
  }
}
