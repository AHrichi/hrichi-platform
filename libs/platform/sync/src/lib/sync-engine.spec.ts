import {
  createEnvironmentInjector,
  EnvironmentInjector,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  jsonBytes,
  recordId,
  type StoredRecord,
  SYNC_LIMITS,
  type SyncRecord,
} from '@ah/shared/sync';
import { InMemorySyncRepository, SyncService } from '@ah/shared/sync-server';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncLocalStore } from './sync.model';
import { deviceKind, provideSync, SyncEngine } from './sync-engine';
import {
  SYNC_TRANSPORT,
  type SyncReply,
  type SyncTransport,
} from './sync-transport';

// jsdom's crypto has no `subtle`; the server in this process signs with it.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

const SPEC = {
  app: 'demo',
  kinds: { item: { maxBytes: 1000 }, page: { maxBytes: 80_000 } },
  connector: ['item'],
};

/** An app's data and outbox, in memory: records by kind and key. */
class MemoryLocal implements SyncLocalStore {
  readonly items = new Map<string, SyncRecord>();
  readonly box = new Map<string, SyncRecord>();
  deviceId = '';

  edit(
    key: string,
    data: object,
    at = new Date().toISOString(),
    kind = 'item',
  ): void {
    const record = {
      kind,
      key,
      updatedAt: at,
      by: this.deviceId,
      data,
    };
    this.items.set(recordId(record), record);
    if (this.deviceId) this.box.set(recordId(record), record);
  }

  data(): Record<string, unknown> {
    return Object.fromEntries(
      [...this.items.values()].map((r) => [r.key, r.data]),
    );
  }

  async outbox(): Promise<SyncRecord[]> {
    return [...this.box.values()];
  }
  async acknowledge(
    records: readonly { kind: string; key: string; updatedAt: string }[],
  ): Promise<void> {
    for (const record of records) {
      const held = this.box.get(recordId(record));
      if (held && Date.parse(held.updatedAt) === Date.parse(record.updatedAt)) {
        this.box.delete(recordId(record));
      }
    }
  }
  async apply(records: readonly StoredRecord[]): Promise<void> {
    for (const stored of records) {
      const record: SyncRecord = {
        kind: stored.kind,
        key: stored.key,
        updatedAt: stored.updatedAt,
        by: stored.by,
        ...(stored.deleted ? { deleted: true } : { data: stored.data }),
      };
      this.items.set(recordId(record), record);
    }
  }
  async queueAll(deviceId: string): Promise<void> {
    this.deviceId = deviceId;
    for (const item of this.items.values()) {
      this.box.set(recordId(item), { ...item, by: deviceId });
    }
  }
  async clearOutbox(): Promise<void> {
    this.box.clear();
    this.deviceId = '';
  }
}

/** Something to wait for, and the function that ends the wait. */
function gate(): { opened: Promise<void>; open: () => void } {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}

/**
 * What becomes of a sync still on its way when something else happens:
 * `answered` first, its reply comes late; it reaches the server too late and
 * is `refused`; or its reply is `lost`.
 */
type Late = 'answered' | 'refused' | 'lost';

/** The sync server, in this process, as the transport reaches it. */
function serverTransport(service: SyncService) {
  let before: (() => void) | null = null;
  let held: { late: Late; until: Promise<void> } | null = null;
  const transport: SyncTransport & {
    beforeReply(hook: () => void): void;
    /** Keeps the next sync on its way until the function it returns is called. */
    holdSync(late: Late): () => void;
    /** Whether `holdSync` still waits for a sync to keep. */
    holding(): boolean;
  } = {
    beforeReply(hook) {
      before = hook;
    },
    holdSync(late) {
      const { opened, open } = gate();
      held = { late, until: opened };
      return open;
    },
    holding: () => held !== null,
    async call<T>(
      method: string,
      path: string,
      options: { token?: string; body?: unknown } = {},
    ): Promise<SyncReply<T>> {
      const token = options.token ?? null;
      const device = path.match(/^\/v1\/devices\/(.+)$/)?.[1];
      const hold = path === '/v1/sync' ? held : null;
      if (hold) held = null;
      if (hold?.late === 'refused') await hold.until;
      const outcome =
        method === 'POST' && path === '/v1/spaces'
          ? await service.createSpace(options.body)
          : method === 'POST' && path === '/v1/pairings'
            ? await service.startPairing(token)
            : method === 'POST' && path === '/v1/pairings/claim'
              ? await service.claim(options.body)
              : method === 'GET' && path === '/v1/devices'
                ? await service.devices(token)
                : method === 'POST' && path === '/v1/connectors'
                  ? await service.createConnector(token, options.body, 'at')
                  : method === 'DELETE' && device
                    ? await service.revoke(token, device)
                    : method === 'DELETE' && path === '/v1/spaces/current'
                      ? await service.deleteSpace(token)
                      : await service.sync(token, options.body);
      const hook = before;
      before = null;
      hook?.();
      if (hold?.late !== 'refused') await hold?.until;
      if (hold?.late === 'lost') return { ok: false, code: 'OFFLINE' };
      return outcome.body as SyncReply<T>;
    },
  };
  return transport;
}

/** Each test's devices, stopped after it (their timers and channels). */
const injectors: EnvironmentInjector[] = [];

function device(
  name: string,
  transport: SyncTransport,
  local = new MemoryLocal(),
): { engine: SyncEngine; local: MemoryLocal } {
  const injector = createEnvironmentInjector(
    [
      provideSync(() => ({
        app: 'demo',
        local,
        stateKey: `test.sync.${name}`,
      })),
      { provide: SYNC_TRANSPORT, useValue: transport },
    ],
    TestBed.inject(EnvironmentInjector),
  );
  injectors.push(injector);
  return { engine: injector.get(SyncEngine), local };
}

function setup() {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  const service = new SyncService({
    repository: new InMemorySyncRepository(),
    secret: 'k'.repeat(40),
    specs: [SPEC],
  });
  const transport = serverTransport(service);
  return {
    service,
    transport,
    device: (name: string) => device(name, transport),
    /** Another tab of a device: the same link, the same data. */
    tab: (name: string, local: MemoryLocal) => device(name, transport, local),
  };
}

async function linked() {
  const state = setup();
  const phone = state.device('phone');
  const laptop = state.device('laptop');
  phone.local.edit('north', { title: 'North' }, '2026-11-26T10:00:00.000Z');
  laptop.local.edit('south', { title: 'South' }, '2026-11-26T10:00:00.000Z');
  expect((await phone.engine.turnOn('Phone')).ok).toBe(true);
  const pairing = await phone.engine.linkCode();
  if (!pairing.ok) throw new Error('no code');
  expect((await laptop.engine.join(pairing.code, 'Laptop')).ok).toBe(true);
  await phone.engine.syncNow();
  return { ...state, phone, laptop };
}

describe('SyncEngine', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    for (const injector of injectors.splice(0)) injector.destroy();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('links two devices, and each ends up with both’s data', async () => {
    const { phone, laptop } = await linked();
    expect(phone.local.data()).toEqual({
      north: { title: 'North' },
      south: { title: 'South' },
    });
    expect(laptop.local.data()).toEqual(phone.local.data());
    expect(phone.local.box.size).toBe(0);
    expect(phone.engine.status()).toBe('synced');
    expect(phone.engine.usage()).toMatchObject({ records: 2 });
    expect(phone.engine.lastSyncAt()).not.toBeNull();
  });

  it('keeps the later of two edits made apart', async () => {
    const { phone, laptop } = await linked();
    phone.local.edit('north', { title: 'North A' }, '2026-11-26T11:00:00.000Z');
    laptop.local.edit(
      'north',
      { title: 'North B' },
      '2026-11-26T12:00:00.000Z',
    );
    await laptop.engine.syncNow();
    await phone.engine.syncNow();
    await laptop.engine.syncNow();
    expect(phone.local.data()['north']).toEqual({ title: 'North B' });
    expect(laptop.local.data()['north']).toEqual({ title: 'North B' });
  });

  it('keeps an edit made while a pull was on its way', async () => {
    const { phone, laptop, transport } = await linked();
    phone.local.edit('north', { title: 'Older' }, '2026-11-26T11:00:00.000Z');
    await phone.engine.syncNow();
    // The laptop's reader edits north as the older version arrives.
    transport.beforeReply(() =>
      laptop.local.edit(
        'north',
        { title: 'Newer' },
        '2026-11-26T11:30:00.000Z',
      ),
    );
    await laptop.engine.syncNow();
    expect(laptop.local.data()['north']).toEqual({ title: 'Newer' });
    await laptop.engine.syncNow();
    await phone.engine.syncNow();
    expect(phone.local.data()['north']).toEqual({ title: 'Newer' });
  });

  it('sends a long outbox in rounds', async () => {
    const { phone, laptop } = await linked();
    for (let i = 0; i < 120; i++) {
      phone.local.edit(`k${i}`, { i }, '2026-11-26T11:00:00.000Z');
    }
    await phone.engine.syncNow();
    expect(phone.local.box.size).toBe(0);
    await laptop.engine.syncNow();
    expect(Object.keys(laptop.local.data())).toHaveLength(122);
  });

  it('never sends more at once than a request may weigh', async () => {
    const { phone, laptop, transport } = await linked();
    const words = 'é'.repeat(35_000);
    for (let i = 0; i < 30; i++) {
      phone.local.edit(`p${i}`, { words }, '2026-11-26T11:00:00.000Z', 'page');
    }
    const call = vi.spyOn(transport, 'call');
    await phone.engine.syncNow();
    const sizes = call.mock.calls.map(([, , options]) =>
      jsonBytes(options?.body),
    );
    // About 2 MB: in one request the server would refuse it, every time.
    expect(sizes.length).toBeGreaterThan(2);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(SYNC_LIMITS.bodyBytes);
    expect(phone.local.box.size).toBe(0);
    await laptop.engine.syncNow();
    expect(Object.keys(laptop.local.data())).toHaveLength(32);
  });

  it('holds back what a fast clock wrote, and says so', async () => {
    const { phone } = await linked();
    phone.local.edit('later', { x: 1 }, '2027-01-01T00:00:00.000Z');
    await phone.engine.syncNow();
    expect(phone.engine.status()).toBe('attention');
    expect(phone.engine.problem()).toBe('clock');
    expect(phone.local.box.size).toBe(1);
  });

  it('stops on a device removed elsewhere, keeping its data', async () => {
    const { phone, laptop } = await linked();
    const laptopId = laptop.engine.deviceId() ?? '';
    expect((await phone.engine.removeDevice(laptopId)).ok).toBe(true);
    laptop.local.edit('west', { title: 'West' });
    await laptop.engine.syncNow();
    expect(laptop.engine.status()).toBe('removed');
    expect(laptop.engine.on()).toBe(false);
    expect(laptop.local.box.size).toBe(0);
    expect(laptop.local.data()['west']).toEqual({ title: 'West' });
    const left = await phone.engine.devices();
    expect(left.ok && left.devices.map((d) => d.name)).toEqual(['Phone']);
  });

  it('turns off here, or deletes the cloud copy', async () => {
    const { phone, laptop } = await linked();
    await laptop.engine.turnOffHere();
    expect(laptop.engine.status()).toBe('off');
    expect(localStorage.getItem('test.sync.laptop')).toBeNull();
    expect((await phone.engine.deleteCloudCopy()).ok).toBe(true);
    expect(phone.engine.on()).toBe(false);
    expect(phone.local.data()['north']).toEqual({ title: 'North' });
  });

  describe.each([
    ['deleting the cloud copy', (e: SyncEngine) => e.deleteCloudCopy()],
    ['turning off here', (e: SyncEngine) => e.turnOffHere()],
  ])('%s while a sync is on its way', (_, leave) => {
    it.each<Late>(['answered', 'refused', 'lost'])(
      'stays off when that sync is %s',
      async (late) => {
        const { phone, transport } = await linked();
        phone.local.edit('west', { title: 'West' });
        const release = transport.holdSync(late);
        const sync = phone.engine.syncNow();
        await leave(phone.engine);
        release();
        await sync;
        expect(phone.engine.on()).toBe(false);
        expect(phone.engine.status()).toBe('off');
        expect(phone.engine.usage()).toBeNull();
        expect(localStorage.getItem('test.sync.phone')).toBeNull();
        expect(phone.local.data()['west']).toEqual({ title: 'West' });
      },
    );
  });

  it('turns on again while a sync is on its way, and sends everything', async () => {
    const { phone, transport, device: make } = await linked();
    phone.local.edit('west', { title: 'West' });
    const release = transport.holdSync('answered');
    const sync = phone.engine.syncNow();
    const before = phone.engine.deviceId();
    await phone.engine.turnOffHere();
    const again = phone.engine.turnOn('Phone');
    // The new space waits for all of it when the old one's reply comes.
    await vi.waitFor(() => expect(phone.local.box.size).toBe(3));
    release();
    expect((await again).ok).toBe(true);
    await sync;
    expect(phone.engine.deviceId()).not.toBe(before);
    expect(phone.engine.status()).toBe('synced');

    const pairing = await phone.engine.linkCode();
    if (!pairing.ok) throw new Error('no code');
    const tablet = make('tablet');
    await tablet.engine.join(pairing.code, 'Tablet');
    expect(tablet.local.data()).toEqual({
      north: { title: 'North' },
      south: { title: 'South' },
      west: { title: 'West' },
    });
  });

  it('sends what was still being queued when the last sync’s reply came', async () => {
    const { phone, transport } = await linked();
    const releaseOld = transport.holdSync('answered');
    const sync = phone.engine.syncNow();
    await phone.engine.turnOffHere();
    // Queuing takes a moment, as it does in IndexedDB.
    const queue = gate();
    const queueAll = phone.local.queueAll.bind(phone.local);
    phone.local.queueAll = async (id) => {
      await queue.opened;
      await queueAll(id);
    };
    const again = phone.engine.turnOn('Phone');
    await vi.waitFor(() => expect(phone.engine.on()).toBe(true));
    const releaseNew = transport.holdSync('answered');
    releaseOld();
    await vi.waitFor(() => expect(transport.holding()).toBe(false));
    queue.open();
    await vi.waitFor(() => expect(phone.local.box.size).toBe(2));
    releaseNew();
    await Promise.all([sync, again]);
    expect(phone.local.box.size).toBe(0);
    expect(phone.engine.status()).toBe('synced');
  });

  it('stays off when it leaves before its sync gets its turn', async () => {
    const { phone } = await linked();
    const turn = gate();
    vi.stubGlobal('navigator', {
      onLine: true,
      locks: {
        async request(_: string, __: object, run: (lock: unknown) => unknown) {
          await turn.opened;
          return run({});
        },
      },
    });
    const sync = phone.engine.syncNow();
    await phone.engine.turnOffHere();
    turn.open();
    await sync;
    expect(phone.engine.status()).toBe('off');
  });

  it('stays off when it leaves while what it pulled is being saved', async () => {
    const { phone, laptop } = await linked();
    laptop.local.edit('east', { title: 'East' });
    await laptop.engine.syncNow();
    const apply = phone.local.apply.bind(phone.local);
    phone.local.apply = async (records) => {
      await phone.engine.turnOffHere();
      await apply(records);
    };
    await phone.engine.syncNow();
    expect(phone.engine.on()).toBe(false);
    expect(phone.engine.status()).toBe('off');
    expect(localStorage.getItem('test.sync.phone')).toBeNull();
  });

  it('stays off in a tab whose sync was on its way when another tab left', async () => {
    const { phone, transport, tab } = await linked();
    const other = tab('phone', phone.local);
    const release = transport.holdSync('answered');
    const sync = other.engine.syncNow();
    await phone.engine.turnOffHere();
    await vi.waitFor(() => expect(other.engine.on()).toBe(false));
    release();
    await sync;
    expect(other.engine.on()).toBe(false);
    expect(other.engine.status()).toBe('off');
    expect(localStorage.getItem('test.sync.phone')).toBeNull();
  });

  it('sends everything to a new space, though another tab was still syncing the last one', async () => {
    // One tab at a time: the others find the lock taken.
    let taken = false;
    vi.stubGlobal('navigator', {
      onLine: true,
      locks: {
        async request(_: string, __: object, run: (lock: unknown) => unknown) {
          if (taken) return run(null);
          taken = true;
          return Promise.resolve(run({})).finally(() => (taken = false));
        },
      },
    });
    const { phone, transport, tab } = await linked();
    const other = tab('phone', phone.local);
    const release = transport.holdSync('answered');
    const sync = other.engine.syncNow();
    await phone.engine.turnOffHere();
    await phone.engine.turnOn('Phone');
    expect(phone.local.box.size).toBe(2);
    await vi.waitFor(() =>
      expect(other.engine.deviceId()).toBe(phone.engine.deviceId()),
    );
    release();
    await sync;
    await vi.waitFor(() => expect(phone.local.box.size).toBe(0));
    expect(other.engine.status()).toBe('synced');
  });

  it('says it is off, not removed, when asked twice to delete the cloud copy', async () => {
    const { phone } = await linked();
    await Promise.all([
      phone.engine.deleteCloudCopy(),
      phone.engine.deleteCloudCopy(),
    ]);
    expect(phone.engine.status()).toBe('off');
  });

  it('gives an assistant a key, and brings in what it writes', async () => {
    const { service, phone } = await linked();
    const made = await phone.engine.createConnector('Claude');
    if (!made.ok) throw new Error('no key');
    const claude = await service.openConnector(made.key);
    if ('status' in claude) throw new Error('refused');
    expect(claude.timeZone).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    await claude.write([
      { kind: 'item', key: 'east', data: { title: 'From Claude' } },
    ]);
    await phone.engine.syncNow();
    expect(phone.local.data()['east']).toEqual({ title: 'From Claude' });

    // The key is in the reply only, and stops with its place in the list.
    expect(JSON.stringify(localStorage)).not.toContain(made.key);
    await phone.engine.removeDevice(made.deviceId);
    expect(await service.openConnector(made.key)).toMatchObject({
      status: 401,
    });
    expect(phone.engine.on()).toBe(true);
  });

  it('gives no key when it is off', async () => {
    const { device: make } = setup();
    expect(await make('other').engine.createConnector('Claude')).toMatchObject({
      ok: false,
      code: 'UNAUTHORIZED',
    });
  });

  it('refuses a wrong code and stays off', async () => {
    const { device: make } = setup();
    const other = make('other');
    const reply = await other.engine.join('ZZZZ-ZZZZ', 'Other');
    expect(reply).toMatchObject({ ok: false, code: 'CODE_INVALID' });
    expect(other.engine.on()).toBe(false);
  });

  it('says when no sync server is set up, or the server can’t be reached', async () => {
    const { phone } = await linked();
    const stubbed = (code: 'NOT_CONFIGURED' | 'OFFLINE') =>
      device('stub', {
        call: async () => ({ ok: false, code }),
      });
    localStorage.setItem(
      'test.sync.stub',
      localStorage.getItem('test.sync.phone') ?? '',
    );
    const unset = stubbed('NOT_CONFIGURED');
    await unset.engine.syncNow();
    expect(unset.engine.status()).toBe('unavailable');
    const away = stubbed('OFFLINE');
    await away.engine.syncNow();
    expect(away.engine.status()).toBe('waiting');
    expect(phone.engine.on()).toBe(true);
  });

  it('names a device from its browser', () => {
    expect(deviceKind('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe(
      'android',
    );
    expect(deviceKind('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')).toBe(
      'iphone',
    );
    expect(deviceKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(
      'windows',
    );
    expect(deviceKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)')).toBe(
      'mac',
    );
    expect(deviceKind('curl/8')).toBe('other');
  });
});
