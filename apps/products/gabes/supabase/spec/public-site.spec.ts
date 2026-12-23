import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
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
  db = await PGlite.create({ extensions: { pgcrypto } });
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
  // Puzzles whose answer is always 0, so a test can send a proof in SQL
  // (PROOF); the form-protection tests make them hard again.
  await db.exec('update private.form_guard set hardness = 1');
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

/** A fresh puzzle, answered (puzzles are made easy for these tests). */
const PROOF = `(select c || '{"number": 0}' from public.form_challenge() c)`;

const book = (seats: string[], phone = '+21622123456') =>
  [
    `select public.book_seats($1, $2::text[], 'Salma', $3, 'fr', ${PROOF}) as r`,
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
          `select public.book_seats($1, '{deck:A1}', 'X', '+21622123456', 'fr', ${PROOF})`,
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

describe('printed chair tickets', () => {
  const print = (seats: string[]) =>
    [
      'select public.print_chair_tickets($1, $2::text[]) as r',
      [SHOW, seats],
    ] as const;
  type Printed = {
    r: {
      printed: { seat: string; code: string; totalMillimes: null }[];
      skipped: string[];
    };
  };

  it('prints one ticket per chair, which the website then can’t sell', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await s.rows(...book(['deck:A1']));
      await s.as(SUPERVISOR);
      const [row] = await s.rows<Printed>(
        ...print(['deck:A1', 'deck:A2', 'deck:A3']),
      );
      expect(row!.r.skipped).toEqual(['deck:A1']);
      expect(row!.r.printed.map((p) => p.seat)).toEqual(['deck:A2', 'deck:A3']);
      const codes = row!.r.printed.map((p) => p.code);
      expect(new Set(codes).size).toBe(2);
      for (const c of codes) expect(c).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);

      await s.as(null);
      expect(await s.error(...book(['deck:A2'], '+21698765432'))).toMatch(
        /seat-taken/,
      );
      const [ticket] = await s.rows<{ t: { seats: string[]; status: string } }>(
        'select public.get_ticket($1) as t',
        [codes[0]],
      );
      expect(ticket!.t).toMatchObject({ seats: ['deck:A2'], status: 'booked' });

      await s.as(SUPERVISOR);
      const [kept] = await s.rows<{ source: string; phone: string | null }>(
        'select source, phone from public.cinema_booking where code = $1',
        [codes[0]],
      );
      expect(kept).toEqual({ source: 'printed', phone: null });
    });
  });

  it('keeps to the capacity, the plan and the bookings team', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await s.as(OPERATOR);
      expect(await s.error(...print(['deck:A1']))).toMatch(/Not allowed/);
      await s.as(null);
      expect(await s.error(...print(['deck:A1']))).toMatch(/permission denied/);
      await s.as(SUPERVISOR);
      expect(await s.error(...print(['deck:Z9']))).toMatch(/bad-seats/);
      // Capacity 10: eleven chairs don't fit.
      const eleven = Array.from({ length: 11 }, (_, i) => `deck:A${i + 1}`);
      expect(await s.error(...print(eleven))).toMatch(/full/);
      const [ten] = await s.rows<Printed>(...print(eleven.slice(0, 10)));
      expect(ten!.r.printed).toHaveLength(10);
    });
  });

  it('still asks a phone of website bookings', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      expect(
        await s.error(
          `insert into public.cinema_booking (code, screening_id, seats, people, name, lang)
           values ('AAAAAAAA', $1, '{deck:B1}', 1, 'X', 'fr')`,
          [SHOW],
        ),
      ).toMatch(/cinema_booking_phone_needed/);
    });
  });
});

describe('trailers', () => {
  it('shows a night’s trailer on the site, YouTube or a video, not both', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      await db.query(
        `update public.screening set trailer_youtube = 'dQw4w9WgXcQ' where id = $1`,
        [SHOW],
      );
      await s.as(null);
      const [site] = await s.rows<{
        p: { screenings: { id: string; trailerYoutube: string | null }[] };
      }>('select public.public_site() as p');
      expect(
        site!.p.screenings.find((x) => x.id === SHOW)?.trailerYoutube,
      ).toBe('dQw4w9WgXcQ');
      await db.exec('reset role');
      expect(
        await s.error(
          `update public.screening set trailer_video_url = 'https://x.test/a.mp4' where id = $1`,
          [SHOW],
        ),
      ).toMatch(/screening_one_trailer/);
      expect(
        await s.error(
          `update public.screening set trailer_youtube = 'not an id' where id = $1`,
          [SHOW],
        ),
      ).toMatch(/check constraint/);
    });
  });

  it('takes MP4 uploads from the owner and tells them the storage used', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.error(
          `insert into storage.objects (bucket_id, name) values ('site-video', 'a.mp4')`,
        ),
      ).toMatch(/row-level security/);
      expect(await s.error('select public.site_storage_used()')).toMatch(
        /Not allowed/,
      );
      await s.as(OWNER);
      const [before] = await s.rows<{ n: string }>(
        'select public.site_storage_used()::text as n',
      );
      await s.rows(
        `insert into storage.objects (bucket_id, name, metadata)
         values ('site-video', 'a.mp4', '{"size": 4000000}')`,
      );
      const [after] = await s.rows<{ n: string }>(
        'select public.site_storage_used()::text as n',
      );
      expect(Number(after!.n) - Number(before!.n)).toBe(4_000_000);
    });
  });
});

describe('visitors’ requests', () => {
  const request = (over: Record<string, unknown> = {}) =>
    [
      `select public.request_reservation($1::jsonb, ${PROOF}) as ref`,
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
        'time',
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

describe('the open day (ADR-0043)', () => {
  const inDays = (n: number) =>
    new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

  async function openDay(s: Session, over: Record<string, unknown> = {}) {
    await s.as(OWNER);
    await s.rows('select public.publish_site($1::jsonb)', [
      JSON.stringify({
        ...DEFAULT_SITE_CONTENT,
        openDay: {
          ...DEFAULT_SITE_CONTENT.openDay,
          enabled: true,
          day: inDays(10),
          limit: 10,
          perSignup: 4,
          ...over,
        },
      }),
    ]);
    await s.as(null);
  }
  const signUp = (people: number, phone = '+21622123456') =>
    [
      `select public.sign_up_open_day('Salma', $1, $2, 'fr', ${PROOF}) as r`,
      [phone, people],
    ] as const;
  const taken = async (s: Session) =>
    (
      await s.rows<{ v: { openDayTaken: number } }>(
        'select public.public_site() as v',
      )
    )[0]!.v.openDayTaken;

  it('signs anyone up, up to the limit, once per phone', async () => {
    await scenario(async (s) => {
      await openDay(s);
      const [first] = await s.rows<{ r: { ref: string; people: number } }>(
        ...signUp(4),
      );
      expect(first!.r.ref).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
      expect(first!.r.people).toBe(4);
      expect(await taken(s)).toBe(4);
      expect(await s.error(...signUp(1))).toMatch(/already-signed-up/);
      expect(await s.error(...signUp(5, '+21622000001'))).toMatch(
        /bad-request/,
      );
      await s.rows(...signUp(4, '+21622000002'));
      expect(await s.error(...signUp(3, '+21622000003'))).toMatch(/full/);
      await s.rows(...signUp(2, '+21622000003'));
      expect(await taken(s)).toBe(10);
      expect(await s.error(...signUp(1, '+21622000004'))).toMatch(/full/);
    });
  });

  it('is closed when off, past, or set wrong', async () => {
    await scenario(async (s) => {
      await s.as(null);
      expect(await s.error(...signUp(1))).toMatch(/open-day-closed/);
      await openDay(s, { enabled: false });
      expect(await s.error(...signUp(1))).toMatch(/open-day-closed/);
      expect(await taken(s)).toBe(0);
      await openDay(s, { day: inDays(-1) });
      expect(await s.error(...signUp(1))).toMatch(/open-day-closed/);
      await openDay(s, { day: 'soon' });
      expect(await s.error(...signUp(1))).toMatch(/open-day-closed/);
      expect(await taken(s)).toBe(0);
    });
  });

  it('is checked by its reference and seen by the bookings team only', async () => {
    await scenario(async (s) => {
      await openDay(s);
      const [row] = await s.rows<{ r: { ref: string } }>(...signUp(3));
      const ref = row!.r.ref;
      const state = async () =>
        (
          await s.rows<{ st: Record<string, unknown> }>(
            'select public.request_status($1) as st',
            [ref],
          )
        )[0]!.st;
      expect(await state()).toEqual({
        ref,
        kind: 'open-day',
        day: inDays(10),
        slot: 'any',
        people: 3,
        status: 'confirmed',
      });
      expect(await s.error('select * from public.open_day_signup')).toMatch(
        /permission denied/,
      );
      await s.as(OPERATOR);
      expect(await s.rows('select ref from public.open_day_signup')).toEqual(
        [],
      );
      await s.as(SUPERVISOR);
      expect(
        await s.count(`update public.open_day_signup set status = 'cancelled'`),
      ).toBe(1);
      expect(
        await s.error(`update public.open_day_signup set people = 20`),
      ).toMatch(/permission denied/);
      await s.as(null);
      expect((await state())['status']).toBe('declined');
      // A cancelled place is free again, for the same phone too.
      expect(await taken(s)).toBe(0);
      await s.rows(...signUp(2));
    });
  });
});

describe('a time to pay for movie seats', () => {
  const ticket = async (s: Session, code: string) =>
    (
      await s.rows<{ t: Record<string, unknown> }>(
        'select public.get_ticket($1) as t',
        [code],
      )
    )[0]!.t;
  const limit = (hours: number | null) =>
    db.query(
      'update public.screening set pay_within_hours = $2 where id = $1',
      [SHOW, hours],
    );
  /** Moves a booking's time to pay into the past, as if hours went by. */
  const lapse = (code: string) =>
    db.query(
      `update public.cinema_booking set pay_by = now() - interval '1 minute' where code = $1`,
      [code],
    );

  it('gives no limit unless the night has one', async () => {
    await scenario(async (s) => {
      await screenings(s);
      const [row] = await s.rows<{ r: { code: string; payBy: null } }>(
        ...book(['deck:A1']),
      );
      expect(row!.r.payBy).toBeNull();
      expect(await ticket(s, row!.r.code)).toMatchObject({
        payBy: null,
        paid: false,
        status: 'booked',
      });
    });
  });

  it('holds the chairs for the hours set, never past the film', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      await limit(6);
      await s.as(null);
      const [row] = await s.rows<{ r: { code: string; payBy: string } }>(
        ...book(['deck:A1']),
      );
      const hours = (Date.parse(row!.r.payBy) - Date.now()) / 3_600_000;
      expect(hours).toBeGreaterThan(5.9);
      expect(hours).toBeLessThan(6.1);
      await db.exec('reset role');
      await limit(72); // longer than the day left: the film's start wins
      await s.as(null);
      const [late] = await s.rows<{ r: { payBy: string } }>(
        ...book(['deck:A2'], '+21622999888'),
      );
      const [site] = await s.rows<{
        site: { screenings: { startsAt: string; payWithinHours: number }[] };
      }>('select public.public_site() as site');
      expect(site!.site.screenings[0]!.payWithinHours).toBe(72);
      expect(Date.parse(late!.r.payBy)).toBe(
        Date.parse(site!.site.screenings[0]!.startsAt),
      );
    });
  });

  it("gives an unpaid booking's chairs back when its time runs out", async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      await limit(6);
      await s.as(null);
      const [row] = await s.rows<{ r: { code: string } }>(
        ...book(['deck:A1', 'deck:A2']),
      );
      const code = row!.r.code;
      await db.exec('reset role');
      await lapse(code);
      await s.as(null);
      // The site counts the chairs free at once, before any clean-up.
      expect((await ticket(s, code))['status']).toBe('expired');
      const [taken] = await s.rows<{ t: string[] }>(
        'select public.taken_seats($1) as t',
        [SHOW],
      );
      expect(taken!.t).toEqual([]);
      // Someone else books the same chair: the old booking expires.
      const [again] = await s.rows<{ r: { code: string } }>(
        ...book(['deck:A1'], '+21655111222'),
      );
      expect(again!.r.code).not.toBe(code);
      await s.as(OWNER);
      const [old] = await s.rows<{ status: string }>(
        'select status from public.cinema_booking where code = $1',
        [code],
      );
      expect(old!.status).toBe('expired');
      expect(
        await s.error(
          `update public.cinema_booking set status = 'booked' where code = $1`,
          [code],
        ),
      ).toMatch(/stays cancelled/);
    });
  });

  it('is marked paid by the bookings team, which keeps the chairs', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      await limit(6);
      await s.as(null);
      const [row] = await s.rows<{ r: { code: string } }>(...book(['deck:A1']));
      const code = row!.r.code;
      const id = async () =>
        (
          await s.rows<{ id: string }>(
            'select id from public.cinema_booking where code = $1',
            [code],
          )
        )[0]!.id;
      await s.as(OWNER);
      const booking = await id();
      await s.as(OPERATOR);
      expect(
        await s.error('select public.set_booking_paid($1, true)', [booking]),
      ).toMatch(/Not allowed/);
      await s.as(null);
      expect(
        await s.error('select public.set_booking_paid($1, true)', [booking]),
      ).toMatch(/permission denied/);
      expect(
        await s.error(
          `update public.cinema_booking set paid_at = now() where code = $1`,
          [code],
        ),
      ).toMatch(/permission denied/);
      await s.as(OWNER);
      await s.rows('select public.set_booking_paid($1, true)', [booking]);
      await db.exec('reset role');
      await lapse(code);
      await s.as(null);
      expect(await ticket(s, code)).toMatchObject({
        paid: true,
        status: 'booked',
      });
      expect(await s.error(...book(['deck:A1'], '+21655111222'))).toMatch(
        /seat-taken/,
      );
      // Taken back, then too late to mark paid again.
      await s.as(OWNER);
      await s.rows('select public.set_booking_paid($1, false)', [booking]);
      expect(
        await s.error('select public.set_booking_paid($1, true)', [booking]),
      ).toMatch(/booking-expired/);
    });
  });

  it('counts printed tickets as paid, and a used ticket as paid at the gate', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      await limit(6);
      await s.as(OWNER);
      const [printed] = await s.rows<{ r: { printed: { code: string }[] } }>(
        'select public.print_chair_tickets($1, $2::text[]) as r',
        [SHOW, ['deck:B1']],
      );
      await s.as(null);
      expect(await ticket(s, printed!.r.printed[0]!.code)).toMatchObject({
        paid: true,
        payBy: null,
      });
      const [row] = await s.rows<{ r: { code: string } }>(...book(['deck:A1']));
      await s.as(OWNER);
      await s.count(
        `update public.cinema_booking set status = 'used' where code = $1`,
        [row!.r.code],
      );
      await s.as(null);
      expect(await ticket(s, row!.r.code)).toMatchObject({
        paid: true,
        status: 'used',
      });
    });
  });

  it('frees expired chairs before printing tickets for them', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      await limit(6);
      await s.as(null);
      const [row] = await s.rows<{ r: { code: string } }>(...book(['deck:A1']));
      await db.exec('reset role');
      await lapse(row!.r.code);
      await s.as(OWNER);
      const [done] = await s.rows<{
        r: { printed: { seat: string }[]; skipped: string[] };
      }>('select public.print_chair_tickets($1, $2::text[]) as r', [
        SHOW,
        ['deck:A1'],
      ]);
      expect(done!.r.skipped).toEqual([]);
      expect(done!.r.printed.map((p) => p.seat)).toEqual(['deck:A1']);
    });
  });
});

describe('movie tickets scanned at the gate (ADR-0045)', () => {
  const SCAN_1 = 'f9000000-0000-4000-8000-000000000001';
  const SCAN_2 = 'f9000000-0000-4000-8000-000000000002';
  const scan = (
    id: string,
    code: string,
    options: { device?: string; at?: string; screening?: string } = {},
  ) =>
    [
      `select public.record_ticket_scan($1, $2, $3, $4::timestamptz, $5, 0) as outcome`,
      [
        id,
        code,
        options.screening ?? SHOW,
        options.at ?? new Date().toISOString(),
        options.device ?? 'gate-phone-1',
      ],
    ] as const;
  const outcome = async (s: Session, q: ReturnType<typeof scan>) =>
    (await s.rows<{ outcome: string }>(...q))[0]!.outcome;

  it('gives the gate the night’s tickets, without phone numbers, and only to the gate team', async () => {
    await scenario(async (s) => {
      await screenings(s);
      const [row] = await s.rows<{ r: { code: string } }>(
        ...book(['deck:A1', 'deck:A2']),
      );
      await s.as(OPERATOR);
      const [night] = await s.rows<{
        n: { title: string; tickets: Record<string, unknown>[] };
      }>('select public.gate_night($1) as n', [SHOW]);
      expect(night!.n.title).toBe('Film');
      expect(night!.n.tickets).toEqual([
        expect.objectContaining({
          code: row!.r.code,
          seats: ['deck:A1', 'deck:A2'],
          people: 2,
          name: 'Salma',
          status: 'booked',
          paid: false,
          usedAt: null,
        }),
      ]);
      expect(JSON.stringify(night!.n)).not.toContain('+216');
      for (const who of [STRANGER, FORMER]) {
        await s.as(who);
        expect(await s.error('select public.gate_night($1)', [SHOW])).toContain(
          'Not allowed',
        );
      }
      await s.as(null);
      expect(await s.error('select public.gate_night($1)', [SHOW])).toContain(
        'permission denied',
      );
    });
  });

  it('lets a ticket in once: the first scan the server receives wins', async () => {
    await scenario(async (s) => {
      await screenings(s);
      const [row] = await s.rows<{ r: { code: string } }>(...book(['deck:A1']));
      const code = row!.r.code;
      await s.as(OPERATOR);
      expect(await outcome(s, scan(SCAN_1, code.toLowerCase()))).toBe(
        'admitted',
      );
      // The same scan sent again, after a lost reply: stored once.
      expect(await outcome(s, scan(SCAN_1, code))).toBe('admitted');
      // Another phone let the same ticket in while it had no signal.
      expect(
        await outcome(s, scan(SCAN_2, code, { device: 'gate-phone-2' })),
      ).toBe('duplicate');
      const [night] = await s.rows<{
        n: { tickets: { status: string; usedAt: string; paid: boolean }[] };
      }>('select public.gate_night($1) as n', [SHOW]);
      expect(night!.n.tickets[0]).toMatchObject({ status: 'used', paid: true });
      expect(night!.n.tickets[0]!.usedAt).not.toBeNull();

      expect(await s.error('select public.scan_conflicts()')).toContain(
        'Not allowed',
      );
      await s.as(OWNER);
      const [list] = await s.rows<{ c: Record<string, unknown>[] }>(
        'select public.scan_conflicts() as c',
      );
      expect(list!.c).toEqual([
        expect.objectContaining({
          id: SCAN_2,
          outcome: 'duplicate',
          code,
          title: 'Film',
          scannedBy: 'Operator',
          device: 'gate-phone-2',
          firstBy: 'Operator',
          firstDevice: 'gate-phone-1',
        }),
      ]);
      await s.rows('select public.resolve_scan_conflict($1, $2)', [
        SCAN_2,
        'Same family, came back for a coat',
      ]);
      const [after] = await s.rows<{ c: unknown[] }>(
        'select public.scan_conflicts() as c',
      );
      expect(after!.c).toEqual([]);
      expect(
        await s.error('select public.resolve_scan_conflict($1, null)', [
          SCAN_2,
        ]),
      ).toContain('not-found');
    });
  });

  it('keeps a scan of a cancelled ticket as a conflict, and refuses a wrong night or an old scan', async () => {
    await scenario(async (s) => {
      await screenings(s);
      const [row] = await s.rows<{ r: { code: string } }>(...book(['deck:A1']));
      const code = row!.r.code;
      await s.as(OWNER);
      await s.count(
        `update public.cinema_booking set status = 'cancelled' where code = $1`,
        [code],
      );
      await s.as(OPERATOR);
      // The phone's list was older than the cancellation.
      expect(await outcome(s, scan(SCAN_1, code))).toBe('refused');
      expect(
        await s.error(...scan(SCAN_2, code, { screening: DRAFT_SHOW })),
      ).toContain('not-found');
      const old = new Date(Date.now() - 3 * 86_400_000).toISOString();
      expect(await s.error(...scan(SCAN_2, code, { at: old }))).toContain(
        'scan-too-old',
      );
      await s.as(OWNER);
      const [list] = await s.rows<{ c: { outcome: string; firstAt: null }[] }>(
        'select public.scan_conflicts() as c',
      );
      expect(list!.c).toEqual([
        expect.objectContaining({ outcome: 'refused', firstAt: null }),
      ]);
    });
  });

  it('takes the phone’s time, never later than the server’s', async () => {
    await scenario(async (s) => {
      await screenings(s);
      const [row] = await s.rows<{ r: { code: string } }>(...book(['deck:A1']));
      await s.as(OPERATOR);
      const ahead = new Date(Date.now() + 3_600_000).toISOString();
      await s.rows(...scan(SCAN_1, row!.r.code, { at: ahead }));
      await db.exec('reset role');
      const [used] = (
        await db.query<{ late: boolean }>(
          'select used_at > now() as late from public.cinema_booking where code = $1',
          [row!.r.code],
        )
      ).rows;
      expect(used!.late).toBe(false);
    });
  });
});

describe('the door counts people let in with a ticket (ADR-0045)', () => {
  it('fills the night’s capacity with ticket entries, which nobody edits by hand', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await db.exec('reset role');
      // Tonight, room for 3; a family of 2 has a ticket.
      await db.query(
        `update public.screening set starts_at = now() + interval '1 minute', capacity = 3 where id = $1`,
        [SHOW],
      );
      await s.as(null);
      const [row] = await s.rows<{ r: { code: string } }>(
        ...book(['deck:A1', 'deck:A2']),
      );
      await s.as(OPERATOR);
      await s.rows(
        `select public.record_ticket_scan($1, $2, $3, now(), 'gate-1', 0)`,
        ['f9000000-0000-4000-8000-000000000011', row!.r.code, SHOW],
      );
      await s.as(OWNER);
      await s.count(
        'update public.screening set ticket_entries = 0, title = $2 where id = $1',
        [SHOW, 'Film (VO)'],
      );
      const [night] = await s.rows<{ ticket_entries: number; title: string }>(
        'select ticket_entries, title from public.screening where id = $1',
        [SHOW],
      );
      expect(night).toEqual({ ticket_entries: 2, title: 'Film (VO)' });
      const count = (id: string) =>
        [
          `insert into public.door_count (id, screening_id, delta, at) values ($1, $2, 1, now())`,
          [id, SHOW],
        ] as const;
      await s.as(OPERATOR);
      await s.count(...count('f9100000-0000-4000-8000-000000000001'));
      expect(
        await s.error(...count('f9100000-0000-4000-8000-000000000002')),
      ).toContain('door-closed: full');
    });
  });
});

describe('protection on the public forms (ADR-0048)', () => {
  interface Challenge {
    salt: string;
    challenge: string;
    max: number;
    signature: string;
  }
  const challenge = async (s: Session): Promise<Challenge> => {
    const [row] = await s.rows<{ c: Challenge }>(
      'select public.form_challenge() as c',
    );
    if (!row) throw new Error('No puzzle');
    return row.c;
  };
  const bookWith = (proof: unknown, seat = 'deck:A1', phone = '+21622123456') =>
    [
      `select public.book_seats($1, $2::text[], 'Salma', $3, 'fr', $4::jsonb) as r`,
      [SHOW, [seat], phone, proof === null ? null : JSON.stringify(proof)],
    ] as const;
  /** Requests from this address from now on (null: none, as inside). */
  const from = (headers: Record<string, string> | null) =>
    db.query(`select set_config('request.headers', $1, true)`, [
      headers ? JSON.stringify(headers) : '',
    ]);
  const hard = async (s: Session, hardness: number) => {
    await db.exec('reset role');
    await db.query('update private.form_guard set hardness = $1', [hardness]);
    await s.as(null);
  };

  it('needs a solved puzzle on each of the three forms', async () => {
    await scenario(async (s) => {
      await screenings(s);
      expect(await s.error(...bookWith(null))).toMatch(/check-failed/);
      expect(
        await s.error(`select public.request_reservation('{}'::jsonb) as ref`),
      ).toMatch(/check-failed/);
      expect(
        await s.error(
          `select public.sign_up_open_day('Salma', '+21622123456', 1, 'fr')`,
        ),
      ).toMatch(/check-failed/);
      // The forms themselves are out of reach.
      expect(
        await s.error(
          `select private.book_seats($1, '{deck:A1}', 'X', '+21622123456', 'fr')`,
          [SHOW],
        ),
      ).toMatch(/permission denied/);
    });
  });

  it('takes an answer found by trying numbers, as the browser does, once', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await hard(s, 3000);
      const c = await challenge(s);
      expect(c.max).toBe(3000);
      let answer = 0;
      while (
        createHash('sha256').update(`${c.salt}${answer}`).digest('hex') !==
        c.challenge
      ) {
        answer += 1;
      }
      expect(answer).toBeLessThan(3000);
      const wrong = { ...c, number: (answer + 1) % 3000 };
      expect(await s.error(...bookWith(wrong))).toMatch(/check-failed/);
      const proof = { ...c, number: answer };
      const [row] = await s.rows<{ r: { code: string } }>(...bookWith(proof));
      expect(row?.r.code).toMatch(/^[A-Z2-9]{8}$/);
      // The same answer again: refused, whatever it is sent with.
      expect(
        await s.error(...bookWith(proof, 'deck:A2', '+21622000001')),
      ).toMatch(/check-failed/);
    });
  });

  it('refuses a puzzle that was changed, or that ran out', async () => {
    await scenario(async (s) => {
      await screenings(s);
      const c = await challenge(s);
      const later = String(Number(c.salt.split('.')[1]) + 3600);
      for (const changed of [
        {
          ...c,
          signature: c.signature.replace(/^./, (x) => (x === 'a' ? 'b' : 'a')),
        },
        { ...c, salt: `${c.salt.split('.')[0]}.${later}` },
        { ...c, challenge: createHash('sha256').update('x').digest('hex') },
        { ...c, number: '0; drop table x' },
      ]) {
        expect(
          await s.error(
            ...bookWith({ ...changed, number: changed.number ?? 0 }),
          ),
        ).toMatch(/check-failed/);
      }
      // One signed by the database, but 20 minutes are over.
      await db.exec('reset role');
      const [old] = (
        await db.query<{ p: unknown }>(`
          select jsonb_build_object('salt', x.salt, 'number', 0,
            'challenge', x.challenge,
            'signature', encode(extensions.hmac(
              convert_to(x.salt || ':' || x.challenge, 'UTF8'), g.key, 'sha256'), 'hex')) as p
          from private.form_guard g, lateral (
            select t.salt, encode(extensions.digest(t.salt || '0', 'sha256'), 'hex') as challenge
            from (select repeat('ab', 12) || '.'
              || floor(extract(epoch from now() - interval '1 minute'))::bigint as salt) t
          ) x`)
      ).rows;
      await s.as(null);
      expect(await s.error(...bookWith(old?.p))).toMatch(/check-failed/);
    });
  });

  it('limits each connection, not only each phone', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await from({ 'x-forwarded-for': '197.0.0.1, 10.0.0.2' });
      // Four bookings of one night from one address, each from a new phone.
      for (let i = 1; i <= 4; i++) {
        await s.rows(...book([`deck:A${i}`], `+2162200000${i}`));
      }
      expect(await s.error(...book(['deck:A5'], '+21622000005'))).toMatch(
        /too-many-tries/,
      );
      // Another address books on.
      await from({ 'x-forwarded-for': '197.0.0.9' });
      await s.rows(...book(['deck:A5'], '+21622000005'));
      // Cloudflare's own header counts first: it can't be made up.
      await from({
        'cf-connecting-ip': '197.0.0.1',
        'x-forwarded-for': '203.0.113.7',
      });
      expect(await s.error(...book(['deck:A6'], '+21622000006'))).toMatch(
        /too-many-tries/,
      );
    });
  });

  it('lets ten requests a quarter hour through from one address', async () => {
    await scenario(async (s) => {
      await from({ 'x-forwarded-for': '197.0.0.3' });
      const day = new Date(Date.now() + 5 * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const send = (n: number) =>
        [
          `select public.request_reservation($1::jsonb, ${PROOF}) as ref`,
          [
            JSON.stringify({
              kind: 'birthday',
              activities: [],
              day,
              slot: 'morning',
              people: 8,
              name: 'Salma',
              phone: `+216220000${String(n).padStart(2, '0')}`,
              note: '',
              lang: 'fr',
            }),
          ],
        ] as const;
      for (let n = 1; n <= 10; n++) await s.rows(...send(n));
      expect(await s.error(...send(11))).toMatch(/too-many-tries/);
    });
  });

  it('keeps a hash of the address for a day, never the address', async () => {
    await scenario(async (s) => {
      await screenings(s);
      await from({ 'x-forwarded-for': '197.0.0.4' });
      await s.rows(...book(['deck:A1']));
      await db.exec('reset role');
      const hits = (
        await db.query<{ client: string; action: string; scope: string }>(
          'select client, action, scope from private.form_hit',
        )
      ).rows;
      expect(hits).toEqual([
        {
          client: expect.stringMatching(/^[0-9a-f]{32}$/),
          action: 'book',
          scope: SHOW,
        },
      ]);
      expect(JSON.stringify(hits)).not.toContain('197.0.0.4');
      await s.as(null);
      for (const table of [
        'form_guard',
        'form_hit',
        'form_proof_used',
        'form_limit',
      ]) {
        expect(await s.error(`select * from private.${table}`)).toMatch(
          /permission denied/,
        );
      }
    });
  });
});
