import 'fake-indexeddb/auto';
import { type CheckEvent, SAMPLE_IDS } from '@ah/products/gabes/domain';
import { CheckOutbox } from './check-outbox';
import { DemoParkRemote } from './demo-park-remote';
import { ParkDatabase } from './park-database';
import type { ParkRemote } from './park-remote';
import { RemoteError } from './remote-error';

const NOW = new Date('2026-12-01T08:00:00.000Z');

let n = 0;
function check(partial: Partial<CheckEvent> = {}): CheckEvent {
  n += 1;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    activityId: SAMPLE_IDS.zipline,
    kind: 'opening',
    passed: true,
    at: NOW.toISOString(),
    by: 'demo-staff-1',
    answers: [
      {
        itemId: 'i1',
        text: { ar: 'أ', fr: 'A', en: 'A' },
        ok: true,
      },
    ],
    ...partial,
  };
}

let db: ParkDatabase;
let tick = 0;
const clock = () => new Date(NOW.getTime() + ++tick * 1000);

beforeEach(() => {
  db = new ParkDatabase(`test-${++n}`);
});

afterEach(async () => {
  await db.delete();
});

describe('CheckOutbox', () => {
  it('keeps a check on the phone while there is no signal, then sends it', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const outbox = new CheckOutbox(db, remote, clock);
    remote.setOnline(false);

    const c = check();
    await outbox.save(c);
    expect(await outbox.flush()).toEqual({
      sent: 0,
      rejected: 0,
      pending: 1,
      stoppedBy: 'offline',
    });
    expect(await outbox.waiting()).toHaveLength(1);

    remote.setOnline(true);
    expect(await outbox.flush()).toMatchObject({ sent: 1, pending: 0 });
    expect(await outbox.waiting()).toEqual([]);
    const sent = (await remote.today()).checks.find((x) => x.id === c.id);
    expect(sent).toEqual(c);
  });

  it('saves the same check once', async () => {
    const outbox = new CheckOutbox(db, new DemoParkRemote(() => NOW), clock);
    const c = check();
    await outbox.save(c);
    await outbox.save({ ...c, passed: false });
    const rows = await outbox.waiting();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.passed).toBe(true);
  });

  it('sends oldest first and stops at the first network failure', async () => {
    const order: string[] = [];
    let calls = 0;
    const remote: ParkRemote = {
      isDemo: true,
      today: () => Promise.reject(new Error('unused')),
      saveChecklist: () => Promise.reject(new Error('unused')),
      async recordCheck(c) {
        calls += 1;
        if (calls === 2) throw new RemoteError('offline', 'gone');
        order.push(c.id);
      },
    };
    const outbox = new CheckOutbox(db, remote, clock);
    const [a, b, c] = [check(), check(), check()];
    await outbox.save(a);
    await outbox.save(b);
    await outbox.save(c);

    expect(await outbox.flush()).toMatchObject({
      sent: 1,
      pending: 2,
      stoppedBy: 'offline',
    });
    expect(order).toEqual([a.id]);
    expect((await db.outbox.get(b.id))?.attempts).toBe(1);

    expect(await outbox.flush()).toMatchObject({ sent: 2, pending: 0 });
    expect(order).toEqual([a.id, b.id, c.id]);
  });

  it('keeps a refused check, with the reason, and carries on', async () => {
    const remote: ParkRemote = {
      isDemo: true,
      today: () => Promise.reject(new Error('unused')),
      saveChecklist: () => Promise.reject(new Error('unused')),
      async recordCheck(c) {
        if (c.kind === 'clearance') {
          throw new RemoteError('rejected', 'Not allowed to clear');
        }
      },
    };
    const outbox = new CheckOutbox(db, remote, clock);
    const refused = check({ kind: 'clearance', answers: undefined });
    await outbox.save(refused);
    await outbox.save(check());

    expect(await outbox.flush()).toMatchObject({
      sent: 1,
      rejected: 1,
      pending: 0,
      stoppedBy: null,
    });
    const waiting = await outbox.waiting();
    expect(waiting).toHaveLength(1);
    expect(waiting[0]).toMatchObject({
      id: refused.id,
      status: 'rejected',
      error: 'Not allowed to clear',
    });
  });

  it('runs once more when asked during a run, never twice at once', async () => {
    let inFlight = 0;
    let most = 0;
    const seen: string[] = [];
    let calls = 0;
    const remote: ParkRemote = {
      isDemo: true,
      today: () => Promise.reject(new Error('unused')),
      saveChecklist: () => Promise.reject(new Error('unused')),
      async recordCheck(c) {
        inFlight += 1;
        most = Math.max(most, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight -= 1;
        if (++calls === 1) throw new RemoteError('offline', 'gone');
        seen.push(c.id);
      },
    };
    const outbox = new CheckOutbox(db, remote, clock);
    const c = check();
    await outbox.save(c);

    // The first run's send fails while two more requests arrive.
    const first = outbox.flush();
    const second = outbox.flush();
    const third = outbox.flush();
    expect(second).toBe(third);

    expect(await first).toMatchObject({ sent: 0, stoppedBy: 'offline' });
    expect(await second).toMatchObject({ sent: 1, pending: 0 });
    expect(seen).toEqual([c.id]);
    expect(most).toBe(1);
  });
});
