import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ALL_PERMISSIONS, loginOf, parkDay } from '@ah/products/gabes/domain';
import { RemoteError } from '../remote-error';
import { classifyFailure } from './postgrest';
import { SupabaseParkRemote } from './supabase-park-remote';

describe('classifyFailure', () => {
  it.each([
    ['no network', 0, 'TypeError: Failed to fetch', undefined, 'offline'],
    ['the service worker’s empty 504', 504, '', undefined, 'offline'],
    ['expired session', 401, 'JWT expired', 'PGRST301', 'auth'],
    [
      'row-level security',
      403,
      'violates row-level security',
      '42501',
      'rejected',
    ],
    ['a guard’s exception', 400, 'The last active member', 'P0001', 'rejected'],
    ['a duplicate post', 409, 'duplicate key value', '23505', 'rejected'],
    ['a busy server', 503, 'unavailable', undefined, 'server'],
  ])('%s is %s', (_name, status, message, code, kind) => {
    expect(
      classifyFailure({
        status,
        error: { message, ...(code ? { code } : {}) },
      }),
    ).toBe(kind);
  });
});

/**
 * Against a running local stack (`supabase start`, see the schema README):
 *
 *   GABES_SUPABASE_URL=http://127.0.0.1:54331 \
 *   GABES_SUPABASE_ANON_KEY=<publishable key> \
 *   GABES_SUPABASE_SERVICE_KEY=<secret key> \
 *   pnpm nx test product-gabes-data-access
 *
 * Skipped otherwise, so CI needs no Docker. It writes made-up people and
 * events under a fresh suffix each run; `db reset` clears them.
 */
const url = process.env['GABES_SUPABASE_URL'];
const anonKey = process.env['GABES_SUPABASE_ANON_KEY'] ?? '';
const serviceKey = process.env['GABES_SUPABASE_SERVICE_KEY'] ?? '';
const ZIPLINE = 'd0000000-0000-4000-8000-000000000001';

function client(): SupabaseClient {
  return createClient(url as string, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signedIn(name: string, password: string) {
  const c = client();
  const { error } = await c.auth.signInWithPassword({
    email: loginOf(name),
    password,
  });
  if (error) throw error;
  return new SupabaseParkRemote(async () => c);
}

describe.skipIf(!url)('SupabaseParkRemote on a local stack', () => {
  const run = Date.now().toString(36);
  const ownerName = `owner-${run}`;
  const ownerPassword = `owner-pass-${run}`;
  let owner: SupabaseParkRemote;

  beforeAll(async () => {
    const admin = createClient(url as string, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await admin.auth.admin.createUser({
      email: loginOf(ownerName),
      password: ownerPassword,
      email_confirm: true,
    });
    if (error || !data.user) throw error;
    const { error: staffError } = await admin.from('staff').insert({
      user_id: data.user.id,
      full_name: 'Test owner',
      role_id: 'owner',
      sign_in_name: ownerName,
    });
    if (staffError) throw staffError;
    owner = await signedIn(ownerName, ownerPassword);
  });

  it('knows the owner and reads the park', async () => {
    const me = await owner.me();
    expect(me?.roleId).toBe('owner');
    expect([...(me?.permissions ?? [])].sort()).toEqual(
      [...ALL_PERMISSIONS].sort(),
    );

    const day = await owner.today();
    expect(day.activities.map((a) => a.kind)).toEqual([
      'zipline',
      'climbing',
      'archery',
      'mini-golf',
      'cinema',
    ]);
    expect(day.activities[0]?.windLimitKmh).toBe(30);
    expect(day.checklists).toHaveLength(17);
  });

  it('makes an account with a one-time password, through the Edge Function', async () => {
    const name = `op-${run}`;
    const made = await owner.createStaff({
      fullName: 'Test operator',
      signInName: name,
      roleId: 'operator',
    });
    expect(made.signInName).toBe(name);
    expect(made.temporaryPassword).toMatch(/^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/);

    await expect(
      owner.createStaff({
        fullName: 'Again',
        signInName: name,
        roleId: 'operator',
      }),
    ).rejects.toMatchObject({ kind: 'rejected', message: 'name-taken' });

    const operator = await signedIn(name, made.temporaryPassword);
    expect((await operator.me())?.permissions).toEqual([
      'checks.record',
      'wind.record',
    ]);

    // Checks and readings: once each, however often they're sent.
    const check = {
      id: crypto.randomUUID(),
      activityId: ZIPLINE,
      kind: 'opening' as const,
      passed: true,
      at: new Date().toISOString(),
      by: made.staffId,
      answers: [{ itemId: 'x', text: { ar: 'أ', fr: 'A', en: 'A' }, ok: true }],
    };
    await operator.recordCheck(check);
    await operator.recordCheck(check);
    const wind = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      gustKmh: 12.5,
      by: made.staffId,
    };
    await operator.recordWind(wind);
    await operator.recordWind(wind);
    const day = await operator.today();
    expect(day.checks.filter((c) => c.id === check.id)).toEqual([check]);
    expect(day.wind.filter((w) => w.id === wind.id)).toEqual([wind]);

    // An operator can't set the rota or make accounts.
    await expect(operator.saveRota('2026-12-01', [])).rejects.toBeInstanceOf(
      RemoteError,
    );
    await expect(
      operator.createStaff({
        fullName: 'X',
        signInName: `x-${run}`,
        roleId: 'operator',
      }),
    ).rejects.toMatchObject({ kind: 'rejected', message: 'not-allowed' });

    // A rescuer needs a rescue certificate, valid today.
    const today = parkDay(new Date());
    const rescuer = [
      { activityId: ZIPLINE, staffId: made.staffId, role: 'rescuer' as const },
    ];
    await expect(owner.saveRota(today, rescuer)).rejects.toMatchObject({
      kind: 'rejected',
      message: expect.stringMatching(/not-qualified/),
    });
    const certificate = {
      id: crypto.randomUUID(),
      staffId: made.staffId,
      kind: 'rescue' as const,
      issuedOn: '2026-01-15',
      validUntil: null,
      issuer: 'Training body',
      reference: 'R-1',
      withdrawn: false,
    };
    await expect(
      operator.recordQualification({ ...certificate, id: crypto.randomUUID() }),
    ).rejects.toMatchObject({ kind: 'rejected' });
    await owner.recordQualification(certificate);
    await owner.recordQualification(certificate);
    expect(
      (await operator.today()).qualifications.filter(
        (q) => q.staffId === made.staffId,
      ),
    ).toEqual([certificate]);

    // The owner sets today's rota; the board reads it back.
    await owner.saveRota(today, rescuer);
    expect((await operator.today()).duties).toEqual([
      { activityId: ZIPLINE, staffId: made.staffId, role: 'rescuer' },
    ]);

    // Withdrawn once, for good; the rota then refuses the post.
    await expect(
      operator.withdrawQualification(certificate.id),
    ).rejects.toMatchObject({ kind: 'rejected' });
    await owner.withdrawQualification(certificate.id);
    await expect(
      owner.withdrawQualification(certificate.id),
    ).rejects.toMatchObject({ kind: 'rejected' });
    await expect(owner.saveRota(today, rescuer)).rejects.toMatchObject({
      kind: 'rejected',
    });

    // The emergency plan: the owner writes it, the operator reads it.
    const plan = {
      sections: [
        {
          title: { ar: 'ع إنذار', fr: 'Alerte', en: 'Alarm' },
          body: { ar: 'ع أوقف', fr: 'Arrêtez', en: 'Stop' },
        },
      ],
      contacts: [
        {
          name: { ar: 'ع مدير', fr: 'Responsable', en: 'Manager' },
          phone: '+216 00 000 000',
        },
      ],
    };
    await expect(operator.saveEmergencyPlan(plan)).rejects.toMatchObject({
      kind: 'rejected',
    });
    await owner.saveEmergencyPlan(plan);
    const read = await operator.emergencyPlan();
    expect({ sections: read.sections, contacts: read.contacts }).toEqual(plan);
    expect(read.updatedAt).toMatch(/^\d{4}-/);

    // A drill, by the owner, once however often it's sent.
    const drill = {
      id: crypto.randomUUID(),
      doneOn: today,
      activityId: ZIPLINE,
      scenario: 'Rider stuck mid-line',
      participants: [made.staffId],
      minutes: 12,
      notes: null,
      by: (await owner.me())?.staffId ?? '',
    };
    await expect(
      operator.recordDrill({
        ...drill,
        id: crypto.randomUUID(),
        by: made.staffId,
      }),
    ).rejects.toMatchObject({ kind: 'rejected' });
    await owner.recordDrill(drill);
    await owner.recordDrill(drill);
    expect((await operator.drills()).filter((d) => d.id === drill.id)).toEqual([
      drill,
    ]);

    // A movie night: planned by the owner, counted at the door by staff.
    const show = await owner.saveScreening({
      id: null,
      title: 'Test film',
      startsAt: new Date().toISOString(),
      capacity: 1,
      licenceRef: null,
      licenceNote: null,
    });
    await expect(
      operator.saveScreening({ ...show, title: 'Changed' }),
    ).rejects.toMatchObject({ kind: 'rejected' });
    const inOne = {
      id: crypto.randomUUID(),
      screeningId: show.id,
      delta: 1 as const,
      at: new Date().toISOString(),
      by: made.staffId,
    };
    await expect(operator.recordDoorCount(inOne)).rejects.toMatchObject({
      kind: 'rejected',
      message: expect.stringMatching(/no-licence/),
    });
    await owner.saveScreening({ ...show, licenceRef: 'L-TEST' });
    await operator.recordDoorCount(inOne);
    await operator.recordDoorCount(inOne);
    await expect(
      operator.recordDoorCount({ ...inOne, id: crypto.randomUUID() }),
    ).rejects.toMatchObject({ message: expect.stringMatching(/full/) });
    const log = await operator.screenings();
    expect(log.counts.filter((c) => c.screeningId === show.id)).toEqual([
      inOne,
    ]);
    await owner.setScreeningCancelled(show.id, true);
    expect(
      (await operator.screenings()).screenings.find((s) => s.id === show.id)
        ?.cancelled,
    ).toBe(true);

    // System health: for the owner, not an operator.
    await expect(operator.systemHealth()).rejects.toMatchObject({
      kind: 'rejected',
    });
    const health = await owner.systemHealth();
    expect(health.databaseBytes).toBeGreaterThan(0);
    expect(health.storageBytes).toBeGreaterThanOrEqual(0);

    // The audit log: the owner reads who changed the show; an operator
    // reads nothing.
    const audit = await owner.auditLog(null, 20);
    const cancelled = audit.find(
      (e) =>
        e.table === 'screening' &&
        e.rowKey === show.id &&
        e.action === 'update' &&
        e.after?.['cancelled'] === true,
    );
    expect(cancelled?.actorName).toBe('Test owner');
    expect(cancelled?.subject).toBe('Test film');
    expect(await operator.auditLog(null, 20)).toEqual([]);
    const older = await owner.auditLog(audit[0]?.id ?? 0, 5);
    expect(older.every((e) => e.id < (audit[0]?.id ?? 0))).toBe(true);
    const shows = await owner.auditLog(null, 50, 'screening');
    expect(shows.length).toBeGreaterThan(0);
    expect(shows.every((e) => e.table === 'screening')).toBe(true);

    // An error from the operator's phone: stored once, read by the owner.
    const error = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      fingerprint: 'a1b2c3d4',
      name: 'TypeError',
      message: 'x is undefined',
      stack: null,
      route: '/rota',
      device: 'Chrome 131 · Android',
      build: 'efdb672 2026-12-01',
    };
    await operator.reportError(error);
    await operator.reportError(error);
    await expect(
      operator.errorReports(new Date(Date.now() - 60_000).toISOString()),
    ).resolves.toEqual([]);
    const seen = await owner.errorReports(
      new Date(Date.now() - 60_000).toISOString(),
    );
    expect(seen.filter((e) => e.id === error.id)).toEqual([error]);

    // A reset gives a new one-time password that works.
    const reset = await owner.resetPassword(made.staffId);
    expect(reset.temporaryPassword).not.toBe(made.temporaryPassword);
    const again = await signedIn(name, reset.temporaryPassword);

    // Deactivated: nothing at their next request, whatever their token.
    await owner.setStaffActive(made.staffId, false);
    expect(await again.me()).toBeNull();
    await expect(
      again.recordCheck({ ...check, id: crypto.randomUUID() }),
    ).rejects.toMatchObject({ kind: 'rejected' });
    expect(
      (await owner.staffList()).find((s) => s.id === made.staffId)?.active,
    ).toBe(false);

    // A check made on this phone by someone else is refused, not re-signed.
    await expect(
      owner.recordCheck({ ...check, id: crypto.randomUUID() }),
    ).rejects.toMatchObject({ kind: 'rejected' });
  });

  it('lets the owner add, change and archive activities, and no one else', async () => {
    const made = await owner.saveActivity({
      id: null,
      kind: 'climbing',
      name: { ar: 'تسلّق', fr: 'Escalade', en: `Wall ${run}` },
      requiredCrew: ['instructor'],
      windSensitive: false,
      windLimitKmh: null,
    });
    expect(made.active).toBe(true);
    expect((await owner.today()).activities.map((a) => a.id)).toContain(
      made.id,
    );

    const changed = await owner.saveActivity({
      ...made,
      windSensitive: true,
      windLimitKmh: 22.5,
    });
    expect(changed.windLimitKmh).toBe(22.5);

    await owner.setActivityActive(made.id, false);
    expect((await owner.today()).activities.map((a) => a.id)).not.toContain(
      made.id,
    );
    expect(
      (await owner.activitySettings()).find((a) => a.id === made.id)?.active,
    ).toBe(false);

    const name = `op2-${run}`;
    const creds = await owner.createStaff({
      fullName: 'Op',
      signInName: name,
      roleId: 'operator',
    });
    const operator = await signedIn(name, creds.temporaryPassword);
    await expect(
      operator.saveActivity({ ...made, id: null }),
    ).rejects.toMatchObject({ kind: 'rejected' });
    await expect(
      operator.setActivityActive(made.id, true),
    ).rejects.toMatchObject({
      kind: 'rejected',
    });
  });

  it('keeps the equipment register and the inspection planner', async () => {
    const item = await owner.saveEquipment({
      id: null,
      kind: 'harness',
      label: `H-${run}`.slice(0, 24),
      activityId: ZIPLINE,
      checkEveryDays: 30,
      retireOn: '2030-01-01',
    });
    expect(item.retired).toBe(false);

    const name = `op3-${run}`;
    const creds = await owner.createStaff({
      fullName: 'Op',
      signInName: name,
      roleId: 'operator',
    });
    const operator = await signedIn(name, creds.temporaryPassword);
    const check = {
      id: crypto.randomUUID(),
      equipmentId: item.id,
      at: new Date().toISOString(),
      by: creds.staffId,
      passed: false,
      note: 'Frayed webbing',
    };
    await operator.recordEquipmentCheck(check);
    await operator.recordEquipmentCheck(check);
    const reg = await operator.register();
    expect(reg.equipmentChecks.filter((c) => c.id === check.id)).toEqual([
      check,
    ]);
    await expect(
      operator.saveEquipment({ ...item, label: `X-${run}`.slice(0, 24) }),
    ).rejects.toMatchObject({ kind: 'rejected' });

    const plan = await owner.savePlan({
      id: null,
      activityId: ZIPLINE,
      kind: 'arboreal',
      title: { ar: 'النخلة', fr: 'Palmier', en: `Palm ${run}` },
      everyDays: 365,
      external: true,
      blocksOpening: true,
    });
    const me = await owner.me();
    const record = {
      id: crypto.randomUUID(),
      planId: plan.id,
      doneOn: '2026-11-01',
      by: me?.staffId as string,
      inspector: 'Arborist',
      passed: true,
      reportRef: 'R-1',
    };
    await owner.recordInspection(record);
    await owner.recordInspection(record);
    const day = await owner.today();
    expect(day.plans.map((p) => p.id)).toContain(plan.id);
    expect(day.inspections.filter((r) => r.id === record.id)).toEqual([record]);
    await expect(
      operator.recordInspection({
        ...record,
        id: crypto.randomUUID(),
        by: creds.staffId,
      }),
    ).rejects.toMatchObject({ kind: 'rejected' });
  });

  it('takes incident reports with private photos', async () => {
    const name = `op4-${run}`;
    const creds = await owner.createStaff({
      fullName: 'Op',
      signInName: name,
      roleId: 'operator',
    });
    const operator = await signedIn(name, creds.temporaryPassword);
    const id = crypto.randomUUID();
    const path = `${id}/${crypto.randomUUID()}.jpg`;
    // The smallest valid JPEG: start and end markers around nothing.
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer;
    const report = {
      id,
      incident: {
        id,
        kind: 'injury' as const,
        activityId: ZIPLINE,
        occurredAt: new Date(Date.now() - 60_000).toISOString(),
        description: 'Grazed hand at the landing',
        personInvolved: 'A visitor',
        firstAid: 'Dressed',
        emergencyCalled: false,
        photos: [path],
        by: creds.staffId,
      },
      photos: [{ path, bytes }],
    };
    await operator.reportIncident(report);
    await operator.reportIncident(report);

    const mine = await operator.incidents();
    expect(mine.incidents.map((i) => i.id)).toEqual([id]);
    const all = await owner.incidents();
    expect(all.incidents.map((i) => i.id)).toContain(id);

    const url = await owner.incidentPhotoUrl(path);
    const photo = await fetch(url);
    expect(photo.status).toBe(200);
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(
      new Uint8Array(bytes),
    );

    // Someone else's report: no photo for this operator.
    const other = crypto.randomUUID();
    await owner.reportIncident({
      id: other,
      incident: {
        ...report.incident,
        id: other,
        photos: [],
        by: (await owner.me())?.staffId as string,
      },
      photos: [],
    });
    expect((await operator.incidents()).incidents.map((i) => i.id)).toEqual([
      id,
    ]);
    await expect(
      operator.reportIncident({
        id: other,
        incident: { ...report.incident, id: other, by: creds.staffId },
        photos: [{ path: `${other}/${crypto.randomUUID()}.jpg`, bytes }],
      }),
    ).rejects.toMatchObject({ kind: 'rejected' });

    const me = await owner.me();
    await owner.addIncidentNote({
      id: crypto.randomUUID(),
      incidentId: id,
      note: 'Rider fine; landing mat replaced',
      closes: true,
      at: new Date().toISOString(),
      by: me?.staffId as string,
    });
    expect((await operator.incidents()).notes.map((n) => n.closes)).toEqual([
      true,
    ]);
  });

  it('keeps prices, opening hours and texts, as the owner saved them', async () => {
    const L = (en: string) => ({ ar: `ع ${en}`, fr: `fr ${en}`, en });
    const id = crypto.randomUUID();
    const later = new Date(Date.now() + 30 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    await owner.savePrices([
      { id, activityId: ZIPLINE, name: L('Adult'), amountMillimes: 25_500 },
    ]);
    await owner.saveOpeningHours(
      [
        { weekday: 2, opens: '09:00', closes: '13:00' },
        { weekday: 2, opens: '15:00', closes: '24:00' },
      ],
      [{ day: later, closed: true, opens: null, closes: null, note: L('Eid') }],
    );
    await owner.saveParkTexts({ rules: L('Closed shoes') });
    const info = await owner.parkInfo();
    expect(info.prices).toEqual([
      { id, activityId: ZIPLINE, name: L('Adult'), amountMillimes: 25_500 },
    ]);
    expect(info.week).toEqual([
      { weekday: 2, opens: '09:00', closes: '13:00' },
      { weekday: 2, opens: '15:00', closes: '24:00' },
    ]);
    expect(info.exceptions.find((x) => x.day === later)).toEqual({
      day: later,
      closed: true,
      opens: null,
      closes: null,
      note: L('Eid'),
    });
    expect(info.texts).toEqual({ rules: L('Closed shoes') });
    await expect(
      owner.saveOpeningHours(
        [
          { weekday: 3, opens: '09:00', closes: '14:00' },
          { weekday: 3, opens: '13:00', closes: '18:00' },
        ],
        [],
      ),
    ).rejects.toMatchObject({ kind: 'rejected' });
  });

  it('counts rides, refuses an undo with none to undo, and wears gear', async () => {
    const me = await owner.me();
    const by = me?.staffId as string;
    const today = parkDay(new Date());
    const before =
      (await owner.rideTotals(today, today)).find(
        (t) => t.activityId === ZIPLINE,
      )?.rides ?? 0;
    const label = `T-${Date.now().toString(36).slice(-6)}`;
    const item = await owner.saveEquipment({
      id: null,
      kind: 'trolley',
      label,
      activityId: ZIPLINE,
      checkEveryDays: 30,
      checkEveryRides: 3,
      retireOn: null,
    });
    const tap = (delta: 1 | -1) =>
      owner.recordRide({
        id: crypto.randomUUID(),
        activityId: ZIPLINE,
        delta,
        at: new Date().toISOString(),
        by,
      });
    // Never checked, it counts every ride there so far, history included.
    const wornBefore =
      (await owner.register()).wear.find((w) => w.equipmentId === item.id)
        ?.ridesSinceCheck ?? 0;
    await tap(1);
    await tap(1);
    await tap(-1);
    const totals = await owner.rideTotals(today, today);
    expect(totals.find((t) => t.activityId === ZIPLINE)?.rides).toBe(
      before + 1,
    );
    expect((await owner.today()).rides.length).toBeGreaterThanOrEqual(3);
    const register = await owner.register();
    expect(
      register.equipment.find((e) => e.id === item.id)?.checkEveryRides,
    ).toBe(3);
    expect(
      register.wear.find((w) => w.equipmentId === item.id)?.ridesSinceCheck,
    ).toBe(wornBefore + 1);
    if (before + 1 > 0) {
      // Undo everything today, then one more is refused.
      for (let i = 0; i < before + 1; i++) await tap(-1);
      await expect(tap(-1)).rejects.toMatchObject({ kind: 'rejected' });
    }
  });

  it('keeps a phone’s push subscription, for browser push services only', async () => {
    const endpoint = `https://fcm.googleapis.com/fcm/send/it-${Date.now()}`;
    const keys = { p256dh: 'B'.padEnd(87, 'x'), auth: 'a'.repeat(22) };
    await owner.savePushSubscription({ endpoint, ...keys, lang: 'ar' });
    await owner.savePushSubscription({ endpoint, ...keys, lang: 'fr' });
    await expect(
      owner.savePushSubscription({
        endpoint: 'https://evil.example/push',
        ...keys,
        lang: 'en',
      }),
    ).rejects.toMatchObject({ kind: 'rejected' });
    await owner.deletePushSubscription(endpoint);
  });

  it('gives staff the kept forecast through the function, and nobody else', async () => {
    const forecast = await owner.forecast();
    // Without MET Norway's contact set the function never calls it, but a
    // forecast kept from before is still served.
    expect(typeof forecast.configured).toBe('boolean');
    for (const p of forecast.points)
      expect(p.hours === 1 || p.hours === 6).toBe(true);
    const res = await fetch(`${url}/functions/v1/weather-forecast`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    });
    expect(res.status).toBe(403);
  });

  it('never leaves the park without an active owner', async () => {
    const me = await owner.me();
    const owners = (await owner.staffList()).filter(
      (s) => s.roleId === 'owner' && s.active,
    );
    if (owners.length === 1) {
      await expect(
        owner.setStaffActive(me?.staffId as string, false),
      ).rejects.toMatchObject({ kind: 'rejected' });
    }
    expect((await owner.roles()).find((r) => r.id === 'owner')?.locked).toBe(
      true,
    );
  });
});
