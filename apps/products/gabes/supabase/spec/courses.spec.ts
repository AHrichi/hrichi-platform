import { readParkCalendar } from '@ah/products/gabes/domain';
import {
  courseTotal,
  readPublicSite,
  readRequestState,
} from '@ah/products/gabes/domain/site';
import {
  FORMER,
  openParkDb,
  OPERATOR,
  OWNER,
  type ParkDb,
  PROOF,
  type Session,
  SUPERVISOR,
} from './park-db';

/** Courses (ADR-0056): what visitors, the crew and the team can and can't. */
let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

/** A day from today at the park, as the database counts it. */
const day = (n: number) =>
  new Date(Date.now() + n * 864e5 + 3_600_000).toISOString().slice(0, 10);

const insert = (table: string, row: Record<string, unknown>) => {
  const keys = Object.keys(row);
  return `insert into public.${table} (${keys.join(', ')})
    values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning id`;
};

const add = (s: Session, table: string, row: Record<string, unknown>) =>
  s.value<string>(insert(table, row), Object.values(row));

/** A course on show, and one open date of it in ten days. */
async function setUp(
  s: Session,
  course: Record<string, unknown> = {},
  session: Record<string, unknown> = {},
): Promise<{ course: string; session: string }> {
  await s.as(OWNER);
  const id = await add(s, 'course', {
    slug: 'essai',
    title: { fr: 'Essai', ar: 'تجربة', en: 'Trial' },
    body: { summary: { fr: 'Un texte' } },
    person_millimes: 50_000,
    group_millimes: 400_000,
    max_people: 12,
    certificate: true,
    team_note: 'Secret',
    published: true,
    ...course,
  });
  return {
    course: id,
    session: await add(s, 'course_session', {
      course_id: id,
      kind: 'open',
      starts_on: day(10),
      days: 2,
      starts_at: '09:00',
      ends_at: '12:00',
      capacity: 6,
      place: 'Salle',
      instructor: 'Formateur',
      published: true,
      ...session,
    }),
  };
}

const asking = (course: string, over: Record<string, unknown> = {}) => ({
  course,
  session: null,
  who: 'person',
  organisation: '',
  people: 2,
  day: null,
  slot: 'any',
  name: 'Amira',
  phone: '+21620123456',
  note: '',
  lang: 'fr',
  ...over,
});
const ASK = `select public.request_course($1::jsonb, ${PROOF})`;

interface Asked {
  ref: string;
  people: number;
  totalMillimes: number | null;
}

const TABLES = ['course', 'course_session', 'course_request', 'course_person'];

describe('what a visitor sees', () => {
  it('gets the courses on show and their open dates, not the team’s side', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      await add(s, 'course_session', {
        course_id: course,
        kind: 'group',
        starts_on: day(5),
        starts_at: '09:00',
        ends_at: '12:00',
        capacity: 6,
      });
      await s.as(null);
      await s.value(ASK, [asking(course, { session })]);
      const raw = await s.value<Record<string, unknown>>(
        'select public.public_site()',
      );
      const { courses } = readPublicSite(raw);
      expect(courses).toMatchObject([
        {
          id: course,
          slug: 'essai',
          title: { ar: 'تجربة' },
          body: { summary: { fr: 'Un texte' } },
          personMillimes: 50_000,
          certificate: true,
          sessions: [
            {
              id: session,
              startsOn: day(10),
              days: 2,
              startsAt: '09:00',
              endsAt: '12:00',
              placesLeft: 4,
            },
          ],
        },
      ]);
      expect(JSON.stringify(raw)).not.toMatch(
        /Secret|Formateur|Amira|20123456/,
      );
      // The rest of the site's answer is still there.
      expect(Object.keys(raw)).toEqual(
        expect.arrayContaining(['version', 'week', 'screenings', 'camping']),
      );
    }));

  it('sees nothing of a hidden course, and no date that is off or over', () =>
    park.scenario(async (s) => {
      const { course } = await setUp(s);
      const seen = async () => {
        await s.as(null);
        const raw = await s.value('select public.public_site()');
        await s.as(OWNER);
        return readPublicSite(raw).courses.map((c) => c.sessions.length);
      };
      expect(await seen()).toEqual([1]);
      await s.count('update public.course_session set cancelled = true');
      expect(await seen()).toEqual([0]);
      await s.count(
        `update public.course_session set cancelled = false, starts_on = $1`,
        [day(-1)],
      );
      expect(await seen()).toEqual([0]);
      await s.count('update public.course set published = false');
      expect(await seen()).toEqual([]);
      await s.as(null);
      expect(await s.error(ASK, [asking(course)])).toContain('booking-closed');
    }));

  it('reaches no table and none of the team’s calls; nor does the crew', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      await s.as(null);
      await s.value(ASK, [asking(course, { session })]);
      for (const who of [null, OPERATOR, FORMER]) {
        await s.as(who);
        for (const table of TABLES) {
          if (who === null) {
            expect(await s.error(`select * from public.${table}`)).toContain(
              'permission denied',
            );
          } else {
            expect(await s.rows(`select * from public.${table}`)).toEqual([]);
            // A refused change touches no row; a refused row is an error.
            if (table !== 'course_person') {
              const column = table === 'course_request' ? 'note' : 'published';
              const value = table === 'course_request' ? `'x'` : 'true';
              expect(
                await s.count(
                  `update public.${table} set ${column} = ${value}`,
                ),
              ).toBe(0);
            }
          }
        }
        for (const call of [
          `public.order_courses(array['${course}'::uuid])`,
          `public.add_course_request('${course}', '{"name": "x"}')`,
          `public.plan_course_request('${course}', '{}')`,
          `public.give_course_certificates('${session}')`,
        ]) {
          expect(await s.error(`select ${call}`), call).toMatch(
            /not-allowed|permission denied/,
          );
        }
        expect(
          await s.error(insert('course', { slug: 'x', title: 'y' }), [
            'x',
            { fr: 'X' },
          ]),
        ).toMatch(/row-level security|permission denied/);
      }
      // The private halves are nobody's to call.
      for (const who of [null, SUPERVISOR]) {
        await s.as(who);
        for (const call of [
          `private.request_course('{}')`,
          `private.public_courses()`,
          `private.course_status('ABCDEFGH')`,
          `private.move_course('${session}', current_date, null)`,
          `private.move_planned('camp', '${session}', current_date, null)`,
          `private.park_calendar(current_date, current_date)`,
          `private.request_status('ABCDEFGH')`,
        ]) {
          expect(await s.error(`select ${call}`), call).toContain(
            'permission denied',
          );
        }
      }
    }));
});

describe('asking for a course', () => {
  it('takes a place on a date, at the price the website shows', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      await s.as(null);
      const asked = await s.value<Asked>(ASK, [
        asking(course, { session, people: 3, day: day(3), slot: 'morning' }),
      ]);
      expect(asked).toMatchObject({
        people: 3,
        totalMillimes: courseTotal(
          { personMillimes: 50_000, groupMillimes: 400_000, maxPeople: 12 },
          'person',
          3,
        ),
      });
      const state = async () => {
        await s.as(null);
        return s.value('select public.request_status($1)', [asked.ref]);
      };
      const first = await state();
      expect(readRequestState(first)).toMatchObject({
        kind: 'course',
        title: { en: 'Trial' },
        day: day(10),
        dated: true,
        time: '09:00',
        people: 3,
        status: 'new',
      });
      expect(JSON.stringify(first)).not.toMatch(/Amira|20123456/);
      await s.as(SUPERVISOR);
      await s.count(`update public.course_request set status = 'confirmed'`);
      expect(await state()).toMatchObject({ status: 'confirmed' });
      await s.as(SUPERVISOR);
      await s.count('update public.course_session set starts_on = $1', [
        day(-3),
      ]);
      expect(await state()).toMatchObject({ status: 'done' });
      await s.as(SUPERVISOR);
      await s.count('update public.course_session set cancelled = true');
      expect(await state()).toMatchObject({ status: 'declined' });
      // A wished day and hour mean nothing once a date is chosen.
      await s.as(OWNER);
      expect(
        await s.rows('select wish_day, slot from public.course_request'),
      ).toEqual([{ wish_day: null, slot: 'any' }]);
    }));

  it('asks with no date, for a day they would like or none', () =>
    park.scenario(async (s) => {
      const { course } = await setUp(s, { person_millimes: null });
      await s.as(null);
      const wished = await s.value<Asked>(ASK, [
        asking(course, { day: day(20), slot: 'afternoon' }),
      ]);
      expect(wished.totalMillimes).toBeNull();
      const free = await s.value<Asked>(ASK, [asking(course)]);
      const state = async (ref: string) =>
        readRequestState(
          await s.value('select public.request_status($1)', [ref]),
        );
      expect(await state(wished.ref)).toMatchObject({
        day: day(20),
        dated: false,
        slot: 'afternoon',
        status: 'new',
      });
      expect(await state(free.ref)).toMatchObject({ day: null, dated: false });
    }));

  it('takes a group with its name, at the group’s price when it fits', () =>
    park.scenario(async (s) => {
      const { course } = await setUp(s);
      await s.as(null);
      const group = (people: number, organisation = 'Lycée') =>
        asking(course, { who: 'group', organisation, people });
      expect(await s.value(ASK, [group(12)])).toMatchObject({
        totalMillimes: 400_000,
      });
      expect(await s.value(ASK, [group(13)])).toMatchObject({
        totalMillimes: 650_000,
      });
      expect(await s.error(ASK, [group(5, ' ')])).toContain('bad-request');
    }));

  it('never gives more places than there are', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      const ask = (people: number, phone: string) =>
        asking(course, { session, people, phone });
      await s.as(null);
      await s.value(ASK, [ask(4, '+21620123456')]);
      expect(await s.error(ASK, [ask(3, '+21620123457')])).toContain('full');
      await s.value(ASK, [ask(2, '+21620123457')]);
      // Someone the team can't take gives their places back.
      await s.as(OWNER);
      await s.count(
        `update public.course_request set status = 'declined' where people = 4`,
      );
      await s.as(null);
      await s.value(ASK, [ask(3, '+21620123458')]);
    }));

  it('refuses a date that isn’t open, or another course’s', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      const other = await add(s, 'course', {
        slug: 'autre',
        title: { fr: 'Autre' },
        published: true,
      });
      await s.as(null);
      expect(await s.error(ASK, [asking(other, { session })])).toContain(
        'booking-closed',
      );
      for (const change of [
        'set published = false',
        `set kind = 'group', published = false`,
        'set cancelled = true',
        `set starts_on = current_date - 1`,
      ]) {
        await s.asAdmin();
        await s.rows('savepoint before');
        await s.rows(`update public.course_session ${change}`);
        await s.as(null);
        expect(
          await s.error(ASK, [asking(course, { session })]),
          change,
        ).toContain('booking-closed');
        await s.asAdmin();
        await s.rows('rollback to savepoint before');
      }
    }));

  it('refuses what doesn’t read, and a form with no puzzle solved', () =>
    park.scenario(async (s) => {
      const { course } = await setUp(s);
      await s.as(null);
      for (const bad of [
        { people: 0 },
        { people: 11 },
        { people: 'x' },
        { people: null },
        { who: 'robot' },
        { who: null },
        { name: ' ' },
        { phone: '20123456' },
        { phone: null },
        { day: day(-1) },
        { day: day(200) },
        { day: '2027-02-31' },
        { slot: 'night' },
        { lang: 'de' },
        { note: 'x'.repeat(601) },
        { course: 'nonsense' },
        { session: 'nonsense' },
      ]) {
        expect(
          await s.error(ASK, [asking(course, bad)]),
          JSON.stringify(bad),
        ).toContain('bad-request');
      }
      expect(
        await s.error('select public.request_course($1::jsonb)', [
          asking(course),
        ]),
      ).toContain('check-failed');
      expect(
        await s.error(`select public.request_course('[]', ${PROOF})`),
      ).toContain('bad-request');
    }));

  it('lets a phone ask five times a day', () =>
    park.scenario(async (s) => {
      const { course } = await setUp(s);
      await s.as(null);
      for (let i = 0; i < 5; i++) await s.value(ASK, [asking(course)]);
      expect(await s.error(ASK, [asking(course)])).toContain(
        'too-many-requests',
      );
    }));

  it('tells the phones that want courses, with nobody’s name', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      await s.asService();
      await s.value(`select public.push_keys('https://x.test/f', 'a', 'b')`);
      await s.as(SUPERVISOR);
      await s.value(
        `select public.save_push_device('https://fcm.googleapis.com/x',
          '${'B'.repeat(87)}', '${'a'.repeat(22)}', '{courses}', 'fr', '')`,
      );
      await s.as(null);
      await s.value(ASK, [asking(course, { session })]);
      await s.asAdmin();
      expect(
        await s.rows('select topic, facts from private.push_notice'),
      ).toEqual([
        {
          topic: 'courses',
          facts: {
            course,
            session,
            title: { fr: 'Essai', ar: 'تجربة', en: 'Trial' },
            people: 2,
            day: day(10),
          },
        },
      ]);
      const token = await s.value('select token from private.push_setup');
      await s.asService();
      expect(
        await s.value('select public.claim_notices($1)', [token]),
      ).toMatchObject([{ devices: [{ lang: 'fr' }] }]);
    }));
});

describe('the team’s side', () => {
  const guest = (over: Record<string, unknown> = {}) => ({
    session: null,
    who: 'person',
    organisation: '',
    name: 'Sami',
    phone: null,
    people: 1,
    day: null,
    slot: 'any',
    note: '',
    lang: 'ar',
    ...over,
  });
  const WRITE = 'select public.add_course_request($1, $2::jsonb)';

  it('adds a kind of course as data, with an address of its own', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(SUPERVISOR);
      const twice = { slug: 'essai', title: { fr: 'Encore' } };
      expect(
        await s.error(insert('course', twice), Object.values(twice)),
      ).toContain('duplicate key');
      for (const bad of [
        { slug: 'Pas Bon', title: { fr: 'A' } },
        { slug: 'a', title: { fr: ' ' } },
        { slug: 'a', title: { fr: 'A' }, published: true, archived: true },
      ]) {
        expect(
          await s.error(insert('course', bad), Object.values(bad)),
          JSON.stringify(bad),
        ).toContain('check constraint');
      }
      const next = await add(s, 'course', { slug: 'b', title: { fr: 'B' } });
      // Put away, never deleted.
      expect(await s.error('delete from public.course')).toContain(
        'permission denied',
      );
      const first = await s.value<string>(
        `select id from public.course where slug = 'essai'`,
      );
      await s.value('select public.order_courses($1)', [[next, first]]);
      expect(
        await s.rows('select slug from public.course order by position'),
      ).toEqual([{ slug: 'b' }, { slug: 'essai' }]);
      await s.asAdmin();
      expect(
        await s.rows(
          `select action from public.audit_log where table_name = 'course'`,
        ),
      ).toHaveLength(2);
    }));

  it('writes down who calls: confirmed on a date, waiting without one', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      await s.as(SUPERVISOR);
      await s.value(WRITE, [course, guest({ session, people: 9 })]);
      await s.value(WRITE, [course, guest({ day: day(4) })]);
      expect(
        await s.rows(
          `select status, source, people, total_millimes
           from public.course_request order by people desc`,
        ),
      ).toEqual([
        {
          status: 'confirmed',
          source: 'team',
          people: 9,
          total_millimes: 450_000,
        },
        { status: 'new', source: 'team', people: 1, total_millimes: 50_000 },
      ]);
      // Past its places, by the team: full for visitors, never below zero.
      await s.as(null);
      expect(
        await s.value(
          `select public.public_site() #> '{courses,0,sessions,0,placesLeft}'`,
        ),
      ).toBe(0);
      await s.as(SUPERVISOR);
      await s.count('update public.course_session set cancelled = true');
      expect(await s.error(WRITE, [course, guest({ session })])).toContain(
        'course-closed',
      );
    }));

  it('makes a date for a request, once, and confirms it there', () =>
    park.scenario(async (s) => {
      const { course } = await setUp(s);
      await s.as(null);
      await s.value(ASK, [
        asking(course, { who: 'group', organisation: 'Lycée', people: 20 }),
      ]);
      await s.as(SUPERVISOR);
      const id = await s.value<string>('select id from public.course_request');
      expect(
        await s.error(`update public.course_request set status = 'confirmed'`),
      ).toContain('check constraint');
      const plan = () =>
        s.value<string>('select public.plan_course_request($1, $2::jsonb)', [
          id,
          {
            kind: 'group',
            startsOn: day(30),
            days: 1,
            startsAt: '14:00',
            endsAt: '17:00',
            capacity: 20,
            published: true,
          },
        ]);
      const made = await plan();
      expect(await plan()).toBe(made);
      expect(
        await s.rows(
          `select s.kind, s.published, r.status
           from public.course_request r
           join public.course_session s on s.id = r.session_id
           where s.id = $1`,
          [made],
        ),
      ).toEqual([{ kind: 'group', published: false, status: 'confirmed' }]);
      // Called off: the same request gets a new date, not the old one.
      await s.count(
        'update public.course_session set cancelled = true where id = $1',
        [made],
      );
      const again = await plan();
      expect(again).not.toBe(made);
      expect(await plan()).toBe(again);
    }));

  it('keeps a request on a date of its own course', () =>
    park.scenario(async (s) => {
      const { course } = await setUp(s);
      const other = await add(s, 'course', {
        slug: 'autre',
        title: { fr: 'Autre' },
      });
      const elsewhere = await add(s, 'course_session', {
        course_id: other,
        kind: 'open',
        starts_on: day(3),
        starts_at: '09:00',
        ends_at: '10:00',
        capacity: 5,
      });
      await s.value(WRITE, [course, guest()]);
      expect(
        await s.error('update public.course_request set session_id = $1', [
          elsewhere,
        ]),
      ).toContain('foreign key');
    }));

  it('reprices a changed party, unless the team set its own price', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      await s.value(WRITE, [course, guest({ session })]);
      const total = () =>
        s.value('select total_millimes from public.course_request');
      await s.count('update public.course_request set people = 2');
      expect(await total()).toBe(100_000);
      await s.count(
        'update public.course_request set people = 3, total_millimes = 120000',
      );
      expect(await total()).toBe(120_000);
      await s.count(`update public.course_request set staff_note = 'x'`);
      expect(await total()).toBe(120_000);
      expect(
        await s.value('select handled_by from public.course_request'),
      ).toBe(OWNER);
    }));
});

describe('who came, and their certificate', () => {
  const NAMES = `insert into public.course_person (request_id, full_name)
    select id, x from public.course_request, unnest($1::text[]) x`;
  const GIVE = 'select public.give_course_certificates($1)';

  /** Three people confirmed on a two-day date that ends today. */
  async function held(s: Session): Promise<string> {
    const { course, session } = await setUp(s, {}, { starts_on: day(-1) });
    await s.value('select public.add_course_request($1, $2::jsonb)', [
      course,
      {
        session,
        who: 'person',
        name: 'Sami',
        people: 3,
        lang: 'fr',
      },
    ]);
    return session;
  }

  it('names whoever asked for themselves, and never more than asked', () =>
    park.scenario(async (s) => {
      await held(s);
      const names = async () =>
        (
          await s.rows<{ full_name: string }>(
            'select full_name from public.course_person order by full_name',
          )
        ).map((p) => p.full_name);
      expect(await names()).toEqual(['Sami']);
      expect(await s.error(NAMES, [['A', 'B', 'C']])).toContain(
        'more-names-than-people',
      );
      await s.count(NAMES, [['A', 'B']]);
      expect(await names()).toEqual(['A', 'B', 'Sami']);
      expect(
        await s.error('update public.course_request set people = 2'),
      ).toContain('more-names-than-people');
      await s.count(`delete from public.course_person where full_name = 'A'`);
      await s.count('update public.course_request set people = 2');
    }));

  it('gives a number to whoever came, once, and takes it back', () =>
    park.scenario(async (s) => {
      const session = await held(s);
      await s.as(SUPERVISOR);
      await s.count(NAMES, [['Lina', 'Rim']]);
      await s.count(
        `update public.course_person set came = full_name <> 'Rim'`,
      );
      expect(await s.value(GIVE, [session])).toBe(2);
      expect(await s.value(GIVE, [session])).toBe(0);
      const rows = await s.rows<{ full_name: string; certificate_no: string }>(
        `select full_name, certificate_no from public.course_person
         where certificate_no is not null order by full_name`,
      );
      expect(rows.map((r) => r.full_name)).toEqual(['Lina', 'Sami']);
      expect(new Set(rows.map((r) => r.certificate_no)).size).toBe(2);
      // Only the function numbers them, and a holder stays on the list.
      expect(
        await s.error(
          `update public.course_person set certificate_no = 'ABCDEFGH'`,
        ),
      ).toContain('permission denied');
      expect(
        await s.count(
          `delete from public.course_person where full_name = 'Lina'`,
        ),
      ).toBe(0);
      // Marked by mistake: the number goes with the mark.
      await s.count(
        `update public.course_person set came = false where full_name = 'Lina'`,
      );
      expect(
        await s.value(
          `select certificate_no from public.course_person where full_name = 'Lina'`,
        ),
      ).toBeNull();
    }));

  it('gives none before the end, for a course without them, or called off', () =>
    park.scenario(async (s) => {
      const session = await held(s);
      await s.count('update public.course_person set came = true');
      for (const change of [
        `update public.course_session set starts_on = current_date + 3`,
        'update public.course_session set cancelled = true',
        'update public.course set certificate = false',
      ]) {
        await s.rows('savepoint before');
        await s.rows(change);
        expect(await s.error(GIVE, [session]), change).toContain(
          'no-certificates',
        );
        await s.rows('rollback to savepoint before');
      }
    }));

  it('starts the marks again on another date, unless certified', () =>
    park.scenario(async (s) => {
      const session = await held(s);
      const course = await s.value<string>('select id from public.course');
      const next = await add(s, 'course_session', {
        course_id: course,
        kind: 'open',
        starts_on: day(3),
        starts_at: '09:00',
        ends_at: '10:00',
        capacity: 5,
      });
      const move = 'update public.course_request set session_id = $1';
      await s.count('update public.course_person set came = true');
      await s.rows('savepoint before');
      await s.count(move, [next]);
      expect(await s.value('select came from public.course_person')).toBeNull();
      await s.rows('rollback to savepoint before');
      await s.value(GIVE, [session]);
      expect(await s.error(move, [next])).toContain('has-certificates');
    }));

  it('forgets them a year after the course, with their numbers', () =>
    park.scenario(async (s) => {
      await held(s);
      const left = () =>
        s.value(`select (select count(*) from public.course_request)::int
          + (select count(*) from public.course_person)::int`);
      await s.asAdmin();
      await s.rows(
        `update public.course_request set created_at = now() - interval '400 days'`,
      );
      await s.rows('select private.forget_old_visitors()');
      expect(await left()).toBe(2);
      await s.rows(
        'update public.course_session set starts_on = current_date - 370',
      );
      await s.rows('select private.forget_old_visitors()');
      expect(await left()).toBe(0);
    }));
});

describe('on the calendar', () => {
  const calendar = async (s: Session) =>
    readParkCalendar(
      await s.value('select public.park_calendar($1, $2)', [day(-5), day(60)]),
    )?.items.filter((i) => i.type === 'course');
  const MOVE = 'select public.move_planned($1, $2, $3, $4)';

  it('shows its dates to whoever may manage them, and to no one else', () =>
    park.scenario(async (s) => {
      const { course, session } = await setUp(s);
      await s.as(null);
      await s.value(ASK, [asking(course, { session })]);
      await s.as(SUPERVISOR);
      expect(await calendar(s)).toEqual([
        {
          type: 'course',
          id: session,
          title: 'Essai',
          from: day(10),
          to: day(11),
          at: '09:00',
          until: '12:00',
          people: 2,
          cancelled: false,
          capacity: 6,
          group: false,
          published: true,
          place: 'Salle',
          instructor: 'Formateur',
          toAnswer: 1,
        },
      ]);
      await s.as(OPERATOR);
      expect(await calendar(s)).toEqual([]);
      await s.as(null);
      expect(
        await s.error(
          'select public.park_calendar(current_date, current_date)',
        ),
      ).toContain('permission denied');
    }));

  it('moves a date with its length, not back, not begun, not by anyone', () =>
    park.scenario(async (s) => {
      const { session } = await setUp(s);
      await s.as(SUPERVISOR);
      await s.rows(MOVE, ['course', session, day(20), '14:30']);
      expect(await calendar(s)).toMatchObject([
        { from: day(20), to: day(21), at: '14:30', until: '17:30' },
      ]);
      await s.rows(MOVE, ['course', session, day(21), '22:00']);
      expect(await calendar(s)).toMatchObject([
        { from: day(21), at: '22:00', until: '23:59' },
      ]);
      expect(await s.error(MOVE, ['course', session, day(-1), null])).toContain(
        'past-day',
      );
      // The others still move through the same call.
      expect(await s.error(MOVE, ['camp', session, day(9), null])).toContain(
        'not-there',
      );
      await s.as(OPERATOR);
      expect(await s.error(MOVE, ['course', session, day(9), null])).toContain(
        'not-allowed',
      );
      await s.as(SUPERVISOR);
      await s.count('update public.course_session set starts_on = $1', [
        day(-1),
      ]);
      expect(await s.error(MOVE, ['course', session, day(9), null])).toContain(
        'has-begun',
      );
    }));
});
