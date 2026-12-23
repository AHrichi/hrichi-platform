import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  addDays,
  type CalendarItem,
  draftOfEvent,
  loginOf,
  parkDay,
  parkEvents,
  parkTimeToIso,
  type TeamBookingInput,
} from '@ah/products/gabes/domain';
import { SupabaseCamps } from '../camps/camp-remote';
import { DemoCamps } from '../camps/demo-camps';
import { DemoCourses } from '../courses/demo-courses';
import { DemoParkRemote } from '../demo-park-remote';
import { RemoteError } from '../remote-error';
import { DemoSiteAdmin, SupabaseSiteAdmin } from '../site/site-admin-remote';
import { SupabaseParkRemote } from '../supabase/supabase-park-remote';
import { DemoCalendar, SupabaseCalendar } from './calendar-remote';

const today = parkDay(new Date());
const inDays = (n: number) => addDays(today, n);

const booking = (over: Partial<TeamBookingInput> = {}): TeamBookingInput => ({
  kind: 'school',
  day: inDays(6),
  slot: 'morning',
  at: '09:30',
  people: 28,
  name: 'Lycée',
  phone: null,
  activities: ['escalade'],
  note: '',
  lang: 'ar',
  ...over,
});

describe('the demo park’s calendar', () => {
  const calendar = () => {
    const park = new DemoParkRemote();
    return new DemoCalendar({
      park,
      site: new DemoSiteAdmin(new Date(), () =>
        park.screenings().then((l) => l.screenings),
      ),
      camps: new DemoCamps(),
      courses: new DemoCourses(),
    });
  };
  const of = async (c: DemoCalendar) =>
    (await c.load(inDays(-30), inDays(90))).items;

  it('gathers what the other pages have', async () => {
    const items = await of(calendar());
    expect(new Set(items.map((i) => i.type))).toEqual(
      new Set(['film', 'camp', 'course', 'visit', 'event']),
    );
  });

  it('moves a film, a camp, a course and an event where their pages keep them', async () => {
    const c = calendar();
    for (const type of ['film', 'camp', 'course', 'event'] as const) {
      const item = (await of(c)).find(
        (i) => i.type === type && i.from >= today && !i.cancelled,
      ) as CalendarItem;
      await c.move(item, inDays(33), null);
      const after = (await of(c)).find((i) => i.id === item.id);
      expect(after).toMatchObject({ from: inDays(33), at: item.at });
    }
    const [any] = (await of(c)).filter((i) => i.type === 'event');
    await expect(
      c.move(any as CalendarItem, inDays(-1), null),
    ).rejects.toMatchObject({ message: 'past-day' });
  });

  it('writes a booking down, and changes it', async () => {
    const c = calendar();
    await c.addBooking(booking());
    const mine = async () => (await of(c)).find((i) => i.title === 'Lycée');
    const id = (await mine())?.id ?? '';
    expect(await mine()).toMatchObject({ status: 'confirmed', at: '09:30' });
    await c.changeVisit(id, { at: '15:00', status: 'declined' });
    expect(await mine()).toMatchObject({
      at: '15:00',
      slot: 'afternoon',
      cancelled: true,
    });
  });
});

/** Against a running local stack, as `camp-remote.spec.ts` (same variables). */
const url = process.env['GABES_SUPABASE_URL'] as string;
const anonKey = process.env['GABES_SUPABASE_ANON_KEY'] ?? '';
const serviceKey = process.env['GABES_SUPABASE_SERVICE_KEY'] ?? '';
const QUIET = { auth: { persistSession: false, autoRefreshToken: false } };

describe.skipIf(!url)('the calendar on a local stack', () => {
  const run = Date.now().toString(36);
  let calendar: SupabaseCalendar;
  let operator: SupabaseCalendar;
  let team: SupabaseClient;

  async function signedIn(role: string): Promise<SupabaseClient> {
    const admin = createClient(url, serviceKey, QUIET);
    const name = `cal-${role}-${run}`;
    const email = loginOf(name);
    const password = `cal-pass-${run}`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    const staff = await admin.from('staff').insert({
      user_id: data.user.id,
      full_name: name,
      role_id: role,
      sign_in_name: name,
    });
    if (staff.error) throw new Error(staff.error.message);
    const client = createClient(url, anonKey, QUIET);
    await client.auth.signInWithPassword({ email, password });
    return client;
  }

  beforeAll(async () => {
    team = await signedIn('supervisor');
    const other = await signedIn('operator');
    calendar = new SupabaseCalendar(async () => team);
    operator = new SupabaseCalendar(async () => other);
  }, 30_000);

  const items = async (c = calendar) =>
    (await c.load(inDays(-3), inDays(100))).items;
  const named = async (title: string) =>
    (await items()).filter((i) => i.title === `${title} ${run}`);

  it('keeps the team’s events: added weekly, changed, moved, deleted', async () => {
    await calendar.addEvents(
      parkEvents({
        ...draftOfEvent(inDays(2)),
        title: `Yoga ${run}`,
        until: '19:30',
        repeat: 2,
      }),
    );
    const [first, second, third] = await named('Yoga');
    expect([first, second, third].map((e) => e?.from).sort()).toEqual([
      inDays(2),
      inDays(9),
      inDays(16),
    ]);
    if (first?.type !== 'event') throw new Error('Not an event');
    await calendar.saveEvent(first.id, { ...first, place: 'Under the palms' });
    await calendar.move(first, inDays(40), '10:00');
    expect((await named('Yoga')).find((e) => e.id === first.id)).toMatchObject({
      from: inDays(40),
      at: '10:00',
      until: '11:30',
      place: 'Under the palms',
    });
    await calendar.deleteEvent(first.id);
    expect(await named('Yoga')).toHaveLength(2);
    // Gone already: said, not swallowed.
    await expect(calendar.deleteEvent(first.id)).rejects.toBeInstanceOf(
      RemoteError,
    );
  });

  it('writes a booking down, and Requests reads it', async () => {
    await calendar.addBooking(booking({ name: `Lycée ${run}` }));
    const [visit] = await named('Lycée');
    expect(visit).toMatchObject({ at: '09:30', source: 'team', phone: null });
    await calendar.changeVisit(visit?.id ?? '', {
      day: inDays(8),
      at: null,
      slot: 'evening',
      staffNote: 'Call back',
    });
    expect((await named('Lycée'))[0]).toMatchObject({
      from: inDays(8),
      at: null,
      slot: 'evening',
      staffNote: 'Call back',
    });
    const requests = await new SupabaseSiteAdmin(async () => team).requests();
    expect(
      requests.find((r) => r.ref === (visit as never)['ref']),
    ).toMatchObject({
      source: 'team',
      phone: null,
      agreedTime: null,
      day: inDays(8),
    });
  });

  it('moves a film and a camp, and refuses what can’t be', async () => {
    const park = new SupabaseParkRemote(async () => team);
    await park.saveScreening({
      id: null,
      title: `Film ${run}`,
      startsAt: parkTimeToIso(`${inDays(5)}T20:30`),
      capacity: 40,
      licenceRef: null,
      licenceNote: null,
    });
    await new SupabaseCamps(async () => team).addCamp({
      title: `Camp ${run}`,
      kind: 'open',
      startsOn: inDays(11),
      nights: 2,
      arrive: '17:00',
      leave: '11:00',
      capacity: 20,
      adultMillimes: null,
      childMillimes: null,
      story: null,
      posterUrl: null,
      published: false,
      cancelled: false,
    });
    const [film] = await named('Film');
    const [camp] = await named('Camp');
    await calendar.move(film as CalendarItem, inDays(7), null);
    await calendar.move(camp as CalendarItem, inDays(21), null);
    expect((await named('Film'))[0]).toMatchObject({
      from: inDays(7),
      at: '20:30',
    });
    expect((await named('Camp'))[0]).toMatchObject({
      from: inDays(21),
      to: inDays(23),
    });
    await expect(
      calendar.move(film as CalendarItem, inDays(-1), null),
    ).rejects.toMatchObject({ kind: 'rejected' });
  });

  it('shows an operator the events, and lets them change none', async () => {
    const theirs = await items(operator);
    expect(new Set(theirs.map((i) => i.type))).toEqual(new Set(['event']));
    const [event] = theirs;
    await expect(
      operator.move(event as CalendarItem, inDays(3), null),
    ).rejects.toMatchObject({ kind: 'rejected' });
    await expect(operator.deleteEvent(event?.id ?? '')).rejects.toMatchObject({
      message: 'not-allowed',
    });
    await expect(operator.addBooking(booking())).rejects.toMatchObject({
      kind: 'rejected',
    });
  });
});
