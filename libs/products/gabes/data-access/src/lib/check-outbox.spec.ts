import 'fake-indexeddb/auto';
import { type CheckEvent, SAMPLE_IDS } from '@ah/products/gabes/domain';
import {
  CheckOutbox,
  IncidentOutbox,
  ScanOutbox,
  WindOutbox,
} from './check-outbox';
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

function reject(): Promise<never> {
  return Promise.reject(new Error('unused'));
}

/** A remote whose every call fails; each test overrides what it uses. */
const UNUSED: ParkRemote = {
  isDemo: true,
  today: reject,
  recordCheck: reject,
  recordWind: reject,
  saveRota: reject,
  saveChecklist: reject,
  me: reject,
  staffList: reject,
  roles: reject,
  createStaff: reject,
  resetPassword: reject,
  signIns: reject,
  iAmHere: reject,
  signOut: reject,
  notePassword: reject,
  setStaffActive: reject,
  rolePermissions: reject,
  setStaffRole: reject,
  setRolePermission: reject,
  createRole: reject,
  renameRole: reject,
  deleteRole: reject,
  activitySettings: reject,
  saveActivity: reject,
  setActivityActive: reject,
  register: reject,
  saveEquipment: reject,
  setEquipmentRetired: reject,
  recordEquipmentCheck: reject,
  savePlan: reject,
  recordInspection: reject,
  incidents: reject,
  reportIncident: reject,
  incidentPhotoUrl: reject,
  addIncidentNote: reject,
  recordQualification: reject,
  withdrawQualification: reject,
  emergencyPlan: reject,
  parkInfo: reject,
  savePrices: reject,
  saveOpeningHours: reject,
  saveParkTexts: reject,
  saveEmergencyPlan: reject,
  drills: reject,
  recordDrill: reject,
  screenings: reject,
  saveScreening: reject,
  setScreeningCancelled: reject,
  recordDoorCount: reject,
  systemHealth: reject,
  forecast: reject,
  recordRide: reject,
  rideTotals: reject,
  auditLog: reject,
  reportError: reject,
  errorReports: reject,
};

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
      ...UNUSED,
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
      ...UNUSED,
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
      ...UNUSED,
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

describe('WindOutbox', () => {
  it('keeps a gust reading on the phone with no signal, then sends it once', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const outbox = new WindOutbox(db, remote, clock);
    remote.setOnline(false);
    const reading = {
      id: 'f0000000-0000-4000-8000-000000000001',
      at: NOW.toISOString(),
      gustKmh: 33,
      by: 'demo-staff-1',
    };
    await outbox.save(reading);
    await outbox.save(reading);
    expect(await outbox.flush()).toMatchObject({ sent: 0, pending: 1 });

    remote.setOnline(true);
    expect(await outbox.flush()).toMatchObject({ sent: 1, pending: 0 });
    const wind = (await remote.today()).wind;
    expect(wind.filter((w) => w.id === reading.id)).toEqual([reading]);
  });
});

describe('DemoParkRemote.saveRota', () => {
  it('replaces the day, and refuses one person on two posts of one activity', async () => {
    const remote = new DemoParkRemote(() => NOW);
    await remote.saveRota('2026-12-01', [
      { staffId: 's1', activityId: SAMPLE_IDS.miniGolf, role: 'host' },
    ]);
    expect((await remote.today()).duties).toHaveLength(1);
    await expect(
      remote.saveRota('2026-12-01', [
        { staffId: 's1', activityId: SAMPLE_IDS.miniGolf, role: 'host' },
        { staffId: 's1', activityId: SAMPLE_IDS.miniGolf, role: 'host' },
      ]),
    ).rejects.toMatchObject({ kind: 'rejected' });
  });

  it('refuses a post to someone without its certificate, as the database does', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const rescuer = [
      {
        staffId: 's1',
        activityId: SAMPLE_IDS.zipline,
        role: 'rescuer' as const,
      },
    ];
    await expect(remote.saveRota('2026-12-01', rescuer)).rejects.toMatchObject({
      kind: 'rejected',
      message: 'not-qualified: rescuer',
    });
    const cert = {
      id: 'q-s1',
      staffId: 's1',
      kind: 'rescue' as const,
      issuedOn: '2026-01-01',
      validUntil: null,
      issuer: null,
      reference: null,
      withdrawn: false,
    };
    await remote.recordQualification(cert);
    await remote.recordQualification(cert);
    await remote.saveRota('2026-12-01', rescuer);
    expect(
      (await remote.today()).qualifications.filter((q) => q.id === 'q-s1'),
    ).toEqual([cert]);

    await remote.withdrawQualification('q-s1');
    await expect(remote.withdrawQualification('q-s1')).rejects.toMatchObject({
      kind: 'rejected',
    });
    await expect(remote.saveRota('2026-12-01', rescuer)).rejects.toMatchObject({
      kind: 'rejected',
    });
  });
});

describe('DemoParkRemote activities', () => {
  it('adds, changes and archives an activity, and the day follows', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const made = await remote.saveActivity({
      id: null,
      kind: 'archery',
      name: { ar: 'رماية', fr: 'Tir', en: 'Range two' },
      requiredCrew: ['instructor'],
      windSensitive: true,
      windLimitKmh: null,
    });
    expect((await remote.today()).activities.map((a) => a.id)).toContain(
      made.id,
    );

    await remote.saveActivity({ ...made, windLimitKmh: 20 });
    expect(
      (await remote.today()).activities.find((a) => a.id === made.id)
        ?.windLimitKmh,
    ).toBe(20);

    await remote.setActivityActive(made.id, false);
    expect((await remote.today()).activities.map((a) => a.id)).not.toContain(
      made.id,
    );
    expect(
      (await remote.activitySettings()).find((a) => a.id === made.id)?.active,
    ).toBe(false);
  });
});

describe('IncidentOutbox', () => {
  it('keeps a report and its photos on the phone with no signal, then sends them', async () => {
    const remote = new DemoParkRemote(() => NOW);
    const outbox = new IncidentOutbox(db, remote, clock);
    remote.setOnline(false);
    const id = 'f5000000-0000-4000-8000-000000000001';
    const path = `${id}/f6000000-0000-4000-8000-000000000001.jpg`;
    const report = {
      id,
      incident: {
        id,
        kind: 'injury' as const,
        activityId: SAMPLE_IDS.zipline,
        occurredAt: NOW.toISOString(),
        description: 'Grazed hand at the landing',
        personInvolved: null,
        firstAid: 'Dressed',
        emergencyCalled: false,
        photos: [path],
        by: 'demo-staff-1',
      },
      photos: [
        { path, bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer },
      ],
    };
    await outbox.save(report);
    expect(await outbox.flush()).toMatchObject({ sent: 0, pending: 1 });
    const kept = (await outbox.waiting())[0];
    expect(new Uint8Array(kept?.photos[0]?.bytes as ArrayBuffer)).toEqual(
      new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
    );

    remote.setOnline(true);
    expect(await outbox.flush()).toMatchObject({ sent: 1, pending: 0 });
    expect((await remote.incidents()).incidents.map((i) => i.id)).toEqual([id]);
    expect(await remote.incidentPhotoUrl(path)).toBe(
      'data:image/jpeg;base64,/9j/2Q==',
    );
  });
});

describe('ScanOutbox (ADR-0045)', () => {
  it('keeps the gate’s scans after sending them, by night', async () => {
    const db = new ParkDatabase(`gate-${Math.random()}`);
    const sent: string[] = [];
    const box = new ScanOutbox(db, async (s) => {
      sent.push(s.id);
      return 'admitted';
    });
    const scan = (id: string, screeningId: string) => ({
      id,
      screeningId,
      code: 'DEMG7TQ2',
      at: NOW.toISOString(),
      device: 'gate-1',
      collectedMillimes: 0,
    });
    await box.save(scan('a', 'night-1'));
    await box.save(scan('b', 'night-2'));
    expect(await box.flush()).toMatchObject({ sent: 2, pending: 0 });
    expect(sent).toEqual(['a', 'b']);
    const kept = await box.ofNight('night-1');
    expect(kept.map((r) => [r.id, r.status])).toEqual([['a', 'sent']]);
    db.close();
  });
});
