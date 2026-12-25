import {
  signConnectorKey,
  signSyncToken,
  type SyncAppSpec,
  type SyncRecord,
} from '@ah/shared/sync';
import { describe, expect, it } from 'vitest';
import type { ConnectorAccess } from './connector';
import { InMemorySyncRepository } from './memory-repository';
import { type SyncOutcome, SyncService } from './sync-service';

const SECRET = 's'.repeat(40);
const ADDRESS = 'https://sync.example/mcp';
const DAY_MS = 86_400_000;
const SPECS: SyncAppSpec[] = [
  {
    app: 'demo',
    kinds: { job: { maxBytes: 200 }, diary: { maxBytes: 200 } },
    connector: ['job'],
  },
  { app: 'closed', kinds: { job: { maxBytes: 200 } } },
];

function ok<T>(outcome: SyncOutcome<T>): T {
  if (!(outcome.body as { ok: boolean }).ok) {
    throw new Error(JSON.stringify(outcome.body));
  }
  return outcome.body as T;
}

function opened(access: ConnectorAccess | SyncOutcome<never>): ConnectorAccess {
  if ('status' in access) throw new Error(JSON.stringify(access.body));
  return access;
}

/** A phone that keeps a job and a diary, and the key it gave Claude. */
async function setup(options: { records?: number; timeZone?: string } = {}) {
  let now = new Date('2026-11-26T10:00:00.000Z');
  const service = new SyncService({
    repository: new InMemorySyncRepository(),
    secret: SECRET,
    specs: SPECS,
    now: () => now,
    quota: { records: options.records },
  });
  const phone = ok(
    await service.createSpace({ v: 1, app: 'demo', deviceName: 'Phone' }),
  );
  const push = async (
    kind: string,
    key: string,
    data: object | null,
    updatedAt = now.toISOString(),
  ) => {
    const record: SyncRecord = {
      kind,
      key,
      updatedAt,
      by: phone.deviceId,
      ...(data ? { data } : { deleted: true }),
    };
    return ok(
      await service.sync(phone.token, { v: 1, cursor: 0, push: [record] }),
    );
  };
  await push('job', 'a', { co: 'Northwind' });
  await push('diary', 'd', { t: 'private' });
  const claude = ok(
    await service.createConnector(
      phone.token,
      { v: 1, name: 'Claude', timeZone: options.timeZone },
      ADDRESS,
    ),
  );
  return {
    service,
    phone,
    claude,
    push,
    open: async () => opened(await service.openConnector(claude.key)),
    pull: async () =>
      ok(await service.sync(phone.token, { v: 1, cursor: 0, push: [] })).pull,
    tick: (ms: number) => (now = new Date(now.getTime() + ms)),
  };
}

describe('an assistant’s key', () => {
  it('is given by a linked device, for six months, and listed with the devices', async () => {
    const { service, phone, claude } = await setup();
    expect(claude).toMatchObject({
      address: ADDRESS,
      expiresAt: '2027-05-25T10:00:00.000Z',
    });
    expect(claude.key).toMatch(/^c1\./);
    const { devices } = ok(await service.devices(phone.token));
    expect(devices.map((d) => [d.name, d.current, d.keyUntil])).toEqual([
      ['Phone', true, undefined],
      ['Claude', false, '2027-05-25T10:00:00.000Z'],
    ]);
  });

  it('is only for apps that name what it may reach', async () => {
    const { service } = await setup();
    const other = ok(
      await service.createSpace({ v: 1, app: 'closed', deviceName: 'Phone' }),
    );
    const refused = await service.createConnector(
      other.token,
      { v: 1, name: 'Claude' },
      ADDRESS,
    );
    expect(refused.status).toBe(400);
    expect(
      (await service.createConnector(null, { v: 1, name: 'Claude' }, ADDRESS))
        .status,
    ).toBe(401);
    expect(
      (await service.createConnector(other.token, { v: 1, name: '' }, ADDRESS))
        .status,
    ).toBe(400);
  });

  it('opens none of the routes a device’s token does', async () => {
    const { service, claude, phone } = await setup();
    const { key } = claude;
    const answers = [
      await service.sync(key, { v: 1, cursor: 0, push: [] }),
      await service.devices(key),
      await service.startPairing(key),
      await service.createConnector(key, { v: 1, name: 'Me too' }, ADDRESS),
      await service.revoke(key, phone.deviceId),
      await service.deleteSpace(key),
    ];
    expect(answers.map((a) => a.status)).toEqual(Array(6).fill(401));
    expect(ok(await service.devices(phone.token)).devices).toHaveLength(2);
  });

  it('can’t be made from a device’s token, nor a token from it', async () => {
    const { service, phone, claude } = await setup();
    for (const forged of [
      phone.token,
      phone.token.replace(/^s1/, 'c1'),
      'c1.nonsense',
      null,
    ]) {
      expect(await service.openConnector(forged)).toMatchObject({
        status: 401,
      });
    }
    expect(
      (await service.devices(claude.key.replace(/^c1/, 's1'))).status,
    ).toBe(401);
    // Even one signed for the wrong row: a device's id, or a key's.
    const expiresAt = new Date('2027-01-01T00:00:00.000Z');
    const { spaceId } = phone;
    expect(
      await service.openConnector(
        await signConnectorKey(SECRET, {
          spaceId,
          deviceId: phone.deviceId,
          expiresAt,
        }),
      ),
    ).toMatchObject({ status: 401 });
    expect(
      (
        await service.devices(
          await signSyncToken(SECRET, {
            spaceId,
            deviceId: claude.deviceId,
            expiresAt,
          }),
        )
      ).status,
    ).toBe(401);
  });

  it('stops at once when removed, with the space, and after six months', async () => {
    const removed = await setup();
    ok(
      await removed.service.revoke(
        removed.phone.token,
        removed.claude.deviceId,
      ),
    );
    expect(
      await removed.service.openConnector(removed.claude.key),
    ).toMatchObject({ status: 401, body: { code: 'REVOKED' } });

    const deleted = await setup();
    ok(await deleted.service.deleteSpace(deleted.phone.token));
    expect(
      await deleted.service.openConnector(deleted.claude.key),
    ).toMatchObject({ status: 401 });

    const late = await setup();
    late.tick(180 * DAY_MS - 1000);
    await late.open();
    late.tick(1000);
    expect(await late.service.openConnector(late.claude.key)).toMatchObject({
      status: 401,
      body: { code: 'UNAUTHORIZED' },
    });
  });

  it('knows its owner’s time zone, or uses UTC', async () => {
    expect(
      (await (await setup({ timeZone: 'Africa/Tunis' })).open()).timeZone,
    ).toBe('Africa/Tunis');
    expect(
      (await (await setup({ timeZone: 'Nowhere/Land' })).open()).timeZone,
    ).toBe('UTC');
    expect((await (await setup()).open()).timeZone).toBe('UTC');
  });

  it('notes its first use at once, then every ten minutes', async () => {
    const { service, phone, open, tick } = await setup();
    const seen = async () =>
      ok(await service.devices(phone.token)).devices[1].lastSeenAt;
    tick(1000);
    await open();
    expect(await seen()).toBe('2026-11-26T10:00:01.000Z');
    tick(60_000);
    await open();
    expect(await seen()).toBe('2026-11-26T10:00:01.000Z');
    tick(10 * 60_000);
    await open();
    expect(await seen()).toBe('2026-11-26T10:11:01.000Z');
  });
});

describe('what an assistant reads and writes', () => {
  it('is the kinds the app allows, and nothing else', async () => {
    const { open, push } = await setup();
    await push('job', 'gone', { co: 'Old' });
    await push('job', 'gone', null, '2026-11-26T10:00:00.001Z');
    const access = await open();
    const jobs = await access.ofKinds(['job']);
    expect(jobs.map((r) => [r.key, r.deleted ?? false, r.data])).toEqual([
      ['a', false, { co: 'Northwind' }],
      ['gone', true, undefined],
    ]);
    expect(await access.find([{ kind: 'job', key: 'a' }])).toHaveLength(1);

    await expect(access.ofKinds(['job', 'diary'])).rejects.toThrow();
    await expect(access.find([{ kind: 'diary', key: 'd' }])).rejects.toThrow();
    await expect(
      access.write([{ kind: 'diary', key: 'd', data: {} }]),
    ).rejects.toThrow();
  });

  it('reaches the devices as another device’s edit', async () => {
    const { open, pull, claude, tick } = await setup();
    tick(1000);
    const access = await open();
    await access.ofKinds(['job']);
    expect(
      await access.write([
        { kind: 'job', key: 'a', data: { co: 'Northwind Ltd' } },
        { kind: 'job', key: 'b', data: { co: 'Contoso' } },
      ]),
    ).toBeNull();
    const jobs = (await pull()).filter((r) => r.kind === 'job');
    expect(jobs.map((r) => [r.key, r.by, r.data])).toEqual([
      ['a', claude.deviceId, { co: 'Northwind Ltd' }],
      ['b', claude.deviceId, { co: 'Contoso' }],
    ]);
  });

  it('replaces a version written by a device whose clock runs ahead', async () => {
    const { open, push, pull } = await setup();
    await push('job', 'a', { co: 'Ahead' }, '2026-11-26T10:04:00.000Z');
    const access = await open();
    await access.ofKinds(['job']);
    expect(
      await access.write([{ kind: 'job', key: 'a', data: { co: 'Read' } }]),
    ).toBeNull();
    expect((await pull()).find((r) => r.key === 'a')).toMatchObject({
      updatedAt: '2026-11-26T10:04:00.001Z',
      data: { co: 'Read' },
    });
  });

  it('never writes over what it hasn’t read', async () => {
    const { open, push, pull, tick } = await setup();
    const blind = await open();
    expect(
      await blind.write([{ kind: 'job', key: 'a', data: { co: 'Blind' } }]),
    ).toBe('stale');

    const access = await open();
    await access.ofKinds(['job']);
    tick(1000);
    await push('job', 'a', { co: 'Changed meanwhile' });
    expect(
      await access.write([{ kind: 'job', key: 'a', data: { co: 'Late' } }]),
    ).toBe('stale');
    expect((await pull()).find((r) => r.key === 'a')?.data).toEqual({
      co: 'Changed meanwhile',
    });
  });

  it('keeps all it writes or none, within the app’s limits', async () => {
    const { open, pull } = await setup({ records: 3 });
    const access = await open();
    expect(
      await access.write([
        { kind: 'job', key: 'b', data: {} },
        { kind: 'job', key: 'c', data: {} },
      ]),
    ).toBe('quota');
    expect(
      await access.write([
        { kind: 'job', key: 'b', data: {} },
        { kind: 'job', key: 'c', data: { t: 'x'.repeat(300) } },
      ]),
    ).toBe('too_large');
    expect((await pull()).map((r) => r.key).sort()).toEqual(['a', 'd']);
  });
});
