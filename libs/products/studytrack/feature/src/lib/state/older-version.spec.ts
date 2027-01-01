import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  SYNC_TRANSPORT,
  SyncEngine,
  type SyncReply,
  type SyncTransport,
  syncStateKey,
  writeSyncState,
} from '@ah/platform/sync';
import {
  blankState,
  newerParts,
  partId,
  replanAt,
  START,
  STUDY_SYNC,
  type TrackState,
} from '@ah/products/studytrack/domain';
import type { SyncJoined, SyncRecord } from '@ah/shared/sync';
import { InMemorySyncRepository, SyncService } from '@ah/shared/sync-server';
import { webcrypto } from 'node:crypto';
import { provideStudySync } from '../sync/study-sync';
import {
  KEEP_KEY,
  MISSED_KEY,
  OLD_KEEP_KEY,
  STAMPS_KEY,
  STATE_KEY,
  StudyLocal,
  TEXTS_KEY,
} from './study-local';
import { StudyStore } from './study-store';

// jsdom's crypto has no `subtle`; the server in this process signs with it.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

/** A tracker with everything a version from before ADR-0059 can't hold. */
function full(): TrackState {
  const state = blankState();
  state.logs = [
    { id: 'old', d: '2026-12-29', s: 3, h: 1, n: '', at: 1 },
    { id: 'new', d: '2026-12-30', s: 36, h: 2, n: '"plan":2', at: 2 },
    { id: 'own', d: '2026-12-31', s: 100007, h: 1, n: '', at: 3 },
  ];
  state.done = { 3: '2026-12-30', 36: '2026-12-31' };
  state.est = { 36: 20 };
  state.ms = { 47: '2026-12-31' };
  state.can = { '36-0': '2026-12-30' };
  state.park = { 17: 1 };
  state.pos = { 21: { f: 10005, o: 0 }, 100007: { f: 2, o: 3 } };
  state.own = { 100007: { name: 'Kafka', h: 12 } };
  state.ph = { 10005: { name: 'AI quality', o: 3.5 }, 1: { name: 'Basics' } };
  state.ck = { c1: { f: 10005, t: 'Show the report', d: '2027-01-02' } };
  state.off = { '1-2': 1 };
  state.hab = { 4: { noai: true, french: true } };
  state.set = { ...state.set, wh: 18, same: true };
  state.re = replanAt(state, START + 24, 18);
  const app = { d: '2027-01-01', role: '', ch: 'site', iv: false } as const;
  state.apps = [
    { ...app, id: 'sent', co: 'Acme', st: 'applied' },
    { ...app, id: 'made', co: 'Globex', st: 'ready' },
  ];
  state.jobs = { made: { nx: '2027-01-09', cv: 'cv.pdf' } };
  state.jt = { 'made:letter': 'Dear team' };
  return state;
}

/** The tracker as it's stored: the texts have a place of their own. */
function kept({ jt, ...state }: TrackState): Omit<TrackState, 'jt'> {
  expect(stored(TEXTS_KEY)).toEqual(jt);
  return state;
}

const stored = <T>(key: string): T =>
  JSON.parse(localStorage.getItem(key) ?? 'null') as T;

/**
 * What the version just before ADR-0076 does: it knows four phases, and
 * keeps aside what it knows of, in its own place.
 */
function beforePhases(value: TrackState) {
  const { ph, ck, off, ...state } = structuredClone(value);
  void [ph, ck, off];
  for (const [n, place] of Object.entries(state.pos))
    if (place.f > 4) delete state.pos[n];
  if (state.re) delete state.re.x;
  localStorage.setItem(
    OLD_KEEP_KEY,
    JSON.stringify(
      newerParts({ ...blankState(), ...state }).filter(
        (part) => part.kind !== 'skill-place' || part.key in state.pos,
      ),
    ),
  );
  return { ...state, ver: 4 };
}

/** What the version just before ADR-0075 does: it knows the plan's skills. */
function beforeEditing(value: TrackState) {
  const { pos, own, ...state } = beforePhases(value);
  void [pos, own];
  state.logs = state.logs.filter((l) => l.s <= 42);
  return { ...state, ver: 3 };
}

/** What the version just before ADR-0063 does: it reads them all as sent. */
function beforeFollowUp(value: TrackState) {
  const { jobs, ver, ...state } = beforeEditing(value);
  void [jobs, ver];
  for (const app of state.apps) {
    if (app.st === 'ready' || app.st === 'replied') app.st = 'applied';
  }
  return state;
}

/** What a version from before ADR-0059 does: it drops much more. */
function asOlder(value: TrackState): Record<string, unknown> {
  const { can, park, plan, ...state } = beforeFollowUp(value);
  void [can, park, plan];
  delete state.set.same;
  if (state.re) delete state.re.v;
  state.logs = state.logs.filter((l) => l.s <= 35);
  const known = <T>(map: Record<string, T>) =>
    Object.fromEntries(Object.entries(map).filter(([n]) => Number(n) <= 35));
  state.done = known(state.done);
  state.est = known(state.est);
  for (const week of Object.values(state.hab)) delete week.french;
  return state;
}

/** An old tab saves the tracker it reads, with `change` made to it. */
function olderSaves(
  change: (state: ReturnType<typeof asOlder>) => string[] = () => [],
): void {
  const state = asOlder(stored<TrackState>(STATE_KEY));
  const stamps = stored<Record<string, string>>(STAMPS_KEY) ?? {};
  for (const id of change(state)) stamps[id] = '2027-01-05T10:00:00.000Z';
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
  localStorage.setItem(STAMPS_KEY, JSON.stringify(stamps));
}

const local = () => TestBed.inject(StudyLocal);
const at = new Date('2027-01-01T10:00:00Z');

beforeEach(() => localStorage.clear());

describe('an older version saving the tracker', () => {
  it('loses nothing this one had saved', () => {
    const state = full();
    local().save(blankState(), state, at);
    olderSaves();
    expect(stored<TrackState>(STATE_KEY).logs).toHaveLength(1);
    expect(local().load()).toEqual(state);
  });

  it('keeps what was changed in it', () => {
    local().save(blankState(), full(), at);
    olderSaves((state) => {
      (state['logs'] as unknown[]).push({
        id: 'later',
        d: '2027-01-05',
        s: 14,
        h: 3,
        n: '',
        at: 3,
      });
      (state['set'] as TrackState['set']).wh = 30;
      state['re'] = null;
      return [partId({ kind: 'settings', key: 'me' })];
    });
    // Going back to the plan's own dates there takes the record away.
    const stamps = stored<Record<string, string>>(STAMPS_KEY);
    delete stamps[partId({ kind: 'replan', key: 'me' })];
    localStorage.setItem(STAMPS_KEY, JSON.stringify(stamps));

    const state = local().load();
    expect(state.logs.map((l) => l.id).sort()).toEqual([
      'later',
      'new',
      'old',
      'own',
    ]);
    expect(state.set).toMatchObject({ wh: 30 });
    expect(state.set.same).toBeUndefined();
    expect(state.re).toBeNull();
    expect(state.can).toEqual({ '36-0': '2026-12-30' });
  });

  it('is repaired at the next start, once', () => {
    const state = full();
    local().save(blankState(), state, at);
    expect(local().mend()).toBe(false);
    olderSaves();
    expect(local().mend()).toBe(true);
    expect(stored<TrackState>(STATE_KEY)).toEqual(kept(state));
    expect(localStorage.getItem(MISSED_KEY)).toBeNull();
    expect(local().mend()).toBe(false);
  });

  it('is still known at the next start when this one saved after it', () => {
    local().save(blankState(), full(), at);
    olderSaves();
    const before = local().load();
    const after = structuredClone(before);
    after.can['36-1'] = '2027-01-06';
    local().save(before, after);
    expect(stored<TrackState>(STATE_KEY)).toEqual(kept(after));
    expect(local().mend()).toBe(true);
    expect(local().mend()).toBe(false);
  });

  it('loses no follow-up when it is the one just before (ADR-0063)', () => {
    const state = full();
    local().save(blankState(), state, at);
    localStorage.setItem(
      STATE_KEY,
      JSON.stringify(beforeFollowUp(stored<TrackState>(STATE_KEY))),
    );
    expect(local().load()).toEqual(state);
    expect(local().mend()).toBe(true);
    expect(stored<TrackState>(STATE_KEY)).toEqual(kept(state));
  });

  it('loses no change to the plan when it is the one just before (ADR-0075)', () => {
    const state = full();
    local().save(blankState(), state, at);
    const older = beforeEditing(stored<TrackState>(STATE_KEY));
    expect(older.logs).toHaveLength(2);
    localStorage.setItem(STATE_KEY, JSON.stringify(older));
    expect(local().load()).toEqual(state);
    expect(local().mend()).toBe(true);
    expect(stored<TrackState>(STATE_KEY)).toEqual(kept(state));
  });

  it('loses no change to the phases when it is the one just before (ADR-0076)', () => {
    const state = full();
    expect(state.re?.x).toHaveLength(5);
    local().save(blankState(), state, at);
    const older = beforePhases(stored<TrackState>(STATE_KEY));
    expect(older.pos).not.toHaveProperty('21');
    localStorage.setItem(STATE_KEY, JSON.stringify(older));
    expect(local().load()).toEqual(state);
    expect(local().mend()).toBe(true);
    expect(stored<TrackState>(STATE_KEY)).toEqual(kept(state));
  });

  it('is read from where the one before kept it, the first time', () => {
    const state = full();
    local().save(blankState(), state, at);
    localStorage.removeItem(KEEP_KEY);
    olderSaves();
    localStorage.setItem(
      OLD_KEEP_KEY,
      JSON.stringify(
        newerParts(state).map((part) => ({ ...part, at: at.toISOString() })),
      ),
    );
    expect(local().load()).toEqual(state);
  });

  it('is not suspected of a new or an empty tracker', () => {
    expect(local().mend()).toBe(false);
    expect(local().load()).toEqual(blankState());
    localStorage.setItem(KEEP_KEY, '"broken"');
    local().save(blankState(), full(), at);
    localStorage.setItem(KEEP_KEY, '"broken"');
    olderSaves();
    expect(local().load().logs).toHaveLength(1);
  });
});

describe('records an older version pulled and dropped', () => {
  const injectors: EnvironmentInjector[] = [];
  afterEach(() => {
    for (const injector of injectors.splice(0)) injector.destroy();
  });

  /** This app starting on this device, linked to `service`. */
  function start(service: SyncService): {
    engine: SyncEngine;
    store: StudyStore;
    cursors: number[];
  } {
    const cursors: number[] = [];
    const transport: SyncTransport = {
      async call<T>(
        _method: string,
        _path: string,
        options: { token?: string; body?: unknown } = {},
      ): Promise<SyncReply<T>> {
        cursors.push((options.body as { cursor: number }).cursor);
        const outcome = await service.sync(options.token ?? null, options.body);
        return outcome.body as SyncReply<T>;
      },
    };
    const injector = createEnvironmentInjector(
      [provideStudySync(), { provide: SYNC_TRANSPORT, useValue: transport }],
      TestBed.inject(EnvironmentInjector),
    );
    injectors.push(injector);
    return {
      engine: injector.get(SyncEngine),
      store: TestBed.inject(StudyStore),
      cursors,
    };
  }

  it('come back at the next start', async () => {
    const service = new SyncService({
      repository: new InMemorySyncRepository(),
      secret: 'k'.repeat(40),
      specs: [STUDY_SYNC],
      now: () => new Date('2027-01-06T10:00:00Z'),
    });
    const joined = async (outcome: Promise<{ body: unknown }>) =>
      (await outcome).body as SyncJoined;
    const phone = await joined(
      service.createSpace({ v: 1, app: STUDY_SYNC.app, deviceName: 'Phone' }),
    );
    const pairing = (await service.startPairing(phone.token)).body as {
      code: string;
    };
    const laptop = await joined(
      service.claim({
        v: 1,
        app: STUDY_SYNC.app,
        code: pairing.code,
        deviceName: 'Laptop',
      }),
    );
    // The phone, already updated, ticks a skill and logs hours on it.
    const record = (kind: string, key: string, data: object): SyncRecord => ({
      kind,
      key,
      data,
      updatedAt: '2027-01-02T10:00:00.000Z',
      by: phone.deviceId,
    });
    const pushed = await service.sync(phone.token, {
      v: 1,
      cursor: 0,
      push: [
        record('can-do', '36-2', { d: '2027-01-02' }),
        record('log', 'far', { d: '2027-01-02', s: 36, h: 1, n: '', at: 5 }),
        // And changes the plan there (ADR-0075).
        record('skill-place', '7', { f: 3, o: 9 }),
        record('own-skill', '100008', { name: 'Terraform', h: 8 }),
      ],
    });
    const { cursor } = pushed.body as { cursor: number };
    expect(pushed.body).toMatchObject({ ok: true, rejected: [] });

    // The laptop had pulled both in the old version, which dropped them.
    local().save(blankState(), full(), at);
    olderSaves();
    writeSyncState(syncStateKey(STUDY_SYNC.app), {
      spaceId: laptop.spaceId,
      deviceId: laptop.deviceId,
      token: laptop.token,
      cursor,
      lastSyncAt: null,
    });

    const { engine, store, cursors } = start(service);
    await engine.syncNow();
    expect(cursors[0]).toBe(0);
    expect(store.state().can).toEqual({
      '36-0': '2026-12-30',
      '36-2': '2027-01-02',
    });
    expect(store.state().logs.map((l) => l.id)).toContain('far');
    expect(store.state().pos).toMatchObject({ 7: { f: 3, o: 9 } });
    expect(store.state().own).toEqual({
      100007: { name: 'Kafka', h: 12 },
      100008: { name: 'Terraform', h: 8 },
    });

    // The next start goes on from where it was.
    const again = start(service);
    await again.engine.syncNow();
    expect(again.cursors[0]).toBeGreaterThan(0);
  });

  it("don't undo an edit made here since", async () => {
    const before = full();
    local().save(blankState(), before, at);
    const after = structuredClone(before);
    after.can['36-0'] = '2027-01-03';
    local().save(before, after, new Date('2027-01-03T10:00:00Z'));
    await local().apply([
      {
        kind: 'can-do',
        key: '36-0',
        updatedAt: '2027-01-02T10:00:00.000Z',
        by: '22222222-2222-4222-8222-222222222222',
        seq: 4,
        deleted: true,
      },
    ]);
    expect(local().load().can).toEqual({ '36-0': '2027-01-03' });
  });
});
