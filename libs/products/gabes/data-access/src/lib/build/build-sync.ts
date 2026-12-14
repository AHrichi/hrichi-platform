import type { BuildEvent } from '@ah/products/gabes/domain';
import { Outbox } from '../outbox';
import { type RemoteErrorKind, remoteErrorKind } from '../remote-error';
import type { BuildDatabase, BuildOutboxRow } from './build-database';
import type { BuildRemote } from './build-remote';

export interface BuildSyncResult {
  readonly sent: number;
  readonly received: number;
  readonly photosSent: number;
  /** Events and photos still on this phone only. */
  readonly pending: number;
  readonly rejected: number;
  /** Why it stopped early; null when it got through. */
  readonly stoppedBy: Exclude<RemoteErrorKind, 'rejected'> | null;
}

const LAST_PULL = 'lastPull';

function strip(row: BuildOutboxRow): BuildEvent {
  return {
    id: row.id,
    kind: row.kind,
    at: row.at,
    by: row.by,
    data: row.data,
    ...(row.base === undefined ? {} : { base: row.base }),
  } as BuildEvent;
}

/**
 * The phone's side of the build log: every change is an event saved here
 * first (it works with no signal at all), then sent; others' events are
 * pulled in. Photos follow the same path.
 */
export class BuildSync {
  private readonly outbox: Outbox<BuildEvent>;

  constructor(
    private readonly db: BuildDatabase,
    private readonly remote: BuildRemote,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.outbox = new Outbox<BuildEvent>(
      db.outbox,
      (e) => remote.send(e),
      strip,
      now,
    );
  }

  /** Every event this phone knows. */
  events(): Promise<BuildEvent[]> {
    return this.db.events.toArray();
  }

  async record(event: BuildEvent): Promise<void> {
    await this.db.transaction(
      'rw',
      this.db.events,
      this.db.outbox,
      async () => {
        await this.db.events.put(event);
        await this.outbox.save(event);
      },
    );
  }

  async keepPhoto(id: string, bytes: ArrayBuffer): Promise<void> {
    await this.db.photos.put({
      id,
      bytes,
      status: 'pending',
      savedAt: this.now().toISOString(),
      attempts: 0,
    });
  }

  async photo(id: string): Promise<ArrayBuffer | null> {
    return (await this.db.photos.get(id))?.bytes ?? null;
  }

  async pendingCount(): Promise<number> {
    const [events, photos] = await Promise.all([
      this.db.outbox.where('status').equals('pending').count(),
      this.db.photos.where('status').equals('pending').count(),
    ]);
    return events + photos;
  }

  async rejected(): Promise<BuildOutboxRow[]> {
    return this.db.outbox.where('status').equals('rejected').toArray();
  }

  async sync(): Promise<BuildSyncResult> {
    const flushed = await this.outbox.flush();
    let photosSent = 0;
    let stoppedBy = flushed.stoppedBy;
    if (!stoppedBy) {
      const photos = await this.db.photos
        .where('status')
        .equals('pending')
        .toArray();
      for (const p of photos) {
        try {
          await this.remote.uploadPhoto(p.id, p.bytes);
          await this.db.photos.update(p.id, { status: 'sent' });
          photosSent += 1;
        } catch (error) {
          const kind = remoteErrorKind(error);
          if (kind === 'rejected') {
            await this.db.photos.update(p.id, { status: 'rejected' });
            continue;
          }
          await this.db.photos.update(p.id, { attempts: p.attempts + 1 });
          stoppedBy = kind;
          break;
        }
      }
    }
    let received = 0;
    if (!stoppedBy) {
      try {
        let since = (await this.db.meta.get(LAST_PULL))?.value ?? null;
        for (;;) {
          const page = await this.remote.pull(since);
          const fresh: BuildEvent[] = [];
          for (const e of page.events) {
            if (!(await this.db.events.get(e.id))) fresh.push(e);
          }
          if (fresh.length > 0) await this.db.events.bulkPut(fresh);
          received += fresh.length;
          // A page that ends where it started can't move on: stop.
          const moved = page.latest !== null && page.latest !== since;
          if (page.latest) {
            since = page.latest;
            await this.db.meta.put({ key: LAST_PULL, value: since });
          }
          if (!page.more || !moved) break;
        }
      } catch (error) {
        const kind = remoteErrorKind(error);
        stoppedBy = kind === 'rejected' ? 'server' : kind;
      }
    }
    return {
      sent: flushed.sent,
      received,
      photosSent,
      pending: await this.pendingCount(),
      rejected: flushed.rejected,
      stoppedBy,
    };
  }
}
