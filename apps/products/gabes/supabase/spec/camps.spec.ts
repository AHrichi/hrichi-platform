import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  campTotal,
  DEFAULT_CAMP_SETTINGS,
  readPublicSite,
  readRequestState,
} from '@ah/products/gabes/domain/site';
import {
  openParkDb,
  OPERATOR,
  OWNER,
  type ParkDb,
  PROOF,
  type Session,
  SUPERVISOR,
} from './park-db';

/** Camping (ADR-0050): what visitors and the team can and can't do. */
let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

const SITE = {
  ...DEFAULT_CAMP_SETTINGS,
  published: true,
  capacity: 40,
  windLimitKmh: 45,
  pitches: [
    { id: 'p1', name: 'T1', kind: 'tent', sleeps: 4, out: false },
    { id: 'p2', name: 'T2', kind: 'tent', sleeps: 4, out: false },
  ],
  extras: [
    {
      id: 'bag',
      name: { fr: 'Duvet', ar: '', en: 'Sleeping bag' },
      priceMillimes: 5_000,
    },
    { id: 'mat', name: { fr: 'Matelas', ar: '', en: '' }, priceMillimes: null },
  ],
};

/** The site set up, and one open camp in ten days, on the website. */
async function setUp(
  s: Session,
  camp: Record<string, unknown> = {},
  site: unknown = SITE,
): Promise<string> {
  await s.as(OWNER);
  await s.count('update public.camp_site set body = $1::jsonb where id', [
    site,
  ]);
  const c = {
    title: 'Nuit d’hiver',
    kind: 'open',
    starts_on: new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10),
    nights: 2,
    arrive: '17:00',
    leave: '11:00',
    capacity: 10,
    adult_millimes: 60_000,
    child_millimes: 40_000,
    published: true,
    ...camp,
  };
  const keys = Object.keys(c);
  return s.value<string>(
    `insert into public.camp (${keys.join(', ')})
     values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    Object.values(c),
  );
}

const bookSql = (
  camp: string,
  over: Partial<{
    adults: number;
    children: number;
    extras: string;
    phone: string;
    name: string;
    proof: string;
  }> = {},
) => {
  const v = {
    adults: 2,
    children: 1,
    extras: '{}',
    phone: '+21620123456',
    name: 'Amira',
    proof: PROOF,
    ...over,
  };
  return `select public.book_camp('${camp}', ${v.adults}, ${v.children}, false,
    '${v.extras}', '${v.name}', '${v.phone}', '', 'fr', ${v.proof})`;
};

interface Booked {
  ref: string;
  people: number;
  totalMillimes: number | null;
}

describe('what a visitor sees', () => {
  it('gets the open camps and the site’s rules, not its tents or limits', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      await s.as(null);
      await s.value(bookSql(camp));
      const raw = await s.value<{ camping: { site: object } }>(
        'select public.public_site()',
      );
      const { camping } = readPublicSite(raw);
      expect(camping?.camps).toEqual([
        expect.objectContaining({
          id: camp,
          title: 'Nuit d’hiver',
          nights: 2,
          arrive: '17:00',
          leave: '11:00',
          adultMillimes: 60_000,
          placesLeft: 7,
          bookable: true,
        }),
      ]);
      expect(camping?.site.extras).toHaveLength(2);
      expect(Object.keys(raw.camping.site)).not.toEqual(
        expect.arrayContaining(['pitches']),
      );
      expect(JSON.stringify(raw)).not.toMatch(/windLimitKmh|Amira|20123456/);
      // The rest of the site's answer is still there.
      expect(Object.keys(raw)).toEqual(
        expect.arrayContaining(['version', 'week', 'prices', 'screenings']),
      );
    }));

  it('sees nothing until the owner shows it, and never a group’s camp', () =>
    park.scenario(async (s) => {
      await setUp(s, {}, { ...SITE, published: false });
      await s.as(null);
      expect(
        await s.value(`select public.public_site() -> 'camping'`),
      ).toBeNull();
      await s.as(OWNER);
      await s.count('update public.camp_site set body = $1::jsonb where id', [
        SITE,
      ]);
      await s.count(`update public.camp set cancelled = true`);
      await setUp(s, { kind: 'group', published: false, title: 'Lycée' });
      expect(
        await s.error(`update public.camp set published = true
          where kind = 'group'`),
      ).toContain('camp');
      await s.as(null);
      expect(
        await s.value(`select public.public_site() -> 'camping' -> 'camps'`),
      ).toEqual([]);
    }));

  it('reaches no table, and the team’s calls refuse them', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      for (const who of [null, OPERATOR]) {
        await s.as(who);
        for (const table of [
          'camp_site',
          'camp',
          'camp_booking',
          'camp_roll_call',
        ]) {
          if (who === null) {
            expect(await s.error(`select * from public.${table}`)).toContain(
              'permission denied',
            );
          } else {
            expect(await s.rows(`select * from public.${table}`)).toEqual([]);
          }
        }
        for (const call of [
          `public.save_camp_plan('${camp}', '{}', 0)`,
          `public.add_camp_booking('${camp}', '{"name": "x"}')`,
          `public.camp_from_request('${camp}', 'x', 1)`,
        ]) {
          expect(await s.error(`select ${call}`), call).toMatch(
            /not-allowed|permission denied/,
          );
        }
      }
    }));
});

describe('booking a camp', () => {
  it('counts the price as the website shows it, and follows the reference', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      await s.as(null);
      const booked = await s.value<Booked>(
        bookSql(camp, { extras: '{"bag": 3}' }),
      );
      expect(booked).toMatchObject({ people: 3 });
      expect(booked.totalMillimes).toBe(
        campTotal(
          { adultMillimes: 60_000, childMillimes: 40_000 },
          SITE.extras,
          { adults: 2, children: 1, extras: { bag: 3 } },
        ),
      );
      const state = () =>
        s.value('select public.request_status($1)', [booked.ref]);
      expect(readRequestState(await state())).toMatchObject({
        kind: 'camp',
        people: 3,
        status: 'new',
      });
      expect(JSON.stringify(await state())).not.toMatch(/Amira|20123456/);
      await s.as(SUPERVISOR);
      await s.count(`update public.camp_booking set status = 'confirmed'`);
      await s.as(null);
      expect(await state()).toMatchObject({ status: 'confirmed' });
      // No total rather than a wrong one, when a price isn't set.
      expect(
        await s.value(
          bookSql(camp, { extras: '{"mat": 1}', phone: '+21620123457' }),
        ),
      ).toMatchObject({ totalMillimes: null });
    }));

  it('never sells more places than there are', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s, { capacity: 5 });
      await s.as(null);
      await s.value(bookSql(camp));
      expect(await s.error(bookSql(camp, { phone: '+21620123457' }))).toContain(
        'full',
      );
      await s.value(
        bookSql(camp, { adults: 2, children: 0, phone: '+21620123457' }),
      );
      // A cancelled booking gives its places back.
      await s.as(OWNER);
      await s.count(
        `update public.camp_booking set status = 'cancelled' where adults + children = 3`,
      );
      await s.as(null);
      await s.value(bookSql(camp, { phone: '+21620123458' }));
    }));

  it('refuses what isn’t open: hidden, cancelled, begun, a group’s', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      const closed = async (change: string) => {
        await s.asAdmin();
        await s.rows('savepoint before');
        await s.rows(change);
        await s.as(null);
        expect(await s.error(bookSql(camp)), change).toContain(
          'booking-closed',
        );
        await s.asAdmin();
        await s.rows('rollback to savepoint before');
      };
      await closed('update public.camp set published = false');
      await closed('update public.camp set cancelled = true');
      await closed('update public.camp set starts_on = current_date - 1');
      await closed(`update public.camp set kind = 'group', published = false`);
      await closed(
        `update public.camp_site set body = body || '{"published": false}'`,
      );
    }));

  it('refuses a bad party, unknown extras, a bad phone, and no puzzle', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s, { capacity: 100 });
      await s.as(null);
      for (const bad of [
        { adults: 0, children: 2 },
        { adults: 1, children: -1 },
        { adults: 15, children: 6 },
        { extras: '{"boat": 1}' },
        { extras: '{"bag": -1}' },
        { extras: '{"bag": 1.5}' },
        { extras: '{"bag": 60}' },
        { extras: '[]' },
        { phone: '20123456' },
        { name: ' ' },
      ]) {
        expect(
          await s.error(bookSql(camp, bad)),
          JSON.stringify(bad),
        ).toContain('bad-request');
      }
      expect(await s.error(bookSql(camp, { proof: 'null' }))).toContain(
        'check-failed',
      );
    }));

  it('lets a phone book twice for a camp, not a third time', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s, { capacity: 100 });
      await s.as(null);
      await s.value(bookSql(camp));
      await s.value(bookSql(camp));
      expect(await s.error(bookSql(camp))).toContain('too-many-bookings');
    }));

  it('tells the phones that want camps, with nobody’s name', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      await s.asService();
      await s.value(`select public.push_keys('https://x.test/f', 'a', 'b')`);
      await s.as(SUPERVISOR);
      await s.value(
        `select public.save_push_device('https://fcm.googleapis.com/x',
          '${'B'.repeat(87)}', '${'a'.repeat(22)}', '{camps}', 'fr', '')`,
      );
      await s.as(null);
      await s.value(bookSql(camp));
      await s.asAdmin();
      const [notice] = await s.rows<{ topic: string; facts: object }>(
        'select topic, facts from private.push_notice',
      );
      expect(notice).toMatchObject({
        topic: 'camps',
        facts: { camp, title: 'Nuit d’hiver', people: 3 },
      });
      const token = await s.value('select token from private.push_setup');
      await s.asService();
      expect(
        await s.value('select public.claim_notices($1)', [token]),
      ).toMatchObject([{ devices: [{ lang: 'fr' }] }]);
    }));
});

describe('the team’s side', () => {
  const guest = (over: object = {}) => ({
    name: 'Lycée de Gabès',
    phone: null,
    adults: 3,
    children: 27,
    ownTent: false,
    extras: { bag: 2 },
    note: '',
    lang: 'ar',
    ...over,
  });

  it('writes down who calls, past the limit if it must, confirmed', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      await s.as(SUPERVISOR);
      const id = await s.value(
        'select public.add_camp_booking($1, $2::jsonb)',
        [camp, guest()],
      );
      const [row] = await s.rows(
        'select id, status, source, total_millimes, phone from public.camp_booking',
      );
      expect(row).toEqual({
        id,
        status: 'confirmed',
        source: 'team',
        total_millimes: 3 * 60_000 + 27 * 40_000 + 10_000,
        phone: null,
      });
      expect(
        await s.error('select public.add_camp_booking($1, $2::jsonb)', [
          camp,
          guest({ extras: { boat: 1 } }),
        ]),
      ).toContain('bad-extras');
      // No name on the public side of it: full, not less than zero.
      await s.as(null);
      expect(
        await s.value(
          `select public.public_site() #> '{camping,camps,0,placesLeft}'`,
        ),
      ).toBe(0);
    }));

  it('reprices a changed party, unless the team set its own price', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      await s.value('select public.add_camp_booking($1, $2::jsonb)', [
        camp,
        guest({ adults: 1, children: 0, extras: {} }),
      ]);
      const total = () =>
        s.value('select total_millimes from public.camp_booking');
      await s.count('update public.camp_booking set adults = 2');
      expect(await total()).toBe(120_000);
      await s.count(
        'update public.camp_booking set adults = 3, total_millimes = 150000',
      );
      expect(await total()).toBe(150_000);
      await s.count(`update public.camp_booking set pitches = '{p1}'`);
      expect(await total()).toBe(150_000);
      await s.count(`update public.camp_booking set status = 'cancelled'`);
      expect(await s.value('select pitches from public.camp_booking')).toEqual(
        [],
      );
    }));

  it('saves a plan only over the one that was read', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      const save = `select public.save_camp_plan('${camp}', '{"checks": []}', $1)`;
      expect(await s.value(save, [0])).toBe(1);
      expect(await s.error(save, [0])).toContain('plan-changed');
      expect(await s.value(save, [1])).toBe(2);
      // Only through the function: a direct write could undo another's.
      expect(await s.error(`update public.camp set plan = '{}'`)).toContain(
        'permission denied',
      );
      // A tick on a list isn't a change worth the audit log.
      await s.asAdmin();
      expect(
        await s.value(
          `select count(*)::int from public.audit_log where table_name = 'camp'`,
        ),
      ).toBe(1);
    }));

  it('writes a roll call once, as yourself, for good', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      await s.as(SUPERVISOR);
      await s.count(
        `insert into public.camp_roll_call
           (id, camp_id, kind, counts, present, expected)
         values (gen_random_uuid(), $1, 'evening', '{"b": 3}', 3, 4)`,
        [camp],
      );
      expect(
        await s.rows('select by_name, recorded_by from public.camp_roll_call'),
      ).toEqual([{ by_name: 'Supervisor', recorded_by: SUPERVISOR }]);
      for (const change of [
        'update public.camp_roll_call set present = 4',
        'delete from public.camp_roll_call',
      ]) {
        expect(await s.error(change)).toContain('permission denied');
      }
    }));

  it('makes a group’s camp from its request, once', () =>
    park.scenario(async (s) => {
      await setUp(s);
      await s.as(null);
      const ref = await s.value<string>(
        `select public.request_reservation(jsonb_build_object(
           'kind', 'school', 'day', current_date + 30, 'slot', 'any',
           'people', 28, 'name', 'Lycée', 'phone', '+21620123456',
           'lang', 'ar', 'nights', 2,
           'activities', jsonb_build_array('camping')), ${PROOF})`,
      );
      await s.as(OWNER);
      const [request] = await s.rows<{ id: string; nights: number }>(
        'select id, nights from public.reservation_request where ref = $1',
        [ref],
      );
      expect(request.nights).toBe(2);
      const make = () =>
        s.value(`select public.camp_from_request($1, 'Lycée de Gabès', 2)`, [
          request.id,
        ]);
      const camp = await make();
      expect(await make()).toBe(camp);
      expect(
        await s.rows(
          `select c.kind, c.nights, c.capacity, c.published, b.name, b.adults,
             b.status, r.status as request
           from public.camp c
           join public.camp_booking b on b.camp_id = c.id
           join public.reservation_request r on r.camp_id = c.id
           where c.id = $1`,
          [camp],
        ),
      ).toEqual([
        {
          kind: 'group',
          nights: 2,
          capacity: 28,
          published: false,
          name: 'Lycée',
          adults: 28,
          status: 'confirmed',
          request: 'confirmed',
        },
      ]);
    }));

  it('refuses a request for too many nights, and takes one for none', () =>
    park.scenario(async (s) => {
      await s.as(null);
      const ask = (nights: string) =>
        `select public.request_reservation(jsonb_build_object(
           'kind', 'family', 'day', current_date + 3, 'people', 4,
           'name', 'A', 'phone', '+21620123456', 'lang', 'fr' ${nights}), ${PROOF})`;
      expect(await s.error(ask(`, 'nights', 40`))).toContain('bad-request');
      expect(await s.value(ask(''))).toMatch(/^[A-Z2-9]{8}$/);
    }));

  it('forgets campers a year after', () =>
    park.scenario(async (s) => {
      const camp = await setUp(s);
      await s.value('select public.add_camp_booking($1, $2::jsonb)', [
        camp,
        guest(),
      ]);
      await s.asAdmin();
      await s.rows('select private.forget_old_visitors()');
      const left = () =>
        s.value('select count(*)::int from public.camp_booking');
      expect(await left()).toBe(1);
      await s.rows('update public.camp set starts_on = current_date - 370');
      await s.rows('select private.forget_old_visitors()');
      expect(await left()).toBe(0);
    }));
});

describe('Supabase’s own rule', () => {
  // Its API roles run with `safeupdate`, which PGlite doesn't have: an
  // update or delete with no WHERE fails there with 21000, and only there.
  it('no function updates or deletes without a where', () => {
    const folder = join(import.meta.dirname, '../migrations');
    for (const file of readdirSync(folder).filter((f) => f > '20261227')) {
      const sql = readFileSync(join(folder, file), 'utf8').replace(
        /--.*$/gm,
        '',
      );
      for (const statement of sql.split(/;|\bas mine\b/)) {
        const write =
          /\b(?:update (?:public|private)\.\w+|delete from)\b[\s\S]*/i.exec(
            statement,
          )?.[0];
        if (write) expect(write, `${file}: ${write}`).toMatch(/\bwhere\b/i);
      }
    }
  });
});
