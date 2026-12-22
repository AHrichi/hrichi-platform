import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  addDays,
  type CampFields,
  EMPTY_CAMP_PLAN,
  loginOf,
  parkDay,
  readyPlan,
} from '@ah/products/gabes/domain';
import {
  DEFAULT_CAMP_SETTINGS,
  readPublicSite,
  solveChallenge,
} from '@ah/products/gabes/domain/site';
import { SupabaseNotices } from '../notifications/notice-remote';
import { SupabaseSiteAdmin } from '../site/site-admin-remote';
import { isPlanChanged, SupabaseCamps } from './camp-remote';
import { DemoCamps } from './demo-camps';

const camp = (over: Partial<CampFields> = {}): CampFields => ({
  title: 'Nuit d’essai',
  kind: 'open',
  startsOn: addDays(parkDay(new Date()), 10),
  nights: 2,
  arrive: '17:00',
  leave: '11:00',
  capacity: 6,
  adultMillimes: 60_000,
  childMillimes: 40_000,
  story: null,
  posterUrl: null,
  published: true,
  cancelled: false,
  ...over,
});

describe('the demo park’s camps', () => {
  it('prices a booking as the database does, and again when it changes', async () => {
    const camps = new DemoCamps();
    const id = await camps.addCamp(camp());
    await camps.addBooking(id, {
      name: 'A',
      phone: null,
      adults: 2,
      children: 1,
      ownTent: false,
      extras: { mattress: 2 },
      note: '',
      lang: 'fr',
    });
    const booked = async () =>
      (await camps.bookings()).find((b) => b.campId === id);
    expect((await booked())?.totalMillimes).toBe(170_000);
    const booking = (await booked())?.id ?? '';
    await camps.changeBooking(booking, { adults: 3 });
    expect((await booked())?.totalMillimes).toBe(230_000);
    await camps.changeBooking(booking, { pitches: ['p1'] });
    await camps.changeBooking(booking, { status: 'cancelled' });
    expect((await booked())?.pitches).toEqual([]);
  });

  it('refuses a plan saved over a newer one', async () => {
    const camps = new DemoCamps();
    const id = await camps.addCamp(camp());
    expect(await camps.savePlan(id, EMPTY_CAMP_PLAN, 0)).toBe(1);
    const late = camps.savePlan(id, EMPTY_CAMP_PLAN, 0);
    await expect(late).rejects.toSatisfy(isPlanChanged);
  });
});

/**
 * Against a running local stack, as `supabase-park-remote.spec.ts` (same
 * variables). Supabase's API roles refuse things PGlite lets through (an
 * update with no WHERE), so this is the check that counts.
 */
const url = process.env['GABES_SUPABASE_URL'] as string;
const anonKey = process.env['GABES_SUPABASE_ANON_KEY'] ?? '';
const serviceKey = process.env['GABES_SUPABASE_SERVICE_KEY'] ?? '';
const QUIET = { auth: { persistSession: false, autoRefreshToken: false } };

// Each form's puzzle takes seconds on a busy machine.
describe.skipIf(!url)('camping on a local stack', { timeout: 60_000 }, () => {
  const run = Date.now().toString(36);
  let team: SupabaseClient;
  let visitor: SupabaseClient;
  let camps: SupabaseCamps;

  beforeAll(async () => {
    const admin = createClient(url, serviceKey, QUIET);
    const email = loginOf(`camps-${run}`);
    const password = `camps-pass-${run}`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    const staff = await admin.from('staff').insert({
      user_id: data.user.id,
      full_name: `Camp leader ${run}`,
      role_id: 'supervisor',
      sign_in_name: `camps-${run}`,
    });
    if (staff.error) throw new Error(staff.error.message);
    team = createClient(url, anonKey, QUIET);
    await team.auth.signInWithPassword({ email, password });
    visitor = createClient(url, anonKey, QUIET);
    camps = new SupabaseCamps(async () => team);
  });

  /** A visitor's form, sent with its puzzle solved. */
  async function send(fn: string, args: object) {
    const challenge = await visitor.rpc('form_challenge');
    const proof = await solveChallenge(challenge.data);
    return visitor.rpc(fn, { ...args, proof });
  }

  it('goes from the settings to a visitor’s booking, the tents and the roll', async () => {
    await camps.saveSettings({
      ...DEFAULT_CAMP_SETTINGS,
      published: true,
      pitches: [{ id: 'p1', name: 'T1', kind: 'tent', sleeps: 4, out: false }],
      extras: [
        {
          id: 'bag',
          name: { fr: 'Duvet', ar: '', en: '' },
          priceMillimes: 5_000,
        },
      ],
    });
    expect((await camps.settings()).pitches[0]?.name).toBe('T1');

    const id = await camps.addCamp(camp({ title: `Nuit ${run}` }));
    const site = readPublicSite((await visitor.rpc('public_site')).data);
    const shown = site.camping?.camps.find((c) => c.id === id);
    expect(shown).toMatchObject({ placesLeft: 6, bookable: true });

    const phone = `+216${String(Date.now()).slice(-8)}`;
    const booking = {
      camp: id,
      adults: 2,
      children: 1,
      own_tent: false,
      extras: { bag: 1 },
      name: 'Visitor',
      phone,
      note: '',
      lang: 'fr',
    };
    const booked = await send('book_camp', booking);
    expect(booked.error).toBeNull();
    expect(booked.data).toMatchObject({ people: 3, totalMillimes: 165_000 });
    // Without a solved puzzle, and past the places.
    expect((await visitor.rpc('book_camp', booking)).error?.message).toBe(
      'check-failed',
    );
    expect(
      (await send('book_camp', { ...booking, adults: 4 })).error?.message,
    ).toBe('full');

    const mine = async () =>
      (await camps.bookings()).filter((b) => b.campId === id);
    const [first] = await mine();
    await camps.changeBooking(first.id, {
      status: 'confirmed',
      pitches: ['p1'],
      paidAt: new Date().toISOString(),
    });
    await camps.changeBooking(first.id, { children: 0 });
    expect((await mine())[0]).toMatchObject({
      status: 'confirmed',
      pitches: ['p1'],
      totalMillimes: 125_000,
    });
    await camps.addBooking(id, {
      name: 'Caller',
      phone: null,
      adults: 1,
      children: 0,
      ownTent: true,
      extras: {},
      note: '',
      lang: 'ar',
    });
    expect(await mine()).toHaveLength(2);

    await camps.addRollCall({
      id: crypto.randomUUID(),
      campId: id,
      kind: 'arrival',
      counts: { [first.id]: 2 },
      present: 2,
      expected: 3,
      note: '',
    });
    expect((await camps.rollCalls(id))[0]).toMatchObject({
      present: 2,
      byName: `Camp leader ${run}`,
    });

    const status = await visitor.rpc('request_status', { ref: first.ref });
    expect(status.data).toMatchObject({ kind: 'camp', status: 'confirmed' });

    const [own] = (await camps.camps()).filter((c) => c.id === id);
    await camps.saveCamp(id, { ...own, published: false, cancelled: true });
    expect((await camps.camps()).find((c) => c.id === id)).toMatchObject({
      cancelled: true,
      arrive: '17:00',
    });
  });

  it('keeps a whole plan, and refuses one saved over a newer', async () => {
    const id = await camps.addCamp(camp({ nights: 14, published: false }));
    const plan = readyPlan(
      { nights: 14, arrive: '17:00', leave: '11:00' },
      { ...DEFAULT_CAMP_SETTINGS, facilities: ['fire'] },
      'ar',
    );
    expect(await camps.savePlan(id, plan, 0)).toBe(1);
    const saved = (await camps.camps()).find((c) => c.id === id);
    expect(saved?.plan).toEqual(plan);
    await expect(camps.savePlan(id, plan, 0)).rejects.toSatisfy(isPlanChanged);
  });

  it('makes a group’s camp from its request', async () => {
    const asked = await send('request_reservation', {
      payload: {
        kind: 'school',
        activities: ['camping'],
        day: addDays(parkDay(new Date()), 30),
        slot: 'any',
        people: 20,
        name: `School ${run}`,
        phone: `+216${String(Date.now() + 7).slice(-8)}`,
        note: '',
        nights: 2,
        lang: 'ar',
      },
    });
    expect(asked.error).toBeNull();
    const admin = new SupabaseSiteAdmin(async () => team);
    const request = async () =>
      (await admin.requests()).find((r) => r.ref === asked.data);
    expect(await request()).toMatchObject({ nights: 2, campId: null });
    const id = await camps.fromRequest(
      (await request())?.id ?? '',
      `School ${run}`,
      2,
    );
    expect(await request()).toMatchObject({ campId: id, status: 'confirmed' });
  });

  it('lets this phone hear about camps', async () => {
    const notices = new SupabaseNotices(async () => team);
    const address = {
      endpoint: `https://fcm.googleapis.com/fcm/send/${run}`,
      keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
    };
    await notices.save(address, { topics: ['camps'], lang: 'fr', label: 'x' });
    expect(await notices.devices()).toMatchObject([
      { endpoint: address.endpoint, topics: ['camps'] },
    ]);
    await notices.remove(address.endpoint);
    expect(await notices.devices()).toEqual([]);
  });
});
