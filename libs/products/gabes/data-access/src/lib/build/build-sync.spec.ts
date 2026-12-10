import 'fake-indexeddb/auto';
import { type BuildEvent, buildEvent } from '@ah/products/gabes/domain';
import { RemoteError } from '../remote-error';
import { BuildDatabase } from './build-database';
import type { BuildPull, BuildRemote } from './build-remote';
import { BuildSync } from './build-sync';

const store = (id: string, at: string): BuildEvent =>
  buildEvent(id, 'store.saved', at, null, {
    id: 's1',
    name: id,
    archived: false,
  });

class FakeRemote implements BuildRemote {
  sent: BuildEvent[] = [];
  photos: string[] = [];
  server: { event: BuildEvent; received: string }[] = [];
  offline = false;

  async send(e: BuildEvent): Promise<void> {
    if (this.offline) throw new RemoteError('offline', 'no signal');
    if (!this.sent.some((s) => s.id === e.id)) this.sent.push(e);
  }

  async pull(since: string | null): Promise<BuildPull> {
    if (this.offline) throw new RemoteError('offline', 'no signal');
    const rows = this.server
      .filter((r) => since === null || r.received >= since)
      .slice(0, 2);
    return {
      events: rows.map((r) => r.event),
      latest: rows.at(-1)?.received ?? null,
      more: rows.length === 2,
    };
  }

  async uploadPhoto(id: string): Promise<void> {
    if (this.offline) throw new RemoteError('offline', 'no signal');
    this.photos.push(id);
  }
}

let n = 0;
const fresh = () => new BuildDatabase(`build-test-${++n}`);

describe('the build sync', () => {
  it('keeps events on the phone with no signal, and sends them later', async () => {
    const remote = new FakeRemote();
    remote.offline = true;
    const sync = new BuildSync(fresh(), remote);
    await sync.record(store('e1', '2026-12-01T00:00:00Z'));
    await sync.keepPhoto('ph1', new ArrayBuffer(4));
    expect(await sync.events()).toHaveLength(1);
    const offline = await sync.sync();
    expect(offline.stoppedBy).toBe('offline');
    expect(offline.pending).toBe(2);
    remote.offline = false;
    const online = await sync.sync();
    expect(online).toMatchObject({
      sent: 1,
      photosSent: 1,
      pending: 0,
      stoppedBy: null,
    });
    expect(remote.photos).toEqual(['ph1']);
  });

  it('pulls other phones’ events page by page, once each', async () => {
    const remote = new FakeRemote();
    remote.server = ['a', 'b', 'c'].map((id, i) => ({
      event: store(id, `2026-12-0${i + 1}T00:00:00Z`),
      received: `2026-12-0${i + 1}T01:00:00Z`,
    }));
    const sync = new BuildSync(fresh(), remote);
    expect((await sync.sync()).received).toBe(3);
    expect((await sync.sync()).received).toBe(0);
    expect((await sync.events()).map((e) => e.id).sort()).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});
