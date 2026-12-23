import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  addDays,
  type CourseFields,
  type CourseGuest,
  type CourseSessionFields,
  loginOf,
  parkDay,
} from '@ah/products/gabes/domain';
import {
  type CourseRequestInput,
  EMPTY_COURSE_BODY,
  readPublicSite,
  solveChallenge,
} from '@ah/products/gabes/domain/site';
import { SupabaseCalendar } from '../calendar/calendar-remote';
import { SupabaseNotices } from '../notifications/notice-remote';
import { SupabaseCourses } from './course-remote';
import { DemoCourses } from './demo-courses';

const today = parkDay(new Date());

const course = (over: Partial<CourseFields> = {}): CourseFields => ({
  title: { fr: 'Essai', ar: '', en: '' },
  body: {
    ...EMPTY_COURSE_BODY,
    summary: { fr: 'Texte d’essai', ar: '', en: '' },
  },
  personMillimes: 30_000,
  groupMillimes: 200_000,
  maxPeople: 8,
  certificate: true,
  teamNote: '',
  published: true,
  archived: false,
  ...over,
});

const session = (
  over: Partial<CourseSessionFields> = {},
): CourseSessionFields => ({
  kind: 'open',
  startsOn: addDays(today, 6),
  days: 1,
  startsAt: '09:00',
  endsAt: '12:00',
  capacity: 8,
  place: '',
  instructor: '',
  note: '',
  published: true,
  cancelled: false,
  ...over,
});

const guest = (over: Partial<CourseGuest> = {}): CourseGuest => ({
  sessionId: null,
  who: 'person',
  organisation: '',
  name: 'Essai',
  phone: null,
  people: 2,
  wishDay: null,
  slot: 'any',
  note: '',
  lang: 'fr',
  ...over,
});

describe('the demo park’s courses', () => {
  it('adds a kind of course, a date and a request, as the pages do', async () => {
    const demo = new DemoCourses();
    const id = await demo.addCourse('essai', course());
    const date = await demo.addSession(id, session());
    const asked = await demo.addRequest(id, guest({ sessionId: date }));
    const mine = async () =>
      (await demo.requests()).find((r) => r.id === asked);
    expect(await mine()).toMatchObject({
      status: 'confirmed',
      totalMillimes: 60_000,
    });
    await demo.changeRequest(asked, { people: 3 });
    expect((await mine())?.totalMillimes).toBe(90_000);
    // Who asked is the first name; three people, so two more.
    await demo.addPersons(asked, ['B', 'C']);
    await expect(demo.addPersons(asked, ['D'])).rejects.toMatchObject({
      message: 'more-names-than-people',
    });
    await expect(demo.changeRequest(asked, { people: 2 })).rejects.toThrow();
  });

  it('gives certificates to who came, once the course is over', async () => {
    const demo = new DemoCourses();
    const id = await demo.addCourse('essai', course());
    const early = await demo.addSession(id, session());
    await expect(demo.giveCertificates(early)).rejects.toMatchObject({
      message: 'no-certificates',
    });
    const date = await demo.addSession(id, session({ startsOn: today }));
    const asked = await demo.addRequest(id, guest({ sessionId: date }));
    await demo.addPersons(asked, ['B']);
    const [a, b] = await demo.persons([date]);
    await demo.changePersons([a.id], { came: true });
    await demo.changePersons([b.id], { came: false });
    expect(await demo.giveCertificates(date)).toBe(1);
    expect(await demo.giveCertificates(date)).toBe(0);
    await expect(demo.removePerson(a.id)).rejects.toThrow();
    // A mistake put right takes the certificate back.
    await demo.changePersons([a.id], { came: false });
    expect((await demo.persons([date]))[0]?.certificateNo).toBeNull();
  });

  it('makes a date for a group that asked for one', async () => {
    const demo = new DemoCourses();
    const [asked] = await demo.requests();
    const made = await demo.planRequest(
      asked.id,
      session({ kind: 'group', capacity: 14 }),
    );
    expect((await demo.requests())[0]).toMatchObject({
      sessionId: made,
      status: 'confirmed',
    });
    expect((await demo.sessions()).find((s) => s.id === made)).toMatchObject({
      kind: 'group',
      published: false,
    });
  });

  it('puts the courses in the order asked', async () => {
    const demo = new DemoCourses();
    const ids = (await demo.courses()).map((c) => c.id).reverse();
    await demo.order(ids);
    expect((await demo.courses()).map((c) => c.id)).toEqual(ids);
  });
});

/** Against a running local stack, as `camp-remote.spec.ts`. */
const url = process.env['GABES_SUPABASE_URL'] as string;
const anonKey = process.env['GABES_SUPABASE_ANON_KEY'] ?? '';
const serviceKey = process.env['GABES_SUPABASE_SERVICE_KEY'] ?? '';
const QUIET = { auth: { persistSession: false, autoRefreshToken: false } };

describe.skipIf(!url)('courses on a local stack', { timeout: 60_000 }, () => {
  const run = Date.now().toString(36);
  let team: SupabaseClient;
  let visitor: SupabaseClient;
  let courses: SupabaseCourses;
  let id: string;

  beforeAll(async () => {
    const admin = createClient(url, serviceKey, QUIET);
    const email = loginOf(`courses-${run}`);
    const password = `courses-pass-${run}`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    const staff = await admin.from('staff').insert({
      user_id: data.user.id,
      full_name: `Course lead ${run}`,
      role_id: 'supervisor',
      sign_in_name: `courses-${run}`,
    });
    if (staff.error) throw new Error(staff.error.message);
    team = createClient(url, anonKey, QUIET);
    await team.auth.signInWithPassword({ email, password });
    visitor = createClient(url, anonKey, QUIET);
    courses = new SupabaseCourses(async () => team);
    id = await courses.addCourse(
      `essai-${run}`,
      course({ title: { fr: `Essai ${run}`, ar: '', en: '' } }),
    );
  });

  async function ask(payload: Partial<CourseRequestInput>) {
    const challenge = await visitor.rpc('form_challenge');
    const proof = await solveChallenge(challenge.data);
    return visitor.rpc('request_course', {
      payload: {
        course: id,
        session: null,
        who: 'person',
        organisation: '',
        people: 1,
        day: null,
        slot: 'any',
        name: 'Visitor',
        phone: `+216${String(Date.now()).slice(-8)}`,
        note: '',
        lang: 'fr',
        ...payload,
      },
      proof,
    });
  }

  it('goes from a course to a visitor’s request, the names and the certificates', async () => {
    const date = await courses.addSession(id, session({ capacity: 4 }));
    const shown = async () =>
      readPublicSite((await visitor.rpc('public_site')).data).courses.find(
        (c) => c.id === id,
      );
    expect(await shown()).toMatchObject({
      slug: `essai-${run}`,
      sessions: [{ id: date, placesLeft: 4 }],
    });

    const asked = await ask({ session: date, people: 3 });
    expect(asked.error).toBeNull();
    expect(asked.data).toMatchObject({ people: 3, totalMillimes: 90_000 });
    expect((await ask({ session: date, people: 2 })).error?.message).toBe(
      'full',
    );
    expect((await shown())?.sessions[0]?.placesLeft).toBe(1);

    const mine = async () =>
      (await courses.requests()).filter((r) => r.courseId === id);
    const [first] = await mine();
    await courses.changeRequest(first.id, { status: 'confirmed' });
    await courses.addPersons(first.id, ['B', 'C']);
    await expect(courses.addPersons(first.id, ['D'])).rejects.toMatchObject({
      message: 'more-names-than-people',
    });
    const names = await courses.persons([date]);
    expect(names.map((p) => p.fullName).sort()).toEqual(['B', 'C', 'Visitor']);
    await courses.changePersons(
      names.map((p) => p.id),
      { came: true },
    );
    await expect(courses.giveCertificates(date)).rejects.toMatchObject({
      message: 'no-certificates',
    });
    const [planned] = (await courses.sessions()).filter((s) => s.id === date);
    await courses.saveSession(date, { ...planned, startsOn: today });
    expect(await courses.giveCertificates(date)).toBe(3);
    expect((await courses.persons([date]))[0]?.certificateNo).toMatch(
      /^[A-Z2-9]{8}$/,
    );
  });

  it('makes a group’s date from its request, and shows it on the calendar', async () => {
    const asked = await ask({
      who: 'group',
      organisation: `School ${run}`,
      people: 20,
      day: addDays(today, 30),
      slot: 'afternoon',
    });
    expect(asked.error).toBeNull();
    const request = (await courses.requests()).find(
      (r) => r.ref === (asked.data as { ref: string }).ref,
    );
    expect(request).toMatchObject({ status: 'new', totalMillimes: 600_000 });
    const waiting = await courses.waiting();
    expect(waiting).toBeGreaterThan(0);
    const date = await courses.planRequest(
      request?.id ?? '',
      session({
        kind: 'group',
        startsOn: addDays(today, 30),
        startsAt: '14:00',
        endsAt: '17:00',
        capacity: 20,
      }),
    );
    expect(await courses.waiting()).toBe(waiting - 1);
    const calendar = new SupabaseCalendar(async () => team);
    const on = async (day: string) =>
      (await calendar.load(day, day)).items.find((i) => i.id === date);
    const item = await on(addDays(today, 30));
    expect(item).toMatchObject({ type: 'course', people: 20, at: '14:00' });
    if (item) await calendar.move(item, addDays(today, 31), '15:00');
    expect(await on(addDays(today, 31))).toMatchObject({ until: '18:00' });

    const status = await visitor.rpc('request_status', { ref: request?.ref });
    expect(status.data).toMatchObject({ kind: 'course', status: 'confirmed' });
    // Called off: they wait for another date again.
    const made = (await courses.sessions()).find((s) => s.id === date);
    if (made) await courses.saveSession(date, { ...made, cancelled: true });
    expect(await courses.waiting()).toBe(waiting);
  });

  it('keeps the order, and lets this phone hear about courses', async () => {
    await courses.addRequest(id, guest());
    const all = (await courses.courses()).map((c) => c.id);
    await courses.order([id, ...all.filter((x) => x !== id)]);
    expect((await courses.courses())[0]?.id).toBe(id);
    await courses.saveCourse(id, course({ archived: true }));
    expect((await courses.courses())[0]).toMatchObject({
      archived: true,
      published: false,
    });
    const notices = new SupabaseNotices(async () => team);
    const address = {
      endpoint: `https://fcm.googleapis.com/fcm/send/c-${run}`,
      keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
    };
    await notices.save(address, {
      topics: ['courses'],
      lang: 'fr',
      label: 'x',
    });
    expect(await notices.devices()).toMatchObject([{ topics: ['courses'] }]);
    await notices.remove(address.endpoint);
  });
});
