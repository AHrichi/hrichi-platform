import { TestBed } from '@angular/core/testing';
import { syncStateKey, writeSyncState } from '@ah/platform/sync';
import {
  blankState,
  FLUENT_CORE,
  isoDay,
  jobTextKey,
  partId,
  START,
  STUDY_SYNC,
  type TrackState,
} from '@ah/products/studytrack/domain';
import { StudyActions } from './study-actions';
import {
  NEVER,
  OUTBOX_KEY,
  STAMPS_KEY,
  STATE_KEY,
  StudyLocal,
} from './study-local';
import { StudyStore } from './study-store';

const DEVICE = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

function syncOn(): void {
  writeSyncState(syncStateKey(STUDY_SYNC.app), {
    spaceId: '33333333-3333-4333-8333-333333333333',
    deviceId: DEVICE,
    token: 's1.token',
    cursor: 0,
    lastSyncAt: null,
  });
}

function stored<T>(key: string): T {
  return JSON.parse(localStorage.getItem(key) ?? 'null') as T;
}

function withLog(state: TrackState, id: string, h = 2): TrackState {
  const next = structuredClone(state);
  next.logs.push({ id, d: '2026-12-08', s: 1, h, n: '', at: 1 });
  return next;
}

beforeEach(() => localStorage.clear());

describe('StudyLocal', () => {
  const local = () => TestBed.inject(StudyLocal);

  it('saves the tracker and when each record changed, with no outbox while sync is off', async () => {
    const after = withLog(blankState(), 'a');
    expect(
      local().save(blankState(), after, new Date('2026-12-08T10:00:00Z')),
    ).toBe(true);
    expect(
      local()
        .load()
        .logs.map((l) => l.id),
    ).toEqual(['a']);
    expect(stored<Record<string, string>>(STAMPS_KEY)).toEqual({
      [partId({ kind: 'log', key: 'a' })]: '2026-12-08T10:00:00.000Z',
    });
    expect(await local().outbox()).toEqual([]);
  });

  it('queues changes and deletions while sync is on', async () => {
    syncOn();
    const one = withLog(blankState(), 'a');
    local().save(blankState(), one, new Date('2026-12-08T10:00:00Z'));
    local().save(one, blankState(), new Date('2026-12-08T10:05:00Z'));
    const outbox = await local().outbox();
    expect(outbox).toEqual([
      {
        kind: 'log',
        key: 'a',
        updatedAt: '2026-12-08T10:05:00.000Z',
        by: DEVICE,
        deleted: true,
      },
    ]);
  });

  it('takes a record off the outbox only if it was not edited again', async () => {
    syncOn();
    const one = withLog(blankState(), 'a');
    local().save(blankState(), one, new Date('2026-12-08T10:00:00Z'));
    const sent = await local().outbox();
    local().save(
      one,
      withLog(blankState(), 'a', 3),
      new Date('2026-12-08T10:01:00Z'),
    );
    await local().acknowledge(sent);
    expect((await local().outbox()).map((r) => r.updatedAt)).toEqual([
      '2026-12-08T10:01:00.000Z',
    ]);
    await local().acknowledge(await local().outbox());
    expect(await local().outbox()).toEqual([]);
  });

  it("saves other devices' records with their times", async () => {
    await local().apply([
      {
        kind: 'log',
        key: 'b',
        updatedAt: '2026-12-08T09:00:00.000Z',
        by: OTHER,
        seq: 1,
        data: { d: '2026-12-08', s: 2, h: 1.5, n: 'from the phone', at: 2 },
      },
      {
        kind: 'settings',
        key: 'me',
        updatedAt: '2026-12-08T09:00:00.000Z',
        by: OTHER,
        seq: 2,
        data: { wh: 20, days: [1, 1, 1, 1, 1, 1, 0], mode: 'plan', refm: 2 },
      },
    ]);
    const state = local().load();
    expect(state.logs[0]).toMatchObject({ id: 'b', s: 2, n: 'from the phone' });
    expect(state.set.wh).toBe(20);
    expect(
      stored<Record<string, string>>(STAMPS_KEY)[
        partId({ kind: 'log', key: 'b' })
      ],
    ).toBe('2026-12-08T09:00:00.000Z');
  });

  it('queues everything on joining a space, untouched records as never edited', async () => {
    local().save(
      blankState(),
      withLog(blankState(), 'a'),
      new Date('2026-12-08T10:00:00Z'),
    );
    await local().queueAll(DEVICE);
    const outbox = await local().outbox();
    expect(outbox.map((r) => [r.kind, r.updatedAt])).toEqual([
      ['settings', NEVER],
      ['log', '2026-12-08T10:00:00.000Z'],
    ]);
    await local().clearOutbox();
    expect(localStorage.getItem(OUTBOX_KEY)).toBeNull();
  });
});

describe('StudyStore and StudyActions', () => {
  const setup = (today = START + 1) => {
    const store = TestBed.inject(StudyStore);
    store.today.set(today);
    return { store, actions: TestBed.inject(StudyActions) };
  };

  it('logs a session, records the projected end, and undoes it', () => {
    const { store, actions } = setup();
    expect(
      actions.logSession({
        skill: 1,
        hours: 2,
        day: '',
        note: ' Ch 1 ',
        finishes: false,
      }),
    ).toBe(true);
    const state = store.state();
    expect(state.logs[0]).toMatchObject({
      s: 1,
      h: 2,
      n: 'Ch 1',
      d: isoDay(START + 1),
    });
    expect(Object.keys(state.hist)).toEqual([isoDay(START + 1)]);
    expect(store.toast()?.text).toBe('Logged 2 h on #1');
    expect(stored<TrackState>(STATE_KEY).logs).toHaveLength(1);

    store.undo();
    expect(store.state().logs).toEqual([]);
    expect(store.toast()).toBeNull();
  });

  it("refuses hours that aren't a number above zero", () => {
    const { store, actions } = setup();
    expect(
      actions.logSession({
        skill: 1,
        hours: 0,
        day: '',
        note: '',
        finishes: false,
      }),
    ).toBe(false);
    expect(store.state().logs).toEqual([]);
    expect(store.toast()?.text).toBe('Enter the hours you studied');
  });

  it('keeps Fluent Python in step with its chapters', () => {
    const { store, actions } = setup();
    actions.setChapter(1, true);
    expect(store.state().res['fluent']).toBe('doing');
    for (const c of FLUENT_CORE) actions.setChapter(c.n, true);
    expect(store.state().res['fluent']).toBe('done');
    for (const c of FLUENT_CORE) actions.setChapter(c.n, false);
    expect(store.state().res['fluent']).toBeUndefined();
  });

  it('leaves review cards for finished skills and chapters read, and takes back unreviewed ones', () => {
    const { store, actions } = setup();
    const ids = () => store.state().cards.map((c) => c.id);
    actions.toggleDone(3);
    expect(ids()).toEqual(['rv3']);
    expect(store.state().cards[0].due).toBe(isoDay(store.today() + 1));
    expect(store.toast()?.text).toContain('a review card is due tomorrow');
    // Done twice (another device, a restore): still one card.
    actions.toggleDone(3);
    expect(ids()).toEqual([]);
    actions.toggleDone(3);
    actions.reviewCard('rv3', 3, true);
    expect(store.state().cards[0]).toMatchObject({ n: 1, ok: 1, bad: 0 });
    // Reviewed once, reopening the skill keeps the card.
    actions.toggleDone(3);
    expect(ids()).toEqual(['rv3']);

    const first = FLUENT_CORE[0];
    actions.setChapter(first.n, true);
    expect(ids()).toContain(`fp${first.n}`);
    actions.setChapter(first.n, false);
    expect(ids()).not.toContain(`fp${first.n}`);
  });

  it('adds, edits and deletes cards, with undo for the deletion', () => {
    const { store, actions } = setup();
    expect(actions.addCard(1, '   ', 'x')).toBe(false);
    expect(actions.addCard(1, 'What does __slots__ save?', 'Memory')).toBe(
      true,
    );
    const id = store.state().cards[0].id;
    expect(actions.editCard(id, '', 'x')).toBe(false);
    expect(
      actions.editCard(id, 'What does __slots__ do?', 'Fixed fields'),
    ).toBe(true);
    expect(store.state().cards[0]).toMatchObject({
      q: 'What does __slots__ do?',
      a: 'Fixed fields',
    });
    actions.deleteCard(id);
    expect(store.state().cards).toEqual([]);
    store.undo();
    expect(store.state().cards.map((c) => c.id)).toEqual([id]);
  });

  it('shows a letter that another tab pulled, and never saves its older copy over it', async () => {
    const store = TestBed.inject(StudyStore);
    const actions = TestBed.inject(StudyActions);
    const id = actions.addApplication({
      day: '2026-12-08',
      company: 'Acme',
      role: '',
      channel: 'site',
      status: 'ready',
    }) as string;
    actions.setJobText(id, 'letter', 'First draft');

    // Another tab syncs, and only the letter comes. As in a browser, this
    // tab hears of the keys whose value changed, and of no other.
    const before = { ...localStorage };
    await new StudyLocal().apply([
      {
        kind: 'job-text',
        key: jobTextKey(id, 'letter'),
        data: { t: 'Second draft' },
        updatedAt: '2099-01-01T00:00:00.000Z',
        by: OTHER,
        seq: 1,
      },
    ]);
    for (const key of Object.keys(localStorage)) {
      if (localStorage.getItem(key) !== before[key]) {
        window.dispatchEvent(new StorageEvent('storage', { key }));
      }
    }
    expect(store.state().jt[jobTextKey(id, 'letter')]).toBe('Second draft');

    actions.setJobText(id, 'notes', 'Written here');
    expect(new StudyLocal().load().jt).toEqual({
      [jobTextKey(id, 'letter')]: 'Second draft',
      [jobTextKey(id, 'notes')]: 'Written here',
    });
  });

  it('keeps one study day at least', () => {
    const { store, actions } = setup();
    for (const i of [1, 2, 3, 4])
      expect(actions.setStudyDay(i, false)).toBe(true);
    expect(actions.setStudyDay(0, false)).toBe(false);
    expect(store.state().set.days).toEqual([1, 0, 0, 0, 0, 0, 0]);
  });

  it('moves open to-dos to today', () => {
    const { store, actions } = setup(START + 2);
    store.commit((s) => {
      s.tasks[isoDay(START)] = [
        { id: 'x', t: 'Done one', x: true },
        { id: 'y', t: 'Open one', x: false },
      ];
    });
    actions.carryTasks(isoDay(START));
    expect(store.state().tasks[isoDay(START)].map((t) => t.id)).toEqual(['x']);
    expect(store.state().tasks[isoDay(START + 2)].map((t) => t.id)).toEqual([
      'y',
    ]);
  });

  it("restores a backup, refuses text that isn't one, and erases with undo", () => {
    const { store, actions } = setup();
    expect(actions.restore('{"nope":true}')).toBe(false);
    const backup = withLog(blankState(), 'kept');
    expect(actions.restore(JSON.stringify(backup))).toBe(true);
    expect(store.state().logs.map((l) => l.id)).toEqual(['kept']);
    actions.erase();
    expect(store.state().logs).toEqual([]);
    store.undo();
    expect(store.state().logs.map((l) => l.id)).toEqual(['kept']);
  });

  it('adds only https materials and removes them with their status', () => {
    const { store, actions } = setup();
    expect(
      actions.addMaterial({
        skill: 3,
        title: 'x',
        url: 'http://insecure',
        type: 'yt',
      }),
    ).toBe(false);
    expect(
      actions.addMaterial({
        skill: 3,
        title: 'Indexes',
        url: 'https://example.com',
        type: 'yt',
      }),
    ).toBe(true);
    const id = store.state().myres[0].id;
    actions.setMaterial(id, 'doing');
    actions.setPage(id, 12);
    expect(store.state().pl[id]).toBe(12);
    actions.removeMaterial(id);
    expect(store.state().myres).toEqual([]);
    expect(store.state().res[id]).toBeUndefined();
    expect(store.state().pl[id]).toBeUndefined();
  });

  it('keeps the page a PDF is open at, and forgets page 1', () => {
    const { store, actions } = setup();
    actions.setPage('fluent', 40);
    expect(store.state().pl).toEqual({ fluent: 40 });
    actions.setPage('fluent', 0);
    actions.setPage('bad id!', 3);
    expect(store.state().pl).toEqual({ fluent: 40 });
    actions.setPage('fluent', 1);
    expect(store.state().pl).toEqual({});
  });
});
