import { type CalendarItem, readParkCalendar } from '@ah/products/gabes/domain';
import {
  DEFAULT_SITE_CONTENT,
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

/** The calendar (ADR-0051): one call, by rights; writing and moving. */
let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

/** A day from today at the park, as the database counts it. */
const day = (n: number) =>
  new Date(Date.now() + n * 864e5 + 3_600_000).toISOString().slice(0, 10);

async function calendar(s: Session, from = -5, to = 60) {
  const raw = await s.value('select public.park_calendar($1, $2)', [
    day(from),
    day(to),
  ]);
  const c = readParkCalendar(raw);
  if (!c) throw new Error('Not a calendar');
  return c;
}
const find = async <T extends CalendarItem['type']>(s: Session, type: T) =>
  (await calendar(s)).items.filter(
    (i): i is Extract<CalendarItem, { type: T }> => i.type === type,
  );

const FILM = 'f8000000-0000-4000-8000-00000000000a';

async function plan(s: Session): Promise<void> {
  await s.asAdmin();
  await s.rows(
    `insert into public.screening
       (id, title, starts_at, capacity, licence_ref, published)
     values ($1, 'Sa7bak Rajel',
       ($2::date + time '20:30') at time zone 'Africa/Tunis', 40, 'L-1', true)`,
    [FILM, day(7)],
  );
  await s.as(OWNER);
  await s.rows(
    `insert into public.camp
       (title, kind, starts_on, nights, arrive, leave, capacity)
     values ('Nuit', 'open', $1, 2, '17:00', '11:00', 20)`,
    [day(3)],
  );
  await s.rows(
    `insert into public.park_event
       (title, kind, starts_on, ends_on, starts_at, ends_at)
     values ('Concert', 'public', $1, $1, '19:00', '22:30'),
            ('Travaux', 'works', $2, $3, null, null)`,
    [day(5), day(10), day(12)],
  );
}

const ask = (s: Session, n = 4) =>
  s.value<string>(
    `select public.request_reservation(jsonb_build_object(
       'kind', 'family', 'day', $1::text, 'slot', 'evening', 'people', 6,
       'name', 'Amira', 'phone', '+21620123456', 'lang', 'fr'), ${PROOF})`,
    [day(n)],
  );

describe('one call for everything', () => {
  it('gives each kind its days, hours and people, at the park’s clock', () =>
    park.scenario(async (s) => {
      await plan(s);
      await s.as(null);
      await ask(s);
      await s.as(OWNER);
      const { items } = await calendar(s);
      const short = items
        .map((i) => `${i.type} ${i.title} ${i.from}..${i.to} ${i.at}`)
        .sort();
      expect(short).toEqual(
        [
          `camp Nuit ${day(3)}..${day(5)} 17:00`,
          `event Concert ${day(5)}..${day(5)} 19:00`,
          `event Travaux ${day(10)}..${day(12)} null`,
          `film Sa7bak Rajel ${day(7)}..${day(7)} 20:30`,
          `visit Amira ${day(4)}..${day(4)} null`,
        ].sort(),
      );
      expect(items.find((i) => i.type === 'visit')).toMatchObject({
        people: 6,
        status: 'new',
        source: 'online',
        phone: '+21620123456',
      });
    }));

  it('gives a person only what their role opens', () =>
    park.scenario(async (s) => {
      await plan(s);
      await s.as(null);
      await ask(s);
      const kinds = async (who: string) => {
        await s.as(who);
        return [
          ...new Set((await calendar(s)).items.map((i) => i.type)),
        ].sort();
      };
      expect(await kinds(SUPERVISOR)).toEqual([
        'camp',
        'event',
        'film',
        'visit',
      ]);
      // An operator sees the team's events, and no visitor's name.
      expect(await kinds(OPERATOR)).toEqual(['event']);
      for (const who of [FORMER, null]) {
        await s.as(who);
        expect(
          await s.error('select public.park_calendar($1, $2)', [
            day(0),
            day(9),
          ]),
        ).toMatch(/not-allowed|permission denied/);
      }
    }));

  it('takes what overlaps the period, and refuses a silly one', () =>
    park.scenario(async (s) => {
      await plan(s);
      // The camp began before this window, and is still on in it.
      expect((await calendar(s, 4, 4)).items.map((i) => i.title)).toEqual([
        'Nuit',
      ]);
      for (const [from, to] of [
        [5, 2],
        [0, 400],
      ]) {
        expect(
          await s.error('select public.park_calendar($1, $2)', [
            day(from),
            day(to),
          ]),
        ).toContain('bad-range');
      }
    }));

  it('shows the open day the site has, and not a request that is a camp', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      await s.value('select public.publish_site($1::jsonb)', [
        {
          ...DEFAULT_SITE_CONTENT,
          openDay: {
            ...DEFAULT_SITE_CONTENT.openDay,
            enabled: true,
            day: day(20),
            from: '10:00',
            to: '18:00',
            limit: 300,
            perSignup: 6,
            title: { fr: 'Portes ouvertes', ar: '', en: '' },
          },
        },
      ]);
      await s.as(null);
      const ref = await ask(s);
      await s.as(OWNER);
      expect(await find(s, 'openday')).toMatchObject([
        { title: 'Portes ouvertes', from: day(20), at: '10:00', capacity: 300 },
      ]);
      expect(await find(s, 'visit')).toHaveLength(1);
      await s.value(
        `select public.camp_from_request(
           (select id from public.reservation_request where ref = $1), 'A', 1)`,
        [ref],
      );
      expect(await find(s, 'visit')).toEqual([]);
      expect(await find(s, 'camp')).toMatchObject([{ group: true, people: 6 }]);
    }));
});

describe('the team’s own events', () => {
  it('are planned by those who answer bookings, and seen by all', () =>
    park.scenario(async (s) => {
      const add = `insert into public.park_event (title, kind, starts_on, ends_on)
        values ('Réunion', 'team', current_date + 1, current_date + 1)`;
      await s.as(SUPERVISOR);
      expect(await s.count(add)).toBe(1);
      await s.as(OPERATOR);
      expect(await s.error(add)).toContain('row-level security');
      expect(await s.value('select count(*)::int from public.park_event')).toBe(
        1,
      );
      expect(await s.count('delete from public.park_event')).toBe(0);
      await s.as(null);
      expect(await s.error('select * from public.park_event')).toContain(
        'permission denied',
      );
      await s.as(OWNER);
      expect(await s.count('delete from public.park_event')).toBe(1);
      await s.asAdmin();
      expect(
        await s.rows(
          `select action from public.audit_log
           where table_name = 'park_event' order by id`,
        ),
      ).toEqual([{ action: 'insert' }, { action: 'delete' }]);
    }));

  it('refuses days or hours that make no sense', () =>
    park.scenario(async (s) => {
      await s.as(OWNER);
      for (const [from, to, at, until] of [
        [5, 4, null, null],
        [5, 80, null, null],
        [5, 5, '20:00', '19:00'],
        [5, 5, null, '19:00'],
      ]) {
        expect(
          await s.error(
            `insert into public.park_event
               (title, kind, starts_on, ends_on, starts_at, ends_at)
             values ('X', 'other', $1, $2, $3, $4)`,
            [day(from as number), day(to as number), at, until],
          ),
        ).toContain('park_event');
      }
      // Past midnight is the next day, and fine.
      expect(
        await s.count(
          `insert into public.park_event
             (title, kind, starts_on, ends_on, starts_at, ends_at)
           values ('Nuit', 'public', $1, $2, '22:00', '02:00')`,
          [day(5), day(6)],
        ),
      ).toBe(1);
    }));
});

describe('a booking the team writes down', () => {
  const booking = (over: object = {}) => ({
    kind: 'school',
    day: day(6),
    slot: 'morning',
    at: '09:30',
    people: 28,
    name: 'Lycée',
    phone: null,
    activities: ['accrobranche'],
    note: '',
    lang: 'ar',
    ...over,
  });
  const add = 'select public.add_team_booking($1::jsonb)';

  it('is confirmed at once, with its hour, and tells nobody', () =>
    park.scenario(async (s) => {
      await s.asService();
      await s.value(`select public.push_keys('https://x.test/f', 'a', 'b')`);
      await s.as(SUPERVISOR);
      await s.value(
        `select public.save_push_device('https://fcm.googleapis.com/x',
          '${'B'.repeat(87)}', '${'a'.repeat(22)}', '{requests}', 'fr', '')`,
      );
      await s.value(add, [booking()]);
      const [visit] = await find(s, 'visit');
      expect(visit).toMatchObject({
        title: 'Lycée',
        at: '09:30',
        status: 'confirmed',
        source: 'team',
        phone: null,
        cancelled: false,
      });
      // The visitor's own check page says the hour too.
      await s.as(null);
      expect(
        readRequestState(
          await s.value('select public.request_status($1)', [visit.ref]),
        ),
      ).toMatchObject({ time: '09:30', status: 'confirmed' });
      await s.asAdmin();
      expect(
        await s.value('select count(*)::int from private.push_notice'),
      ).toBe(0);
      // One asked on the website still does.
      await s.as(null);
      await ask(s);
      await s.asAdmin();
      expect(
        await s.value('select count(*)::int from private.push_notice'),
      ).toBe(1);
    }));

  it('refuses the past, an operator, and an online one with no number', () =>
    park.scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await s.error(add, [booking()])).toContain('not-allowed');
      await s.as(OWNER);
      expect(await s.error(add, [booking({ day: day(-2) })])).toContain(
        'past-day',
      );
      expect(await s.error(add, [booking({ people: 0 })])).toContain(
        'reservation_request',
      );
      await s.asAdmin();
      expect(
        await s.error(
          `insert into public.reservation_request
             (ref, kind, day, slot, people, name, lang)
           values ('ABCDEFGH', 'family', current_date, 'any', 1, 'X', 'fr')`,
        ),
      ).toContain('phone_online');
    }));

  it('may be moved and given an hour by those who answer bookings', () =>
    park.scenario(async (s) => {
      await s.as(null);
      await ask(s);
      const move = `update public.reservation_request
        set day = current_date + 9, slot = 'morning', agreed_time = '10:15'`;
      await s.as(OPERATOR);
      expect(await s.count(move)).toBe(0);
      await s.as(SUPERVISOR);
      expect(await s.count(move)).toBe(1);
      expect(await find(s, 'visit')).toMatchObject([{ at: '10:15' }]);
      expect(
        await s.error(`update public.reservation_request set ref = 'X'`),
      ).toContain('permission denied');
    }));
});

describe('moving to another day', () => {
  const move = 'select public.move_planned($1, $2, $3, $4)';

  it('takes a film to its new day at the same hour, or another', () =>
    park.scenario(async (s) => {
      await plan(s);
      await s.asAdmin();
      await s.rows(
        `insert into public.cinema_booking
           (code, screening_id, seats, people, name, phone, lang, pay_by)
         values ('ABCDEFGH', $1, '{deck:A1}', 1, 'A', '+21620123456', 'fr',
           now() + interval '6 days')`,
        [FILM],
      );
      await s.as(SUPERVISOR);
      await s.rows(move, ['film', FILM, day(9), null]);
      expect(await find(s, 'film')).toMatchObject([
        { from: day(9), at: '20:30' },
      ]);
      await s.rows(move, ['film', FILM, day(2), '21:15']);
      expect(await find(s, 'film')).toMatchObject([
        { from: day(2), at: '21:15' },
      ]);
      // Sooner than they had to pay: they pay by the start.
      expect(
        await s.value(
          `select b.pay_by = s.starts_at from public.cinema_booking b
           join public.screening s on s.id = b.screening_id`,
        ),
      ).toBe(true);
    }));

  it('keeps a camp’s nights and an event’s length', () =>
    park.scenario(async (s) => {
      await plan(s);
      const [camp] = await find(s, 'camp');
      await s.rows(move, ['camp', camp.id, day(30), null]);
      expect(await find(s, 'camp')).toMatchObject([
        { from: day(30), to: day(32), at: '17:00' },
      ]);
      const events = async () =>
        new Map((await find(s, 'event')).map((e) => [e.title, e]));
      const before = await events();
      await s.rows(move, [
        'event',
        before.get('Travaux')?.id,
        day(20),
        '08:00',
      ]);
      await s.rows(move, [
        'event',
        before.get('Concert')?.id,
        day(21),
        '17:00',
      ]);
      const after = await events();
      // All day stays all day, whatever hour is given.
      expect(after.get('Travaux')).toMatchObject({
        from: day(20),
        to: day(22),
        at: null,
      });
      expect(after.get('Concert')).toMatchObject({
        from: day(21),
        at: '17:00',
        until: '20:30',
      });
      // Its end stays in the day it is on.
      await s.rows(move, [
        'event',
        before.get('Concert')?.id,
        day(21),
        '22:00',
      ]);
      expect((await events()).get('Concert')?.until).toBe('23:59');
      await s.rows(move, [
        'event',
        before.get('Concert')?.id,
        day(21),
        '23:59',
      ]);
      expect((await events()).get('Concert')).toMatchObject({
        at: '23:59',
        until: null,
      });
    }));

  it('refuses the past, what has begun, what is off, and no right', () =>
    park.scenario(async (s) => {
      await plan(s);
      const [camp] = await find(s, 'camp');
      const refused = async (
        type: string,
        id: string,
        to: number,
        why: string,
      ) =>
        expect(await s.error(move, [type, id, day(to), null])).toContain(why);
      await refused('camp', camp.id, -2, 'past-day');
      await refused('openday', camp.id, 3, 'bad-type');
      await refused('film', camp.id, 3, 'not-there');
      await s.asAdmin();
      await s.rows(
        `update public.screening set starts_at = now() - interval '1 hour'`,
      );
      await s.rows('update public.camp set starts_on = current_date - 1');
      await s.as(OWNER);
      await refused('film', FILM, 3, 'has-begun');
      await refused('camp', camp.id, 3, 'has-begun');
      await s.count(
        `update public.camp set cancelled = true, starts_on = current_date + 5`,
      );
      await refused('camp', camp.id, 9, 'not-there');
      await s.as(OPERATOR);
      await refused('camp', camp.id, 9, 'not-allowed');
      await s.as(null);
      expect(await s.error(move, ['camp', camp.id, day(9), null])).toContain(
        'permission denied',
      );
    }));
});
