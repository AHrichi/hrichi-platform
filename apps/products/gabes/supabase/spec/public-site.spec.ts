import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { DEFAULT_SITE_CONTENT } from '@ah/products/gabes/domain/site';

/**
 * The public website's functions (ADR-0041), against the migrations as
 * they are: what a visitor with the anonymous key can and can't do.
 */

const root = join(import.meta.dirname, '..');

const OWNER = 'a0000000-0000-4000-8000-0000000000a1';
const SUPERVISOR = 'a0000000-0000-4000-8000-0000000000a2';
const OPERATOR = 'a0000000-0000-4000-8000-0000000000a3';
const FORMER = 'a0000000-0000-4000-8000-0000000000a4';
const STRANGER = 'c0000000-0000-4000-8000-0000000000c1';

let db: PGlite;

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(
    readFileSync(join(root, 'spec', 'supabase-stand-in.sql'), 'utf8'),
  );
  const migrations = readdirSync(join(root, 'migrations'))
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of migrations) {
    await db.exec(readFileSync(join(root, 'migrations', file), 'utf8'));
  }
  // The local-development seed, so it can't drift from the schema.
  await db.exec(readFileSync(join(root, 'seed.sql'), 'utf8'));
  await db.exec(`
    insert into auth.users (id, email) values
      ('${OWNER}', 'owner@example.test'),
      ('${SUPERVISOR}', 'supervisor@example.test'),
      ('${OPERATOR}', 'operator@example.test'),
      ('${FORMER}', 'former@example.test'),
      ('${STRANGER}', 'stranger@example.test');
    insert into public.staff (user_id, full_name, role_id, active) values
      ('${OWNER}', 'Owner', 'owner', true),
      ('${SUPERVISOR}', 'Supervisor', 'supervisor', true),
      ('${OPERATOR}', 'Operator', 'operator', true),
      ('${FORMER}', 'Former operator', 'operator', false);
    -- Certificates for the zipline posts the rota tests use.
    insert into public.qualification
      (id, staff_id, kind, issued_on, recorded_by) values
      ('f7000000-0000-4000-8000-000000000001', '${OPERATOR}', 'zipline-operator', '2026-01-01', '${OWNER}'),
      ('f7000000-0000-4000-8000-000000000002', '${OPERATOR}', 'rescue', '2026-01-01', '${OWNER}'),
      ('f7000000-0000-4000-8000-000000000003', '${SUPERVISOR}', 'rescue', '2026-01-01', '${OWNER}'),
      ('f7000000-0000-4000-8000-000000000004', '${SUPERVISOR}', 'zipline-operator', '2026-01-01', '${OWNER}');
  `);
});

afterAll(async () => {
  await db.close();
});

interface Session {
  /** Act as this user from now on (null: anonymous with no claims). */
  as(userId: string | null, claims?: Record<string, unknown>): Promise<void>;
  rows<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  /** How many rows a write touched. */
  count(sql: string, params?: unknown[]): Promise<number>;
  /** The error a statement raises; fails the test if it succeeds. */
  error(sql: string, params?: unknown[]): Promise<string>;
}

/** Runs `fn` in a transaction that is always rolled back. */
async function scenario(fn: (s: Session) => Promise<void>): Promise<void> {
  await db.exec('begin');
  let savepoint = 0;
  const session: Session = {
    async as(userId, claims = {}) {
      await db.exec('reset role');
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [
        userId
          ? JSON.stringify({ sub: userId, role: 'authenticated', ...claims })
          : '',
      ]);
      await db.exec(
        userId ? 'set local role authenticated' : 'set local role anon',
      );
    },
    async rows<T>(sql: string, params: unknown[] = []) {
      return (await db.query<T>(sql, params)).rows;
    },
    async count(sql, params = []) {
      return (await db.query(sql, params)).affectedRows ?? 0;
    },
    async error(sql, params = []) {
      const name = `s${++savepoint}`;
      await db.exec(`savepoint ${name}`);
      try {
        await db.query(sql, params);
      } catch (error) {
        await db.exec(`rollback to savepoint ${name}`);
        return (error as Error).message;
      }
      throw new Error(`Expected an error from: ${sql}`);
    },
  };
  try {
    await fn(session);
  } finally {
    await db.exec('rollback');
  }
}

const SHOW = 'f8000000-0000-4000-8000-000000000001';
const DRAFT_SHOW = 'f8000000-0000-4000-8000-000000000002';

/**
 * A plan with two kinds of zone: deckchairs in two blocks of six per row
 * (seats 1 to 12), and daybeds for two in one block of six.
 */
const TEST_PLAN = {
  zones: [
    {
      ...DEFAULT_SITE_CONTENT.cinema.zones[0],
      id: 'deck',
      kind: 'deckchair',
      rows: 4,
      blocks: [6, 6],
      aisle: 1,
      seatsPer: 1,
    },
    {
      ...DEFAULT_SITE_CONTENT.cinema.zones[0],
      id: 'vip',
      kind: 'daybed',
      rows: 1,
      blocks: [6],
      aisle: 1,
      seatsPer: 2,
    },
  ],
};

const content = JSON.stringify({ ...DEFAULT_SITE_CONTENT, cinema: TEST_PLAN });

/** A published, licensed screening tomorrow (capacity 10) and an unpublished one. */
async function screenings(s: Session) {
  await s.as(null);
  await db.exec('reset role');
  await db.query(
    `insert into public.screening (id, title, starts_at, capacity, licence_ref, published)
     values ($1, 'Film', now() + interval '1 day', 10, 'LIC-1', true),
            ($2, 'Secret', now() + interval '2 days', 50, 'LIC-2', false)`,
    [SHOW, DRAFT_SHOW],
  );
  await s.as(OWNER);
  await s.rows('select public.publish_site($1::jsonb)', [content]);
  await s.as(null);
}

const book = (seats: string[], phone = '+21622123456') =>
  [
    `select public.book_seats($1, $2::text[], 'Salma', $3, 'fr') as r`,
    [SHOW, seats, phone],
  ] as const;

describe('the website content', () => {
  it('is edited and published by the owner only', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.error('select public.publish_site($1::jsonb)', [content]),
      ).toMatch(/Not allowed/);
      await s.as(null);
      expect(
        await s.error('select public.save_site_draft($1::jsonb)', [content]),
      ).toMatch(/permission denied/);
      await s.as(OWNER);
      await s.rows('select public.save_site_draft($1::jsonb)', [content]);
      const [first] = await s.rows<{ v: number }>(
        'select public.publish_site($1::jsonb) as v',
        [content],
      );
      const [second] = await s.rows<{ v: number }>(
        'select public.publish_site($1::jsonb) as v',
        [content],
      );
      expect(first?.v).toBe(1);
      expect(second?.v).toBe(2);
    });
  });

  it('is read by anyone, with no team data in it', async () => {
    await scenario(async (s) => {
      await screenings(s);
      for (const table of [
        'site_content',
        'cinema_booking',
        'cinema_seat',
        'reservation_request',
      ]) {
        expect(await s.error(`select * from public.${table}`)).toMatch(
          /permission denied/,
        );
      }
      const [row] = await s.rows<{ site: Record<string, unknown> }>(
        'select public.public_site() as site',
      );
      const site = row!.site;
      expect(site['version']).toBe(1);
      expect((site['content'] as { brandName: string }).brandName).toBe(
        'Gabès Adventure',
      );
      const shows = site['screenings'] as {
        id: string;
        capacityLeft: number;
        bookable: boolean;
      }[];
      expect(shows.map((x) => x.id)).toEqual([SHOW]);
      expect(shows[0]).toMatchObject({ capacityLeft: 10, bookable: true });
      expect(JSON.stringify(site)).not.toMatch(/LIC-1/);
    });
  });
});

describe('booking movie seats', () => {
  it('books seats and gives a ticket only its code opens', async () => {
    await scenario(async (s) => {
      await screenings(s);
      const [row] = await s.rows<{
        r: { code: string; people: number; totalMillimes: null };
      }>(...book(['deck:A1', 'vip:A1']));
      expect(row!.r.code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
      expect(row!.r.people).toBe(3);
      expect(row!.r.totalMillimes).toBeNull();
      const [taken] = await s.rows<{ t: string[] }>(
        'select public.taken_seats($1) as t',
        [SHOW],
      );
      expect(taken!.t).toEqual(['deck:A1', 'vip:A1']);
      const [ticket] = await s.rows<{
        t: { name: string; seats: string[] } | null;
      }>('select public.get_ticket($1) as t', [row!.r.code]);
      expect(ticket!.t).toMatchObject({
        name: 'Salma',
        seats: ['deck:A1', 'vip:A1'],
      });
      const [none] = await s.rows<{ t: unknown }>(
        "select public.get_ticket('AAAAAAAA') as t",
      );
      expect(none!.t).toBeNull();
    });
  });

  it('never sells a seat twice', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await s.rows(...book(['deck:A1']));
      expect(
        await s.error(...book(['deck:A1', 'deck:A2'], '+21698765432')),
      ).toMatch(/seat-taken/);
      const [taken] = await s.rows<{ t: string[] }>(
        'select public.taken_seats($1) as t',
        [SHOW],
      );
      expect(taken!.t).toEqual(['deck:A1']);
    });
  });

  it('refuses seats the plan does not have, or spelt another way', async () => {
    await scenario(async (s) => {
      await screenings(s);
      for (const seats of [
        ['deck:A01'],
        ['deck:A13'],
        ['deck:Z1'],
        ['deck:E1'],
        ['vip:A7'],
        ['nope:A1'],
        ['deck:A1', 'deck:A1'],
        [],
      ]) {
        expect(await s.error(...book(seats))).toMatch(/bad-seats/);
      }
    });
  });

  it('numbers seats across the blocks of a row', async () => {
    await scenario(async (s) => {
      await screenings(s);
      // The right block's last seat: 6 + 6.
      await s.rows(...book(['deck:A12', 'deck:D7']));
    });
  });

  it('still reads a plan saved before blocks, with perRow', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await s.as(null);
      await db.exec('reset role');
      await db.query(
        `update public.screening set seating = $2::jsonb where id = $1`,
        [
          SHOW,
          JSON.stringify({
            zones: [{ id: 'old', rows: 1, perRow: 3, seatsPer: 1 }],
          }),
        ],
      );
      await s.as(null);
      await s.rows(...book(['old:A3']));
      expect(await s.error(...book(['old:A4'], '+21611111111'))).toMatch(
        /bad-seats/,
      );
    });
  });

  it('stops at the venue’s capacity, and per phone', async () => {
    await scenario(async (s) => {
      await screenings(s);
      // Capacity 10: four daybeds (8 people) fit, two more people don't.
      await s.rows(...book(['vip:A1', 'vip:A2', 'vip:A3', 'vip:A4']));
      expect(
        await s.error(...book(['vip:A5', 'deck:A1'], '+21611111111')),
      ).toMatch(/full/);
      await s.rows(...book(['deck:A1']));
      expect(await s.error(...book(['deck:A2']))).toMatch(/too-many-bookings/);
    });
  });

  it('is closed for an unpublished screening and frees seats when cancelled', async () => {
    await scenario(async (s) => {
      await screenings(s);
      expect(
        await s.error(
          `select public.book_seats($1, '{deck:A1}', 'X', '+21622123456', 'fr')`,
          [DRAFT_SHOW],
        ),
      ).toMatch(/booking-closed/);
      const [row] = await s.rows<{ r: { code: string } }>(...book(['deck:A1']));
      await s.as(OPERATOR);
      expect(
        await s.count(
          `update public.cinema_booking set status = 'cancelled' where code = $1`,
          [row!.r.code],
        ),
      ).toBe(0);
      await s.as(SUPERVISOR);
      expect(
        await s.count(
          `update public.cinema_booking set status = 'cancelled' where code = $1`,
          [row!.r.code],
        ),
      ).toBe(1);
      await s.as(null);
      const [taken] = await s.rows<{ t: string[] }>(
        'select public.taken_seats($1) as t',
        [SHOW],
      );
      expect(taken!.t).toEqual([]);
    });
  });
});

describe('visitors’ requests', () => {
  const request = (over: Record<string, unknown> = {}) =>
    [
      'select public.request_reservation($1::jsonb) as ref',
      [
        JSON.stringify({
          kind: 'team-building',
          activities: ['tyrolienne', 'paintball'],
          day: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
          slot: 'morning',
          people: 25,
          name: 'Salma',
          phone: '+21622123456',
          note: 'Company outing',
          lang: 'fr',
          ...over,
        }),
      ],
    ] as const;

  it('takes a request from anyone and shows it to the bookings team only', async () => {
    await scenario(async (s) => {
      await s.as(null);
      const [row] = await s.rows<{ ref: string }>(...request());
      expect(row!.ref).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
      await s.as(OPERATOR);
      expect(
        await s.rows('select ref from public.reservation_request'),
      ).toEqual([]);
      await s.as(SUPERVISOR);
      const [seen] = await s.rows<{ ref: string; status: string }>(
        'select ref, status from public.reservation_request',
      );
      expect(seen).toEqual({ ref: row!.ref, status: 'new' });
      expect(
        await s.count(
          `update public.reservation_request set status = 'confirmed'`,
        ),
      ).toBe(1);
      const [stamped] = await s.rows<{ handled_by: string }>(
        'select handled_by from public.reservation_request',
      );
      expect(stamped!.handled_by).toBe(SUPERVISOR);
      expect(
        await s.error(`update public.reservation_request set name = 'X'`),
      ).toMatch(/permission denied/);
    });
  });

  it('lets the visitor check where a request stands, with nothing personal', async () => {
    await scenario(async (s) => {
      await s.as(null);
      const [row] = await s.rows<{ ref: string }>(...request());
      const state = async () =>
        (
          await s.rows<{ st: Record<string, unknown> | null }>(
            'select public.request_status($1) as st',
            [row!.ref],
          )
        )[0]!.st;
      const first = await state();
      expect(first).toMatchObject({
        ref: row!.ref,
        kind: 'team-building',
        slot: 'morning',
        people: 25,
        status: 'new',
      });
      expect(Object.keys(first ?? {}).sort()).toEqual([
        'day',
        'kind',
        'people',
        'ref',
        'slot',
        'status',
      ]);
      expect(JSON.stringify(first)).not.toMatch(/Salma|21622|outing/);
      await s.as(SUPERVISOR);
      await s.count(
        `update public.reservation_request set status = 'confirmed'`,
      );
      await s.as(null);
      expect((await state())?.['status']).toBe('confirmed');
      const [none] = await s.rows<{ st: unknown }>(
        "select public.request_status('AAAAAAAA') as st",
      );
      expect(none!.st).toBeNull();
    });
  });

  it('refuses a past day, a bad request and too many from one phone', async () => {
    await scenario(async (s) => {
      await s.as(null);
      expect(await s.error(...request({ day: '2020-01-01' }))).toMatch(
        /bad-day/,
      );
      expect(await s.error(...request({ kind: 'party' }))).toMatch(
        /bad-request/,
      );
      expect(await s.error(...request({ phone: '22123456' }))).toMatch(
        /bad-request/,
      );
      expect(await s.error(...request({ activities: ['<script>'] }))).toMatch(
        /bad-request/,
      );
      for (let i = 0; i < 5; i++) await s.rows(...request());
      expect(await s.error(...request())).toMatch(/too-many-requests/);
    });
  });
});

describe('the website’s permissions', () => {
  it('lets the owner upload photos to the public media store, nobody else', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.error(
          `insert into storage.objects (bucket_id, name) values ('site-media', 'hero.jpg')`,
        ),
      ).toMatch(/row-level security/);
      await s.as(OWNER);
      expect(
        await s.count(
          `insert into storage.objects (bucket_id, name) values ('site-media', 'hero.jpg')`,
        ),
      ).toBe(1);
      void FORMER;
      void STRANGER;
    });
  });
});
