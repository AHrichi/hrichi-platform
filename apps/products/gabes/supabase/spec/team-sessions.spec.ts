import {
  FORMER,
  openParkDb,
  OPERATOR,
  OWNER,
  type ParkDb,
  type Session,
  SUPERVISOR,
} from './park-db';

/** Who is signed in, signing out, passwords, resources (ADR-0055). */
let park: ParkDb;
beforeAll(async () => {
  park = await openParkDb();
});
afterAll(() => park.close());

const PHONE = 'c0000000-0000-4000-8000-0000000000c1';
const LAPTOP = 'c0000000-0000-4000-8000-0000000000c2';
const OWNER_PHONE = 'c0000000-0000-4000-8000-0000000000c3';
const OWNER_LAPTOP = 'c0000000-0000-4000-8000-0000000000c4';

/** Two devices for the operator and two for the owner, as GoTrue keeps them. */
async function devices(s: Session): Promise<void> {
  await s.asAdmin();
  await s.rows(
    `insert into auth.sessions (id, user_id, created_at, refreshed_at, user_agent)
     values
       ($1, $5, now() - interval '3 days', (now() - interval '10 minutes') at time zone 'UTC',
        'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile'),
       ($2, $5, now() - interval '20 days', (now() - interval '9 days') at time zone 'UTC',
        'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0'),
       ($3, $6, now() - interval '1 day', null, 'iPhone Safari'),
       ($4, $6, now() - interval '2 days', null, 'Mac Chrome')`,
    [PHONE, LAPTOP, OWNER_PHONE, OWNER_LAPTOP, OPERATOR, OWNER],
  );
  await s.rows(
    `insert into auth.refresh_tokens (token, session_id) values ('t1', $1), ('t2', $2)`,
    [PHONE, LAPTOP],
  );
  await s.rows(
    `update auth.users set raw_user_meta_data = '{"temporary_password": true}',
       last_sign_in_at = now() - interval '3 days'
     where id = $1`,
    [SUPERVISOR],
  );
}

/** Acting as someone on one of their devices: the token names the session. */
async function on(s: Session, userId: string, session: string): Promise<void> {
  await s.as(userId);
  await s.rows(`select set_config('request.jwt.claims', $1, true)`, [
    JSON.stringify({ sub: userId, role: 'authenticated', session_id: session }),
  ]);
}

interface Row {
  staff_id: string;
  seen_at: string | null;
  seen_device: string | null;
  one_time_password: boolean;
  password_how: string | null;
  devices: { id: string; device: string; mine: boolean; last: string }[];
}

describe('who is signed in', () => {
  it('says each person’s devices, newest first, only to the owner', async () => {
    await park.scenario(async (s) => {
      await devices(s);
      await on(s, OWNER, OWNER_PHONE);
      const rows = await s.rows<Row>('select * from public.team_sessions()');
      expect(rows).toHaveLength(4);
      const op = rows.find((r) => r.staff_id === OPERATOR);
      expect(op?.devices.map((d) => d.id)).toEqual([PHONE, LAPTOP]);
      expect(op?.devices[0]?.device).toContain('Android');
      const mine = rows.find((r) => r.staff_id === OWNER);
      expect(mine?.devices.find((d) => d.mine)?.id).toBe(OWNER_PHONE);
      expect(
        rows.find((r) => r.staff_id === SUPERVISOR)?.one_time_password,
      ).toBe(true);

      await s.as(OPERATOR);
      expect(await s.rows('select * from public.team_sessions()')).toEqual([]);
      await s.as(null);
      expect(await s.error('select * from public.team_sessions()')).toMatch(
        /permission denied/,
      );
    });
  });

  it('notes who is here now, once a minute at most, and only staff', async () => {
    await park.scenario(async (s) => {
      await s.as(OPERATOR);
      await s.rows(`select public.i_am_here('Chrome 131 · Android')`);
      await s.rows(`select public.i_am_here('Chrome 131 · Android')`);
      await s.as(FORMER);
      await s.rows(`select public.i_am_here('Firefox · Linux')`);
      await s.asAdmin();
      const seen = await s.rows<{ user_id: string; device: string }>(
        'select user_id, device from private.staff_seen',
      );
      expect(seen).toEqual([
        { user_id: OPERATOR, device: 'Chrome 131 · Android' },
      ]);
      await s.as(OPERATOR);
      expect(await s.error('select * from private.staff_seen')).toMatch(
        /permission denied/,
      );
      await s.as(OWNER);
      const rows = await s.rows<Row>('select * from public.team_sessions()');
      expect(rows.find((r) => r.staff_id === OPERATOR)?.seen_device).toBe(
        'Chrome 131 · Android',
      );
    });
  });
});

describe('signing out', () => {
  it('ends one device, then all of them, and says so in the log', async () => {
    await park.scenario(async (s) => {
      await devices(s);
      await s.as(OWNER);
      expect(
        await s.value('select public.sign_out_staff($1, $2)', [
          OPERATOR,
          LAPTOP,
        ]),
      ).toBe(1);
      await s.asAdmin();
      expect(
        await s.rows('select id from auth.sessions where user_id = $1', [
          OPERATOR,
        ]),
      ).toEqual([{ id: PHONE }]);
      expect(
        await s.rows(
          'select * from auth.refresh_tokens where session_id = $1',
          [LAPTOP],
        ),
      ).toEqual([]);
      await s.as(OWNER);
      expect(
        await s.value('select public.sign_out_staff($1)', [OPERATOR]),
      ).toBe(1);
      const log = await s.rows<{
        actor_name: string;
        subject: string;
        before: unknown;
      }>(
        `select actor_name, subject #>> '{}' as subject, before from public.audit_log
         where table_name = 'staff_session' order by id`,
      );
      expect(log).toEqual([
        {
          actor_name: 'Owner',
          subject: 'Operator',
          before: { devices: 1, all: false },
        },
        {
          actor_name: 'Owner',
          subject: 'Operator',
          before: { devices: 1, all: true },
        },
      ]);
    });
  });

  it('signs oneself out of the other devices, never the one asking', async () => {
    await park.scenario(async (s) => {
      await devices(s);
      await on(s, OWNER, OWNER_PHONE);
      expect(await s.value('select public.sign_out_staff($1)', [OWNER])).toBe(
        1,
      );
      await s.asAdmin();
      expect(
        await s.rows('select id from auth.sessions where user_id = $1', [
          OWNER,
        ]),
      ).toEqual([{ id: OWNER_PHONE }]);
    });
  });

  it('lets the crew sign only themselves out', async () => {
    await park.scenario(async (s) => {
      await devices(s);
      await on(s, OPERATOR, PHONE);
      expect(
        await s.error('select public.sign_out_staff($1)', [OWNER]),
      ).toMatch(/Not allowed/);
      expect(
        await s.value('select public.sign_out_staff($1)', [OPERATOR]),
      ).toBe(1);
      await s.as(FORMER);
      expect(
        await s.error('select public.sign_out_staff($1)', [FORMER]),
      ).toMatch(/Not allowed/);
      await s.as(OWNER);
      expect(
        await s.error('select public.sign_out_staff($1)', [
          'c0000000-0000-4000-8000-0000000000ff',
        ]),
      ).toMatch(/No such person/);
    });
  });
});

describe('passwords', () => {
  it('logs a password chosen or reset, by whom, never the password', async () => {
    await park.scenario(async (s) => {
      await s.as(OPERATOR);
      await s.rows(`select public.note_password($1, 'chosen')`, [OPERATOR]);
      expect(
        await s.error(`select public.note_password($1, 'chosen')`, [OWNER]),
      ).toMatch(/Not allowed/);
      expect(
        await s.error(`select public.note_password($1, 'reset')`, [OWNER]),
      ).toMatch(/Not allowed/);
      expect(
        await s.error(`select public.note_password($1, 'stolen')`, [OPERATOR]),
      ).toMatch(/Unknown/);
      await s.as(OWNER);
      await s.rows(`select public.note_password($1, 'reset')`, [SUPERVISOR]);
      const rows = await s.rows<Row>('select * from public.team_sessions()');
      expect(rows.find((r) => r.staff_id === OPERATOR)?.password_how).toBe(
        'chosen',
      );
      expect(rows.find((r) => r.staff_id === SUPERVISOR)?.password_how).toBe(
        'reset',
      );
      const log = await s.rows<{ actor_name: string; after: unknown }>(
        `select actor_name, after from public.audit_log
         where table_name = 'staff_password' order by id`,
      );
      expect(log).toEqual([
        { actor_name: 'Operator', after: { password: 'chosen' } },
        { actor_name: 'Owner', after: { password: 'reset' } },
      ]);
    });
  });
});

describe('resources', () => {
  it('says the biggest tables, the buckets, connections and counts', async () => {
    await park.scenario(async (s) => {
      await devices(s);
      await s.as(OWNER);
      const h = await s.value<{
        database_bytes: number;
        tables: { name: string; bytes: number; rows: number }[];
        buckets: unknown[];
        connections: number;
        max_connections: number;
        counts: Record<string, number>;
        version: string;
      }>('select public.system_health()');
      expect(h.database_bytes).toBeGreaterThan(0);
      expect(h.tables.length).toBeGreaterThan(0);
      expect(h.tables.length).toBeLessThanOrEqual(12);
      const sizes = h.tables.map((t) => t.bytes);
      expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
      expect(h.buckets).toEqual([]);
      expect(h.connections).toBeGreaterThanOrEqual(0);
      expect(h.max_connections).toBeGreaterThan(0);
      expect(h.counts).toMatchObject({ staff: 3, devices: 4 });
      expect(h.version).toMatch(/\d/);
      await s.as(OPERATOR);
      expect(await s.error('select public.system_health()')).toMatch(
        /Not allowed/,
      );
    });
  });
});
