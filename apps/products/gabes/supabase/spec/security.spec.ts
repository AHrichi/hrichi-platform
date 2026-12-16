import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import {
  ACTIVITY_KINDS,
  ALL_PERMISSIONS,
  DUTY_ROLES,
  requiredQualification,
  SAMPLE_ACTIVITIES,
  SAMPLE_CHECKLISTS,
} from '@ah/products/gabes/domain';

/**
 * The migrations, run as they are against real Postgres (PGlite), with the
 * Supabase pieces they need stood in. Each test runs in a transaction that
 * is rolled back, acting as one user or another the way PostgREST does:
 * the `authenticated` role plus that user's JWT claims.
 */

const root = join(import.meta.dirname, '..');

const OWNER = 'a0000000-0000-4000-8000-0000000000a1';
const SUPERVISOR = 'a0000000-0000-4000-8000-0000000000a2';
const OPERATOR = 'a0000000-0000-4000-8000-0000000000a3';
const FORMER = 'a0000000-0000-4000-8000-0000000000a4';
const STRANGER = 'c0000000-0000-4000-8000-0000000000c1';
const ZIPLINE = 'd0000000-0000-4000-8000-000000000001';
const CHECK = 'e0000000-0000-4000-8000-000000000001';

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

const insertCheck = `
  insert into public.check_event (id, activity_id, kind, passed, at, recorded_by)
  values ($1, $2, $3, $4, now(), $5)`;

describe('the anonymous key', () => {
  it('reaches no table', async () => {
    await scenario(async (s) => {
      await s.as(null);
      for (const table of ['role', 'staff', 'activity', 'check_event']) {
        expect(await s.error(`select * from public.${table}`)).toMatch(
          /permission denied/,
        );
      }
    });
  });
});

describe('reading', () => {
  it('lets active staff see the park and the team', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await s.rows('select id from public.activity')).toHaveLength(5);
      expect(await s.rows('select user_id from public.staff')).toHaveLength(4);
    });
  });

  it('shows nothing to someone signed in who is not staff', async () => {
    await scenario(async (s) => {
      await s.as(STRANGER);
      expect(await s.rows('select id from public.activity')).toEqual([]);
      expect(await s.rows('select id from public.check_event')).toEqual([]);
    });
  });
});

describe('recording checks', () => {
  it('lets an operator record a check, once however often it is sent', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      const sql = `${insertCheck} on conflict (id) do nothing`;
      const args = [CHECK, ZIPLINE, 'opening', true, OPERATOR];
      expect(await s.count(sql, args)).toBe(1);
      expect(await s.count(sql, args)).toBe(0);
      expect(
        await s.rows('select id from public.check_event where id = $1', [
          CHECK,
        ]),
      ).toHaveLength(1);
    });
  });

  it('stamps the time it arrived, whatever the phone says', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      await s.count(
        `insert into public.check_event (id, activity_id, kind, passed, at)
         values ($1, $2, 'opening', true, '2020-01-01T00:00:00Z')`,
        [CHECK, ZIPLINE],
      );
      const [row] = await s.rows<{
        at: Date;
        received_at: Date;
        recorded_by: string;
      }>(
        'select at, received_at, recorded_by from public.check_event where id = $1',
        [CHECK],
      );
      expect(row.recorded_by).toBe(OPERATOR);
      expect(row.received_at.getTime()).toBeGreaterThan(row.at.getTime());
    });
  });

  it('refuses a check recorded in someone else’s name', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.error(insertCheck, [
          CHECK,
          ZIPLINE,
          'opening',
          true,
          SUPERVISOR,
        ]),
      ).toMatch(/row-level security/);
    });
  });

  it('needs its own permission to clear a failure', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.error(insertCheck, [
          CHECK,
          ZIPLINE,
          'clearance',
          true,
          OPERATOR,
        ]),
      ).toMatch(/row-level security/);
      await s.as(SUPERVISOR);
      expect(
        await s.count(insertCheck, [
          CHECK,
          ZIPLINE,
          'clearance',
          true,
          SUPERVISOR,
        ]),
      ).toBe(1);
    });
  });

  it('never lets a check be edited or deleted', async () => {
    await scenario(async (s) => {
      await s.as(SUPERVISOR);
      await s.count(insertCheck, [
        CHECK,
        ZIPLINE,
        'during-day',
        false,
        SUPERVISOR,
      ]);
      expect(
        await s.error('update public.check_event set passed = true'),
      ).toMatch(/permission denied/);
      expect(await s.error('delete from public.check_event')).toMatch(
        /permission denied/,
      );
      await s.as(OWNER);
      expect(await s.error('delete from public.check_event')).toMatch(
        /permission denied/,
      );
    });
  });
});

describe('rights come from the database, not the token (review §3.1)', () => {
  it('refuses someone deactivated, whatever their token claims', async () => {
    await scenario(async (s) => {
      await s.as(FORMER, { user_role: 'owner' });
      expect(await s.rows('select id from public.activity')).toEqual([]);
      expect(
        await s.error(insertCheck, [CHECK, ZIPLINE, 'opening', true, FORMER]),
      ).toMatch(/row-level security/);
    });
  });

  it('takes rights away at the next request after a demotion', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.count(
        `update public.staff set role_id = 'operator' where user_id = $1`,
        [SUPERVISOR],
      );
      await s.as(SUPERVISOR, { user_role: 'supervisor' });
      expect(
        await s.error(insertCheck, [
          CHECK,
          ZIPLINE,
          'clearance',
          true,
          SUPERVISOR,
        ]),
      ).toMatch(/row-level security/);
    });
  });
});

describe('managing staff and roles', () => {
  it('is for those with staff.manage only', async () => {
    await scenario(async (s) => {
      await s.as(SUPERVISOR);
      expect(
        await s.count(
          `update public.staff set role_id = 'owner' where user_id = $1`,
          [SUPERVISOR],
        ),
      ).toBe(0);
      expect(
        await s.error(
          `insert into public.role_permission (role_id, permission)
           values ('supervisor', 'staff.manage')`,
        ),
      ).toMatch(/row-level security/);
    });
  });

  it('never deletes the owner role or strips its permissions', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      expect(
        await s.error(`delete from public.role where id = 'owner'`),
      ).toMatch(/locked/);
      expect(
        await s.error(
          `delete from public.role_permission where role_id = 'owner'`,
        ),
      ).toMatch(/locked/);
      expect(
        await s.error(
          `update public.role set locked = false where id = 'owner'`,
        ),
      ).toMatch(/locked/);
    });
  });

  it('always keeps one active owner', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      expect(
        await s.error(
          `update public.staff set active = false where user_id = $1`,
          [OWNER],
        ),
      ).toMatch(/last active member/);
      expect(
        await s.error(
          `update public.staff set role_id = 'operator' where user_id = $1`,
          [OWNER],
        ),
      ).toMatch(/last active member/);

      // With a second owner, the first may step down.
      await s.count(
        `update public.staff set role_id = 'owner' where user_id = $1`,
        [SUPERVISOR],
      );
      expect(
        await s.count(
          `update public.staff set active = false where user_id = $1`,
          [OWNER],
        ),
      ).toBe(1);
    });
  });

  it('lets other roles change freely', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      expect(
        await s.count(
          `delete from public.role_permission
           where role_id = 'operator' and permission = 'wind.record'`,
        ),
      ).toBe(1);
    });
  });
});

describe('the seed', () => {
  it('matches the demo park the app shows', async () => {
    const rows = (
      await db.query<{
        kind: string;
        name: Record<string, string>;
        required_crew: string[];
      }>(
        'select kind, name, required_crew from public.activity order by created_at, id',
      )
    ).rows;
    expect(
      rows.map((r) => ({ kind: r.kind, name: r.name, crew: r.required_crew })),
    ).toEqual(
      SAMPLE_ACTIVITIES.map((a) => ({
        kind: a.kind,
        name: a.name,
        crew: [...a.requiredCrew],
      })),
    );
  });

  it('has the demo park’s checklists', async () => {
    const rows = (
      await db.query<{
        kind: string;
        position: number;
        text: unknown;
        activity_kind: string;
      }>(
        `select c.kind, c.position, c.text, a.kind as activity_kind
         from public.checklist_item c join public.activity a on a.id = c.activity_id
         order by a.id, c.kind desc, c.position`,
      )
    ).rows;
    const kindOf = new Map(SAMPLE_ACTIVITIES.map((a) => [a.id, a.kind]));
    expect(rows).toEqual(
      SAMPLE_CHECKLISTS.map((i) => ({
        kind: i.kind,
        position: i.position,
        text: i.text,
        activity_kind: kindOf.get(i.activityId),
      })),
    );
  });
});

describe('checklists', () => {
  const lines = JSON.stringify([
    { ar: 'أ', fr: 'A', en: 'A' },
    { ar: 'ب', fr: 'B', en: 'B' },
  ]);

  it('are read by staff and written only with activities.manage', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.rows(
          'select id from public.checklist_item where activity_id = $1',
          [ZIPLINE],
        ),
      ).toHaveLength(6);
      expect(
        await s.error(
          `select * from public.save_checklist($1, 'opening', $2::jsonb)`,
          [ZIPLINE, lines],
        ),
      ).toMatch(/Not allowed/);
      expect(await s.count('delete from public.checklist_item')).toBe(0);
    });
  });

  it('are replaced whole, in order, by save_checklist', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      const saved = await s.rows<{ position: number; text: { en: string } }>(
        `select position, text from public.save_checklist($1, 'opening', $2::jsonb)`,
        [ZIPLINE, lines],
      );
      expect(saved.map((r) => [r.position, r.text.en])).toEqual([
        [0, 'A'],
        [1, 'B'],
      ]);
      const opening = await s.rows(
        `select id from public.checklist_item
         where activity_id = $1 and kind = 'opening'`,
        [ZIPLINE],
      );
      expect(opening).toHaveLength(2);
      // The closing list is untouched.
      expect(
        await s.rows(
          `select id from public.checklist_item
           where activity_id = $1 and kind = 'closing'`,
          [ZIPLINE],
        ),
      ).toHaveLength(2);
    });
  });

  it('refuses a line without all three languages', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      expect(
        await s.error(
          `select * from public.save_checklist($1, 'opening', $2::jsonb)`,
          [ZIPLINE, JSON.stringify([{ ar: 'أ', en: 'A' }])],
        ),
      ).toMatch(/check constraint/);
    });
  });

  it('keep their answers on the check, for checklist kinds only', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      const answers = JSON.stringify([
        { itemId: 'x', text: { ar: 'أ', fr: 'A', en: 'A' }, ok: true },
      ]);
      expect(
        await s.count(
          `insert into public.check_event (id, activity_id, kind, passed, at, answers)
           values ($1, $2, 'opening', true, now(), $3::jsonb)`,
          [CHECK, ZIPLINE, answers],
        ),
      ).toBe(1);
      expect(
        await s.error(
          `insert into public.check_event (id, activity_id, kind, passed, at, answers)
           values (gen_random_uuid(), $1, 'during-day', false, now(), $2::jsonb)`,
          [ZIPLINE, answers],
        ),
      ).toMatch(/check_event_answers_kind/);
    });
  });
});

describe('the app and the database', () => {
  it('know the same permissions', async () => {
    const rows = (
      await db.query<{ p: string }>(
        'select unnest(enum_range(null::public.app_permission))::text as p',
      )
    ).rows;
    expect(rows.map((r) => r.p).sort()).toEqual([...ALL_PERMISSIONS].sort());
  });
});

describe('the owner role', () => {
  it('holds every permission, new ones included', async () => {
    const [row] = (
      await db.query<{ all: number; owner: number }>(
        `select
           (select count(*)::int from unnest(enum_range(null::public.app_permission))) as all,
           (select count(*)::int from public.role_permission where role_id = 'owner') as owner`,
      )
    ).rows;
    expect(row?.owner).toBe(row?.all);
  });
});

describe('wind readings', () => {
  const insertWind = `
    insert into public.wind_reading (id, at, gust_kmh, recorded_by)
    values ($1, now(), $2, $3)`;
  const WIND = 'f0000000-0000-4000-8000-000000000001';

  it('are recorded once by staff with wind.record, as themselves', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      const sql = `${insertWind} on conflict (id) do nothing`;
      expect(await s.count(sql, [WIND, 27, OPERATOR])).toBe(1);
      expect(await s.count(sql, [WIND, 27, OPERATOR])).toBe(0);
      expect(
        await s.error(insertWind, [
          'f0000000-0000-4000-8000-000000000002',
          27,
          SUPERVISOR,
        ]),
      ).toMatch(/row-level security/);
    });
  });

  it('are refused to anyone not active staff', async () => {
    await scenario(async (s) => {
      await s.as(FORMER);
      expect(await s.error(insertWind, [WIND, 10, FORMER])).toMatch(
        /row-level security/,
      );
      await s.as(STRANGER);
      expect(await s.rows('select id from public.wind_reading')).toEqual([]);
    });
  });

  it('are never edited, and keep to a sane range', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      await s.count(insertWind, [WIND, 27, OPERATOR]);
      expect(
        await s.error('update public.wind_reading set gust_kmh = 5'),
      ).toMatch(/permission denied/);
      expect(await s.error('delete from public.wind_reading')).toMatch(
        /permission denied/,
      );
      expect(
        await s.error(insertWind, [
          'f0000000-0000-4000-8000-000000000003',
          900,
          OPERATOR,
        ]),
      ).toMatch(/check constraint/);
    });
  });
});

describe('the rota', () => {
  const day = '2026-12-01';
  const line = (staffId: string, role: string) => ({
    activityId: ZIPLINE,
    staffId,
    role,
  });

  it('is set by supervisors, not operators', async () => {
    await scenario(async (s) => {
      const lines = JSON.stringify([line(OPERATOR, 'tower-operator')]);
      await s.as(OPERATOR);
      expect(
        await s.error(`select * from public.save_rota($1, $2::jsonb)`, [
          day,
          lines,
        ]),
      ).toMatch(/Not allowed/);
      await s.as(SUPERVISOR);
      expect(
        await s.rows(`select * from public.save_rota($1, $2::jsonb)`, [
          day,
          lines,
        ]),
      ).toHaveLength(1);
      await s.as(OPERATOR);
      expect(
        await s.rows('select role from public.duty where day = $1', [day]),
      ).toEqual([{ role: 'tower-operator' }]);
    });
  });

  it('replaces one day whole, and leaves the others', async () => {
    await scenario(async (s) => {
      await s.as(SUPERVISOR);
      const save = `select * from public.save_rota($1, $2::jsonb)`;
      await s.rows(save, [
        day,
        JSON.stringify([
          line(OPERATOR, 'tower-operator'),
          line(SUPERVISOR, 'rescuer'),
        ]),
      ]);
      await s.rows(save, [
        '2026-12-02',
        JSON.stringify([line(OPERATOR, 'rescuer')]),
      ]);
      await s.rows(save, [day, JSON.stringify([line(SUPERVISOR, 'host')])]);
      expect(
        await s.rows(
          'select day::text, role from public.duty order by day, role',
        ),
      ).toEqual([
        { day: '2026-12-01', role: 'host' },
        { day: '2026-12-02', role: 'rescuer' },
      ]);
    });
  });

  it('refuses one person on two posts of the same activity', async () => {
    await scenario(async (s) => {
      await s.as(SUPERVISOR);
      expect(
        await s.error(`select * from public.save_rota($1, $2::jsonb)`, [
          day,
          JSON.stringify([
            line(OPERATOR, 'tower-operator'),
            line(OPERATOR, 'rescuer'),
          ]),
        ]),
      ).toMatch(/duplicate key/);
    });
  });
});

describe('whoami', () => {
  it('tells active staff who they are and what they may do', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      const [me] = await s.rows<{
        staff_id: string;
        role_id: string;
        permissions: string;
      }>('select * from public.whoami()');
      expect(me?.staff_id).toBe(OPERATOR);
      expect(me?.role_id).toBe('operator');
      expect(me?.permissions).toEqual(['checks.record', 'wind.record']);
    });
  });

  it('tells anyone else nothing', async () => {
    await scenario(async (s) => {
      for (const user of [FORMER, STRANGER]) {
        await s.as(user);
        expect(await s.rows('select * from public.whoami()')).toEqual([]);
      }
      await s.as(null);
      expect(await s.error('select * from public.whoami()')).toMatch(
        /permission denied/,
      );
    });
  });
});

describe('sign-in names', () => {
  it('are unique, lower case and plain', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      expect(
        await s.count(
          `update public.staff set sign_in_name = 'ines' where user_id = $1`,
          [OPERATOR],
        ),
      ).toBe(1);
      expect(
        await s.error(
          `update public.staff set sign_in_name = 'ines' where user_id = $1`,
          [SUPERVISOR],
        ),
      ).toMatch(/duplicate key/);
      expect(
        await s.error(
          `update public.staff set sign_in_name = 'Ines K' where user_id = $1`,
          [SUPERVISOR],
        ),
      ).toMatch(/check constraint/);
    });
  });
});

describe('the backup log', () => {
  it('is read by staff.manage only, and written by no one through the API', async () => {
    await db.exec(
      `insert into public.backup_log (object_key, size_bytes) values ('gabes/test.dump.age', 1000)`,
    );
    await scenario(async (s) => {
      await s.as(OWNER);
      expect(await s.rows('select object_key from public.backup_log')).toEqual([
        { object_key: 'gabes/test.dump.age' },
      ]);
      expect(
        await s.error(
          `insert into public.backup_log (object_key, size_bytes) values ('x', 1)`,
        ),
      ).toMatch(/permission denied/);
      await s.as(OPERATOR);
      expect(await s.rows('select object_key from public.backup_log')).toEqual(
        [],
      );
    });
  });
});

describe('activity settings', () => {
  const insertActivity = `
    insert into public.activity (kind, name, required_crew, wind_sensitive, wind_limit_kmh)
    values ($1, $2::jsonb, $3::text[], $4, $5) returning id`;
  const names = JSON.stringify({ ar: 'تسلّق', fr: 'Escalade', en: 'Climbing' });

  it('are changed with activities.manage only', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.error(insertActivity, [
          'climbing',
          names,
          '{instructor}',
          false,
          null,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.count(
          `update public.activity set active = false where id = $1`,
          [ZIPLINE],
        ),
      ).toBe(0);

      await s.as(OWNER);
      const [made] = await s.rows<{ id: string }>(insertActivity, [
        'climbing',
        names,
        '{instructor}',
        false,
        null,
      ]);
      expect(made?.id).toBeTruthy();
      expect(
        await s.count(
          `update public.activity set active = false where id = $1`,
          [ZIPLINE],
        ),
      ).toBe(1);
    });
  });

  it('keep a name in every language, a post, and a sane wind limit', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      const blankFr = JSON.stringify({ ar: 'تسلّق', fr: ' ', en: 'Climbing' });
      expect(
        await s.error(insertActivity, [
          'climbing',
          blankFr,
          '{instructor}',
          false,
          null,
        ]),
      ).toMatch(/activity_names_filled/);
      expect(
        await s.error(insertActivity, ['climbing', names, '{}', false, null]),
      ).toMatch(/activity_needs_crew/);
      expect(
        await s.error(insertActivity, [
          'zipline',
          names,
          '{rescuer}',
          true,
          500,
        ]),
      ).toMatch(/activity_wind_limit_max/);
    });
  });

  it('start active', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      const rows = await s.rows<{ active: boolean }>(
        'select active from public.activity',
      );
      expect(rows.every((r) => r.active)).toBe(true);
    });
  });
});

describe('the equipment register', () => {
  const ITEM = 'f1000000-0000-4000-8000-000000000001';
  const addItem = `
    insert into public.equipment (id, kind, label, check_every_days)
    values ($1, 'harness', $2, 30)`;
  const addCheck = `
    insert into public.equipment_check (id, equipment_id, at, passed, recorded_by)
    values ($1, $2, now(), $3, $4)`;

  it('is kept by equipment.manage; anyone recording checks checks gear', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await s.error(addItem, [ITEM, 'H-01'])).toMatch(
        /row-level security/,
      );

      await s.as(SUPERVISOR);
      expect(await s.count(addItem, [ITEM, 'H-01'])).toBe(1);
      expect(
        await s.count(
          `update public.equipment set retired = true where id = $1`,
          [ITEM],
        ),
      ).toBe(1);
      expect(await s.error(`delete from public.equipment`)).toMatch(
        /permission denied/,
      );

      await s.as(OPERATOR);
      const id = 'f2000000-0000-4000-8000-000000000001';
      expect(
        await s.count(`${addCheck} on conflict (id) do nothing`, [
          id,
          ITEM,
          false,
          OPERATOR,
        ]),
      ).toBe(1);
      expect(
        await s.count(`${addCheck} on conflict (id) do nothing`, [
          id,
          ITEM,
          false,
          OPERATOR,
        ]),
      ).toBe(0);
      expect(
        await s.error(addCheck, [
          'f2000000-0000-4000-8000-000000000002',
          ITEM,
          true,
          OWNER,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.error(`update public.equipment_check set passed = true`),
      ).toMatch(/permission denied/);
    });
  });

  it('keeps tags unique and intervals sane', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.count(addItem, [ITEM, 'H-01']);
      expect(
        await s.error(addItem, [
          'f1000000-0000-4000-8000-000000000002',
          'H-01',
        ]),
      ).toMatch(/duplicate key/);
      expect(
        await s.error(
          `insert into public.equipment (kind, label, check_every_days) values ('rope', 'R-1', 0)`,
        ),
      ).toMatch(/check constraint/);
    });
  });
});

describe('the inspection planner', () => {
  const PLAN = 'f3000000-0000-4000-8000-000000000001';
  const title = JSON.stringify({ ar: 'سنوي', fr: 'Annuelle', en: 'Yearly' });
  const addPlan = `
    insert into public.inspection_plan (id, activity_id, kind, title, every_days)
    values ($1, $2, 'periodic', $3::jsonb, 365)`;
  const addRecord = `
    insert into public.inspection_record (id, plan_id, done_on, inspector, passed, recorded_by)
    values ($1, $2, $3::date, 'Body', true, $4)`;

  it('is kept and filled in by inspections.manage', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await s.error(addPlan, [PLAN, ZIPLINE, title])).toMatch(
        /row-level security/,
      );

      await s.as(SUPERVISOR);
      expect(await s.count(addPlan, [PLAN, ZIPLINE, title])).toBe(1);
      const rec = 'f4000000-0000-4000-8000-000000000001';
      expect(
        await s.count(addRecord, [rec, PLAN, '2026-11-01', SUPERVISOR]),
      ).toBe(1);
      expect(await s.error(`delete from public.inspection_record`)).toMatch(
        /permission denied/,
      );

      await s.as(OPERATOR);
      expect(
        await s.error(addRecord, [
          'f4000000-0000-4000-8000-000000000002',
          PLAN,
          '2026-11-01',
          OPERATOR,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.rows('select id from public.inspection_record'),
      ).toHaveLength(1);
    });
  });

  it('refuses an inspection dated in the future, or someone else’s', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.count(addPlan, [PLAN, ZIPLINE, title]);
      expect(
        await s.error(addRecord, [
          'f4000000-0000-4000-8000-000000000003',
          PLAN,
          '2999-01-01',
          OWNER,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.error(addRecord, [
          'f4000000-0000-4000-8000-000000000004',
          PLAN,
          '2026-11-01',
          SUPERVISOR,
        ]),
      ).toMatch(/row-level security/);
    });
  });
});

describe('incident reports', () => {
  const MINE = 'f5000000-0000-4000-8000-000000000001';
  const OWNERS = 'f5000000-0000-4000-8000-000000000002';
  const PHOTO = 'f6000000-0000-4000-8000-000000000001';
  const report = `
    insert into public.incident (id, kind, activity_id, occurred_at, description, person_involved, reported_by)
    values ($1, 'injury', $2, $3::timestamptz, 'Grazed hand', 'A visitor', $4)`;
  const note = `
    insert into public.incident_note (id, incident_id, note, closes, recorded_by)
    values ($1, $2, 'Dressing changed, rider fine', true, $3)`;
  const upload = `insert into storage.objects (bucket_id, name) values ('incident-photos', $1)`;
  const earlier = '2026-11-30T09:00:00Z';

  it('are read by their reporter and by incidents.manage only', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      const sql = `${report} on conflict (id) do nothing`;
      expect(await s.count(sql, [MINE, ZIPLINE, earlier, OPERATOR])).toBe(1);
      expect(await s.count(sql, [MINE, ZIPLINE, earlier, OPERATOR])).toBe(0);
      await s.as(OWNER);
      await s.count(report, [OWNERS, ZIPLINE, earlier, OWNER]);

      await s.as(OPERATOR);
      expect(await s.rows('select id from public.incident')).toEqual([
        { id: MINE },
      ]);
      await s.as(SUPERVISOR);
      expect(await s.rows('select id from public.incident')).toHaveLength(2);
      await s.as(STRANGER);
      expect(await s.rows('select id from public.incident')).toEqual([]);
      await s.as(null);
      expect(await s.error('select id from public.incident')).toMatch(
        /permission denied/,
      );
    });
  });

  it('refuse a report in someone else’s name or in the future, and any edit', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await s.error(report, [MINE, ZIPLINE, earlier, OWNER])).toMatch(
        /row-level security/,
      );
      expect(
        await s.error(report, [
          MINE,
          ZIPLINE,
          '2999-01-01T00:00:00Z',
          OPERATOR,
        ]),
      ).toMatch(/row-level security/);
      await s.count(report, [MINE, ZIPLINE, earlier, OPERATOR]);
      expect(
        await s.error(`update public.incident set description = 'x'`),
      ).toMatch(/permission denied/);
      expect(await s.error(`delete from public.incident`)).toMatch(
        /permission denied/,
      );
    });
  });

  it('get follow-ups from incidents.manage, which the reporter can read', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      await s.count(report, [MINE, ZIPLINE, earlier, OPERATOR]);
      expect(
        await s.error(note, [
          'f7000000-0000-4000-8000-000000000001',
          MINE,
          OPERATOR,
        ]),
      ).toMatch(/row-level security/);
      await s.as(SUPERVISOR);
      expect(
        await s.count(note, [
          'f7000000-0000-4000-8000-000000000002',
          MINE,
          SUPERVISOR,
        ]),
      ).toBe(1);
      await s.as(OPERATOR);
      expect(await s.rows('select closes from public.incident_note')).toEqual([
        { closes: true },
      ]);
    });
  });

  it('keep their photos to the same people', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      await s.count(report, [MINE, ZIPLINE, earlier, OPERATOR]);
      await s.as(OWNER);
      await s.count(report, [OWNERS, ZIPLINE, earlier, OWNER]);

      await s.as(OPERATOR);
      expect(await s.count(upload, [`${MINE}/${PHOTO}.jpg`])).toBe(1);
      expect(await s.error(upload, [`${OWNERS}/${PHOTO}.jpg`])).toMatch(
        /row-level security/,
      );
      expect(await s.error(upload, [`${MINE}/../x.jpg`])).toMatch(
        /row-level security/,
      );
      expect(
        await s.rows(
          `select name from storage.objects where bucket_id = 'incident-photos'`,
        ),
      ).toEqual([{ name: `${MINE}/${PHOTO}.jpg` }]);

      await s.as(OWNER);
      await s.count(upload, [`${OWNERS}/${PHOTO}.jpg`]);
      await s.as(OPERATOR);
      expect(
        await s.rows(
          `select name from storage.objects where bucket_id = 'incident-photos'`,
        ),
      ).toHaveLength(1);
      await s.as(SUPERVISOR);
      expect(
        await s.rows(
          `select name from storage.objects where bucket_id = 'incident-photos'`,
        ),
      ).toHaveLength(2);
    });
  });
});

describe('staff qualifications', () => {
  const ARCHERY = 'd0000000-0000-4000-8000-000000000003';
  const day = '2026-12-01';
  const NEW = 'f7000000-0000-4000-8000-0000000000f1';
  const add = `
    insert into public.qualification
      (id, staff_id, kind, issued_on, valid_until, recorded_by)
    values ($1, $2, $3, $4::date, $5::date, $6)`;
  const rota = (staffId: string, activityId: string, role: string) =>
    JSON.stringify([{ activityId, staffId, role }]);
  const save = `select * from public.save_rota($1, $2::jsonb)`;

  it('need the same certificate per post as the app asks', async () => {
    await scenario(async (s) => {
      for (const kind of ACTIVITY_KINDS) {
        for (const role of DUTY_ROLES) {
          const [row] = await s.rows<{ q: string | null }>(
            'select private.required_qualification($1, $2) as q',
            [kind, role],
          );
          expect(row?.q ?? null, `${kind} ${role}`).toBe(
            requiredQualification(kind, role),
          );
        }
      }
    });
  });

  it('are recorded by the owner only, as themselves, not dated ahead', async () => {
    await scenario(async (s) => {
      for (const who of [SUPERVISOR, OPERATOR]) {
        await s.as(who);
        expect(
          await s.error(add, [NEW, who, 'first-aid', '2026-01-01', null, who]),
        ).toMatch(/row-level security/);
      }
      await s.as(OWNER);
      expect(
        await s.error(add, [
          NEW,
          OPERATOR,
          'first-aid',
          '2999-01-01',
          null,
          OWNER,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.error(add, [
          NEW,
          OPERATOR,
          'first-aid',
          '2026-01-01',
          null,
          SUPERVISOR,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.error(add, [
          NEW,
          OPERATOR,
          'first-aid',
          '2026-06-01',
          '2026-05-01',
          OWNER,
        ]),
      ).toMatch(/check constraint/);
      expect(
        await s.count(add, [
          NEW,
          OPERATOR,
          'first-aid',
          '2026-01-01',
          '2027-12-31',
          OWNER,
        ]),
      ).toBe(1);

      await s.as(OPERATOR);
      expect(
        await s.rows('select kind from public.qualification where id = $1', [
          NEW,
        ]),
      ).toEqual([{ kind: 'first-aid' }]);
      await s.as(STRANGER);
      expect(await s.rows('select id from public.qualification')).toEqual([]);
    });
  });

  it('are withdrawn, never edited, deleted or restored', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.count(add, [
        NEW,
        OPERATOR,
        'first-aid',
        '2026-01-01',
        null,
        OWNER,
      ]);
      expect(
        await s.error(
          `update public.qualification set valid_until = '2099-01-01' where id = $1`,
          [NEW],
        ),
      ).toMatch(/permission denied/);
      expect(
        await s.error('delete from public.qualification where id = $1', [NEW]),
      ).toMatch(/permission denied/);

      await s.as(SUPERVISOR);
      expect(
        await s.count(
          'update public.qualification set withdrawn = true where id = $1',
          [NEW],
        ),
      ).toBe(0);

      await s.as(OWNER);
      expect(
        await s.count(
          'update public.qualification set withdrawn = true where id = $1',
          [NEW],
        ),
      ).toBe(1);
      expect(
        await s.count(
          'update public.qualification set withdrawn = false where id = $1',
          [NEW],
        ),
      ).toBe(0);
    });
  });

  it('keep the unqualified off a post that needs a certificate', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      // The owner holds no first-aid certificate yet.
      expect(
        await s.error(save, [day, rota(OWNER, ZIPLINE, 'first-aider')]),
      ).toMatch(/not-qualified: first-aider needs first-aid/);
      // Nor the archery instructor's, though the operator is a rescuer.
      expect(
        await s.error(save, [day, rota(OPERATOR, ARCHERY, 'instructor')]),
      ).toMatch(/not-qualified/);
      // A direct write is checked the same way.
      expect(
        await s.error(
          `insert into public.duty (day, activity_id, staff_id, role)
           values ($1, $2, $3, 'first-aider')`,
          [day, ZIPLINE, OWNER],
        ),
      ).toMatch(/not-qualified/);

      await s.count(add, [
        NEW,
        OWNER,
        'first-aid',
        '2026-01-01',
        '2026-11-30',
        OWNER,
      ]);
      // Its last day was the day before.
      expect(
        await s.error(save, [day, rota(OWNER, ZIPLINE, 'first-aider')]),
      ).toMatch(/not-qualified/);
      expect(
        await s.rows(save, ['2026-11-30', rota(OWNER, ZIPLINE, 'first-aider')]),
      ).toHaveLength(1);
      // A host needs nothing.
      expect(
        await s.rows(save, [day, rota(OWNER, ZIPLINE, 'host')]),
      ).toHaveLength(1);
    });
  });

  it('stop counting once withdrawn', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.count(add, [NEW, OWNER, 'first-aid', '2026-01-01', null, OWNER]);
      expect(
        await s.rows(save, [day, rota(OWNER, ZIPLINE, 'first-aider')]),
      ).toHaveLength(1);
      await s.count(
        'update public.qualification set withdrawn = true where id = $1',
        [NEW],
      );
      expect(
        await s.error(save, [day, rota(OWNER, ZIPLINE, 'first-aider')]),
      ).toMatch(/not-qualified/);
    });
  });
});

describe('the emergency plan', () => {
  const L = (s: string) => ({ ar: `ع ${s}`, fr: s, en: s });
  const save = `select public.save_emergency_plan($1::jsonb, $2::jsonb)`;
  const sections = JSON.stringify([
    { title: L('Alarm'), body: L('Stop and call') },
    { title: L('Rescue'), body: L('From the tower') },
  ]);
  const contacts = JSON.stringify([
    { name: L('Manager'), phone: '+216 00 000 000' },
  ]);

  it('is written by the owner only, and read by all staff', async () => {
    await scenario(async (s) => {
      for (const who of [SUPERVISOR, OPERATOR]) {
        await s.as(who);
        expect(await s.error(save, [sections, contacts])).toMatch(
          /Not allowed/,
        );
      }
      await s.as(OWNER);
      await s.rows(save, [sections, contacts]);
      await s.as(OPERATOR);
      expect(
        await s.rows(
          `select position, title ->> 'en' as t from public.emergency_section order by position`,
        ),
      ).toEqual([
        { position: 0, t: 'Alarm' },
        { position: 1, t: 'Rescue' },
      ]);
      expect(
        await s.rows('select phone from public.emergency_contact'),
      ).toEqual([{ phone: '+216 00 000 000' }]);
      // An operator's delete touches nothing.
      expect(
        await s.count('delete from public.emergency_section where true'),
      ).toBe(0);
      await s.as(STRANGER);
      expect(await s.rows('select * from public.emergency_section')).toEqual(
        [],
      );
    });
  });

  it('is replaced whole, and refuses a missing language or a bad number', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.rows(save, [sections, contacts]);
      await s.rows(save, [
        JSON.stringify([{ title: L('Only'), body: L('One') }]),
        '[]',
      ]);
      expect(
        await s.rows('select count(*)::int as n from public.emergency_section'),
      ).toEqual([{ n: 1 }]);
      expect(
        await s.rows('select count(*)::int as n from public.emergency_contact'),
      ).toEqual([{ n: 0 }]);
      expect(
        await s.error(save, [
          JSON.stringify([{ title: { ...L('x'), ar: ' ' }, body: L('y') }]),
          '[]',
        ]),
      ).toMatch(/check constraint/);
      expect(
        await s.error(save, [
          '[]',
          JSON.stringify([{ name: L('Doctor'), phone: 'call me' }]),
        ]),
      ).toMatch(/check constraint/);
      // A refused save leaves the plan as it was.
      expect(
        await s.rows('select count(*)::int as n from public.emergency_section'),
      ).toEqual([{ n: 1 }]);
    });
  });
});

describe('the drill log', () => {
  const DRILL = 'f8000000-0000-4000-8000-000000000001';
  const add = `
    insert into public.drill (id, done_on, activity_id, scenario, participants, recorded_by)
    values ($1, $2::date, $3, 'Rider stuck mid-line', $4::uuid[], $5)`;

  it('is filled in by drills.record, as yourself, and read by all staff', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.error(add, [
          DRILL,
          '2026-11-20',
          ZIPLINE,
          `{${OPERATOR}}`,
          OPERATOR,
        ]),
      ).toMatch(/row-level security/);
      await s.as(SUPERVISOR);
      expect(
        await s.error(add, [
          DRILL,
          '2026-11-20',
          ZIPLINE,
          `{${OPERATOR}}`,
          OWNER,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.error(add, [
          DRILL,
          '2999-01-01',
          ZIPLINE,
          `{${OPERATOR}}`,
          SUPERVISOR,
        ]),
      ).toMatch(/row-level security/);
      expect(
        await s.count(add, [
          DRILL,
          '2026-11-20',
          ZIPLINE,
          `{${OPERATOR},${SUPERVISOR}}`,
          SUPERVISOR,
        ]),
      ).toBe(1);
      expect(await s.error(`update public.drill set scenario = 'x'`)).toMatch(
        /permission denied/,
      );
      await s.as(OPERATOR);
      expect(await s.rows('select scenario from public.drill')).toEqual([
        { scenario: 'Rider stuck mid-line' },
      ]);
      await s.as(STRANGER);
      expect(await s.rows('select id from public.drill')).toEqual([]);
    });
  });

  it('takes only team members as participants', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      expect(
        await s.error(add, [DRILL, '2026-11-20', null, `{${STRANGER}}`, OWNER]),
      ).toMatch(/unknown-participant/);
      expect(
        await s.error(add, [DRILL, '2026-11-20', null, '{}', OWNER]),
      ).toMatch(/check constraint/);
    });
  });
});

describe('movie nights', () => {
  const SHOW = 'f9000000-0000-4000-8000-000000000001';
  const addShow = `
    insert into public.screening (id, title, starts_at, capacity, licence_ref)
    values ($1, 'Film', now(), $2, $3)`;
  let n = 0;
  const door = (s: Session, who: string, delta: 1 | -1, id?: string) =>
    s.count(
      `insert into public.door_count (id, screening_id, delta, at, recorded_by)
       values ($1, $2, $3, now(), $4) on conflict (id) do nothing`,
      [
        id ?? `fa000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
        SHOW,
        delta,
        who,
      ],
    );
  const doorError = (s: Session, who: string, delta: 1 | -1) =>
    s.error(
      `insert into public.door_count (id, screening_id, delta, at, recorded_by)
       values ($1, $2, $3, now(), $4)`,
      [
        `fa000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
        SHOW,
        delta,
        who,
      ],
    );

  it('are planned by owners and supervisors, read by all staff', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await s.error(addShow, [SHOW, 50, 'L-1'])).toMatch(
        /row-level security/,
      );
      await s.as(SUPERVISOR);
      expect(await s.count(addShow, [SHOW, 50, 'L-1'])).toBe(1);
      expect(await s.error(addShow, [crypto.randomUUID(), 0, null])).toMatch(
        /check constraint/,
      );
      expect(
        await s.error('delete from public.screening where id = $1', [SHOW]),
      ).toMatch(/permission denied/);
      await s.as(OPERATOR);
      expect(
        await s.count(
          'update public.screening set capacity = 999 where id = $1',
          [SHOW],
        ),
      ).toBe(0);
      expect(await s.rows('select capacity from public.screening')).toEqual([
        { capacity: 50 },
      ]);
    });
  });

  it('count people in up to the capacity, and out while any are in', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.count(addShow, [SHOW, 2, 'L-1']);
      await s.as(OPERATOR);
      expect(await doorError(s, OPERATOR, -1)).toMatch(/door-closed: empty/);
      const first = 'fa000000-0000-4000-8000-0000000000f1';
      expect(await door(s, OPERATOR, 1, first)).toBe(1);
      expect(await door(s, OPERATOR, 1)).toBe(1);
      expect(await doorError(s, OPERATOR, 1)).toMatch(/door-closed: full/);
      // A resend of a stored count is kept once, not refused as full.
      expect(await door(s, OPERATOR, 1, first)).toBe(0);
      expect(await door(s, OPERATOR, -1)).toBe(1);
      expect(await door(s, OPERATOR, 1)).toBe(1);
      expect(
        await s.rows('select sum(delta)::int as inside from public.door_count'),
      ).toEqual([{ inside: 2 }]);
      expect(await s.error('delete from public.door_count')).toMatch(
        /permission denied/,
      );
      // Only as yourself.
      expect(await doorError(s, SUPERVISOR, -1)).toMatch(/row-level security/);
    });
  });

  it('keep the doors shut without a licence, when cancelled, or another day', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.count(addShow, [SHOW, 50, null]);
      expect(await doorError(s, OWNER, 1)).toMatch(/no-licence/);
      await s.count(
        `update public.screening set licence_ref = 'L-1', cancelled = true where id = $1`,
        [SHOW],
      );
      expect(await doorError(s, OWNER, 1)).toMatch(/cancelled/);
      await s.count(
        `update public.screening set cancelled = false, starts_at = now() + interval '3 days' where id = $1`,
        [SHOW],
      );
      expect(await doorError(s, OWNER, 1)).toMatch(/not-today/);
    });
  });
});

describe('system health', () => {
  const health = 'select public.system_health() as h';

  it('is read by staff.manage only', async () => {
    await scenario(async (s) => {
      for (const who of [SUPERVISOR, OPERATOR]) {
        await s.as(who);
        expect(await s.error(health)).toMatch(/Not allowed/);
      }
      await s.as(null);
      expect(await s.error(health)).toMatch(/permission denied/);
    });
  });

  it('gives the database size, the files’ size and the last backup', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      const [before] = await s.rows<{ h: Record<string, unknown> }>(health);
      expect(Number(before?.h['database_bytes'])).toBeGreaterThan(0);

      await s.as(null);
      await s.rows('reset role');
      await s.rows(
        `insert into public.backup_log (finished_at, object_key, size_bytes) values
           (now() + interval '1 hour', 'old', 100),
           (now() + interval '2 hours', 'new', 250)`,
      );
      await s.rows(
        `insert into storage.buckets (id, name) values ('incident-photos', 'incident-photos')
         on conflict do nothing`,
      );
      const [files] = await s.rows<{ n: string }>(
        `select coalesce(sum((metadata ->> 'size')::bigint), 0)::text as n from storage.objects`,
      );
      await s.rows(
        `insert into storage.objects (bucket_id, name, metadata) values
           ('incident-photos', 'a.jpg', '{"size": 1000}'),
           ('incident-photos', 'b.jpg', '{"size": 500}')`,
      );
      await s.as(OWNER);
      const [after] = await s.rows<{ h: Record<string, unknown> }>(health);
      expect(Number(after?.h['storage_bytes'])).toBe(Number(files?.n) + 1500);
      expect(after?.h['last_backup']).toMatchObject({ size_bytes: 250 });
    });
  });
});

describe('the audit log', () => {
  const SHOW = 'fb000000-0000-4000-8000-000000000001';
  const latest = `
    select actor::text, actor_name, table_name, action, row_key, subject, before, after
    from public.audit_log order by id desc limit 1`;

  it('records who changed what, only what changed', async () => {
    await scenario(async (s) => {
      await s.as(SUPERVISOR);
      await s.count(
        `insert into public.screening (id, title, starts_at, capacity)
         values ($1, 'Film', now(), 50)`,
        [SHOW],
      );
      await s.count(
        `update public.screening set capacity = 40, title = 'Film' where id = $1`,
        [SHOW],
      );
      await s.as(OWNER);
      expect(await s.rows(latest)).toEqual([
        {
          actor: SUPERVISOR,
          actor_name: 'Supervisor',
          table_name: 'screening',
          action: 'update',
          row_key: SHOW,
          subject: 'Film',
          before: { capacity: 50 },
          after: { capacity: 40 },
        },
      ]);
      const [insert] = await s.rows<{
        action: string;
        after: { title: string };
      }>(
        `select action, after from public.audit_log
         where table_name = 'screening' and action = 'insert' and row_key = $1`,
        [SHOW],
      );
      expect(insert?.after.title).toBe('Film');
    });
  });

  it('skips an update that changes nothing, and keeps a deleted row', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      const [before] = await s.rows<{ n: number }>(
        'select count(*)::int as n from public.audit_log',
      );
      await s.count(
        `update public.activity set wind_limit_kmh = wind_limit_kmh where id = $1`,
        [ZIPLINE],
      );
      const [after] = await s.rows<{ n: number }>(
        'select count(*)::int as n from public.audit_log',
      );
      expect(after?.n).toBe(before?.n);

      await s.rows(
        `select public.save_emergency_plan($1::jsonb, '[]'::jsonb)`,
        [
          JSON.stringify([
            {
              title: { ar: 'ع', fr: 'A', en: 'A' },
              body: { ar: 'ع', fr: 'B', en: 'B' },
            },
          ]),
        ],
      );
      await s.rows(
        `select public.save_emergency_plan('[]'::jsonb, '[]'::jsonb)`,
      );
      const [gone] = await s.rows<{
        action: string;
        before: { title: { en: string } };
      }>(latest);
      expect(gone).toMatchObject({
        action: 'delete',
        before: { title: { en: 'A' } },
      });
    });
  });

  it('is read by staff.manage only, and written by no one', async () => {
    await scenario(async (s) => {
      for (const who of [SUPERVISOR, OPERATOR]) {
        await s.as(who);
        expect(await s.rows('select id from public.audit_log')).toEqual([]);
      }
      await s.as(OWNER);
      expect(
        await s.error(
          `insert into public.audit_log (table_name, action) values ('x', 'insert')`,
        ),
      ).toMatch(/permission denied/);
      expect(await s.error('delete from public.audit_log')).toMatch(
        /permission denied/,
      );
      expect(
        await s.error(`update public.audit_log set actor_name = 'someone'`),
      ).toMatch(/permission denied/);
    });
  });
});

describe('error reports', () => {
  let n = 0;
  const report = (s: Session, who: string, at = 'now()') =>
    s.count(
      `insert into public.error_report
         (id, at, fingerprint, name, message, route, device, recorded_by)
       values ($1, ${at}, 'a1b2c3d4', 'TypeError', 'x is undefined', '/', 'Chrome 131 · Android', $2)`,
      [`fc000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, who],
    );

  it('are sent by any active staff, as themselves, and read by the owner', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await report(s, OPERATOR)).toBe(1);
      expect(await s.rows('select id from public.error_report')).toEqual([]);
      await s
        .error(
          `insert into public.error_report (id, at, fingerprint, name, message, route, device, recorded_by)
           values (gen_random_uuid(), now(), 'a1b2c3d4', 'E', 'm', '/', 'd', $1)`,
          [SUPERVISOR],
        )
        .then((e) => expect(e).toMatch(/row-level security/));
      await s.as(FORMER);
      await s
        .error(
          `insert into public.error_report (id, at, fingerprint, name, message, route, device, recorded_by)
           values (gen_random_uuid(), now(), 'a1b2c3d4', 'E', 'm', '/', 'd', $1)`,
          [FORMER],
        )
        .then((e) => expect(e).toMatch(/row-level security/));
      await s.as(OWNER);
      expect(
        await s.rows(
          'select message, recorded_by::text as by from public.error_report',
        ),
      ).toEqual([{ message: 'x is undefined', by: OPERATOR }]);
      expect(await s.error('delete from public.error_report')).toMatch(
        /permission denied/,
      );
    });
  });

  it('stop at 50 per person per day, and drop those older than 90 days', async () => {
    await scenario(async (s) => {
      await s.rows('reset role');
      await s.rows(
        `insert into public.error_report
           (id, at, fingerprint, name, message, route, device, recorded_by, received_at)
         values (gen_random_uuid(), now(), 'a1b2c3d4', 'E', 'old', '/', 'd', $1, now() - interval '91 days')`,
        [OWNER],
      );
      await s.as(OPERATOR);
      for (let i = 0; i < 50; i++) expect(await report(s, OPERATOR)).toBe(1);
      expect(
        await s.error(
          `insert into public.error_report (id, at, fingerprint, name, message, route, device, recorded_by)
           values (gen_random_uuid(), now(), 'a1b2c3d4', 'E', 'm', '/', 'd', $1)`,
          [OPERATOR],
        ),
      ).toMatch(/too-many-reports/);
      await s.as(OWNER);
      expect(
        await s.rows(
          `select count(*)::int as n from public.error_report where message = 'old'`,
        ),
      ).toEqual([{ n: 0 }]);
    });
  });
});

describe('the weather forecast', () => {
  it('is read by active staff only, and written by nobody in the app', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(
        await s.rows('select id, points from public.weather_forecast'),
      ).toEqual([{ id: 1, points: [] }]);
      expect(
        await s.error(
          `update public.weather_forecast set points = '[{"x":1}]'`,
        ),
      ).toMatch(/permission denied/);
      expect(await s.error('select public.claim_weather_refresh()')).toMatch(
        /permission denied/,
      );
      await s.as(FORMER);
      expect(await s.rows('select id from public.weather_forecast')).toEqual(
        [],
      );
      await s.as(null);
      expect(await s.error('select * from public.weather_forecast')).toMatch(
        /permission denied/,
      );
    });
  });

  it('is refreshed by one caller at a time, and only once it has expired', async () => {
    await scenario(async (s) => {
      await s.rows('reset role');
      await s.rows('set local role service_role');
      const claim = async () =>
        (
          await s.rows<{ c: boolean }>(
            'select public.claim_weather_refresh() as c',
          )
        )[0]?.c;
      expect(await claim()).toBe(true);
      expect(await claim()).toBe(false);
      await s.rows(
        `update public.weather_forecast
         set claimed_at = null, expires_at = now() + interval '3 hours'`,
      );
      expect(await claim()).toBe(false);
      await s.rows(
        `update public.weather_forecast
         set expires_at = now() - interval '1 second',
             claimed_at = now() - interval '2 minutes'`,
      );
      expect(await claim()).toBe(true);
    });
  });
});

describe('prices, opening hours and texts', () => {
  const L = (en: string) => ({ ar: `ع ${en}`, fr: `fr ${en}`, en });
  const P1 = 'ab000000-0000-4000-8000-000000000001';
  const P2 = 'ab000000-0000-4000-8000-000000000002';
  const json = (v: unknown) => JSON.stringify(v).replaceAll("'", "''");
  const prices = (lines: unknown[]) =>
    `select public.save_prices('${json(lines)}'::jsonb)`;
  const hours = (periods: unknown[], exceptions: unknown[] = []) =>
    `select public.save_opening_hours('${json(periods)}'::jsonb, '${json(exceptions)}'::jsonb)`;
  const texts = (t: Record<string, unknown>) =>
    `select public.save_park_texts('${json(t)}'::jsonb)`;
  const future = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

  it('are read by active staff and written only by the owner', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.rows(
        prices([
          {
            id: P1,
            activityId: ZIPLINE,
            name: L('Adult'),
            amountMillimes: 25000,
          },
        ]),
      );
      await s.as(OPERATOR);
      expect(await s.rows('select amount_millimes from public.price')).toEqual([
        { amount_millimes: 25000 },
      ]);
      expect(await s.error(prices([]))).toMatch(/Not allowed/);
      expect(await s.error(hours([]))).toMatch(/Not allowed/);
      expect(await s.error(texts({}))).toMatch(/Not allowed/);
      expect(await s.count(`update public.price set amount_millimes = 1`)).toBe(
        0,
      );
      await s.as(SUPERVISOR);
      expect(await s.error(prices([]))).toMatch(/Not allowed/);
      await s.as(FORMER);
      expect(await s.rows('select id from public.price')).toEqual([]);
      await s.as(null);
      for (const t of [
        'price',
        'opening_period',
        'opening_exception',
        'park_text',
      ]) {
        expect(await s.error(`select * from public.${t}`)).toMatch(
          /permission denied/,
        );
      }
    });
  });

  it('keeps prices in millimes, in order, and retires the ones left out', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.rows(
        prices([
          {
            id: P1,
            activityId: ZIPLINE,
            name: L('Adult'),
            amountMillimes: 25000,
          },
          {
            id: P2,
            activityId: null,
            name: L('Family pass'),
            amountMillimes: 60500,
          },
        ]),
      );
      await s.rows(
        prices([
          {
            id: P2,
            activityId: null,
            name: L('Family pass'),
            amountMillimes: 62000,
          },
        ]),
      );
      expect(
        await s.rows(
          'select id::text, position, amount_millimes, retired from public.price order by id',
        ),
      ).toEqual([
        { id: P1, position: 0, amount_millimes: 25000, retired: true },
        { id: P2, position: 0, amount_millimes: 62000, retired: false },
      ]);
      expect(await s.error(`delete from public.price`)).toMatch(
        /permission denied/,
      );
      expect(
        await s.error(
          prices([
            { id: P1, activityId: null, name: L('x'), amountMillimes: -1 },
          ]),
        ),
      ).toMatch(/check constraint/);
      expect(
        await s.error(
          prices([
            {
              id: P1,
              activityId: null,
              name: { ar: '', fr: 'x', en: 'x' },
              amountMillimes: 1,
            },
          ]),
        ),
      ).toMatch(/check constraint/);
      // The audit log says what changed, and only that.
      await s.as(null);
      await s.rows('reset role');
      const log = await s.rows<{ action: string; after: unknown }>(
        `select action, after from public.audit_log
         where table_name = 'price' and row_key = $1 order by id`,
        [P2],
      );
      expect(log.map((l) => l.action)).toEqual(['insert', 'update']);
      expect(log[1]?.after).toEqual({ position: 0, amount_millimes: 62000 });
    });
  });

  it('keeps a usual week of up to three periods a day, never overlapping', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.rows(
        hours([
          { weekday: 1, opens: '16:00', closes: '24:00' },
          { weekday: 1, opens: '09:00', closes: '13:00' },
          { weekday: 6, opens: '09:00', closes: '20:00' },
        ]),
      );
      expect(
        await s.rows(
          `select weekday, position, opens::text, closes::text
           from public.opening_period order by weekday, position`,
        ),
      ).toEqual([
        { weekday: 1, position: 0, opens: '09:00:00', closes: '13:00:00' },
        { weekday: 1, position: 1, opens: '16:00:00', closes: '24:00:00' },
        { weekday: 6, position: 0, opens: '09:00:00', closes: '20:00:00' },
      ]);
      expect(
        await s.error(
          hours([
            { weekday: 2, opens: '09:00', closes: '14:00' },
            { weekday: 2, opens: '13:00', closes: '18:00' },
          ]),
        ),
      ).toMatch(/overlapping-hours/);
      expect(
        await s.error(hours([{ weekday: 2, opens: '18:00', closes: '09:00' }])),
      ).toMatch(/check constraint/);
      expect(
        await s.error(
          hours(
            [8, 9, 10, 11].map((h) => ({
              weekday: 3,
              opens: `${h}:00`,
              closes: `${h}:30`,
            })),
          ),
        ),
      ).toMatch(/check constraint/);
      await s.rows(hours([{ weekday: 6, opens: '10:00', closes: '20:00' }]));
      expect(
        await s.rows('select weekday, opens::text from public.opening_period'),
      ).toEqual([{ weekday: 6, opens: '10:00:00' }]);
    });
  });

  it('keeps days that differ: future ones are edited, past ones stay', async () => {
    await scenario(async (s) => {
      await s.as(null);
      await s.rows('reset role');
      await s.rows(
        `insert into public.opening_exception (day, closed) values ('2026-01-01', true)`,
      );
      await s.as(OWNER);
      const eid = { day: future(10), closed: true, note: L('Eid') };
      const ramadan = {
        day: future(20),
        closed: false,
        opens: '20:00',
        closes: '24:00',
      };
      await s.rows(hours([], [eid, ramadan]));
      await s.rows(hours([], [ramadan]));
      expect(
        await s.rows(
          'select day::text, closed from public.opening_exception order by day',
        ),
      ).toEqual([
        { day: '2026-01-01', closed: true },
        { day: future(20), closed: false },
      ]);
      expect(
        await s.error(hours([], [{ day: '2026-01-02', closed: true }])),
      ).toMatch(/past-exception/);
      expect(
        await s.error(
          hours(
            [],
            [{ day: future(3), closed: true, opens: '09:00', closes: '10:00' }],
          ),
        ),
      ).toMatch(/check constraint/);
      expect(
        await s.error(hours([], [{ day: future(3), closed: false }])),
      ).toMatch(/check constraint/);
    });
  });

  it('keeps the texts in three languages; a missing one is removed', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      await s.rows(
        texts({ notice: L('School group at 10'), rules: L('Closed shoes') }),
      );
      await s.rows(texts({ rules: L('Closed shoes') }));
      expect(await s.rows('select key from public.park_text')).toEqual([
        { key: 'rules' },
      ]);
      expect(
        await s.error(texts({ notice: { ar: 'ع', fr: '', en: 'x' } })),
      ).toMatch(/check constraint/);
      expect(await s.error(texts({ notice: L('x'.repeat(301)) }))).toMatch(
        /check constraint/,
      );
      expect(await s.error(texts({ welcome: L('Hi') }))).toMatch(
        /check constraint/,
      );
    });
  });
});

describe('the build an error report came from', () => {
  const insert = (build: string | null) =>
    `insert into public.error_report
       (id, at, fingerprint, name, message, route, device, recorded_by, build)
     values (gen_random_uuid(), now(), 'a1b2c3d4', 'E', 'm', '/', 'd', '${OPERATOR}', ${
       build === null ? 'null' : `'${build}'`
     })`;

  it('is a short stamp, or none on older reports', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await s.count(insert('efdb672 2026-12-01'))).toBe(1);
      expect(await s.count(insert('efdb672+ 2026-12-01'))).toBe(1);
      expect(await s.count(insert(null))).toBe(1);
      expect(await s.error(insert('<script>'))).toMatch(/check constraint/);
      expect(await s.error(insert('x'.repeat(41)))).toMatch(/check constraint/);
    });
  });
});

describe('ride counts', () => {
  let n = 0;
  const tap = (s: Session, delta: 1 | -1, at = 'now()', id?: string) =>
    s.count(
      `insert into public.ride (id, activity_id, delta, at, recorded_by)
       values ($1, $2, $3, ${at}, auth.uid()) on conflict (id) do nothing`,
      [
        id ?? `ad000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
        ZIPLINE,
        delta,
      ],
    );

  it('are tapped by those who record checks, as themselves, and read by staff', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      expect(await tap(s, 1)).toBe(1);
      await s.as(SUPERVISOR);
      expect(
        await s.rows<{ n: string }>(
          'select sum(delta)::text as n from public.ride',
        ),
      ).toEqual([{ n: '1' }]);
      await s.as(OPERATOR);
      expect(
        await s.error(
          `insert into public.ride (id, activity_id, delta, at, recorded_by)
           values (gen_random_uuid(), $1, 1, now(), $2)`,
          [ZIPLINE, SUPERVISOR],
        ),
      ).toMatch(/row-level security/);
      expect(
        await s.error(
          `insert into public.ride (id, activity_id, delta, at, recorded_by)
           values (gen_random_uuid(), $1, 2, now(), auth.uid())`,
          [ZIPLINE],
        ),
      ).toMatch(/check constraint/);
      expect(await s.error(`update public.ride set delta = -1`)).toMatch(
        /permission denied/,
      );
      await s.as(FORMER);
      expect(await s.rows('select id from public.ride')).toEqual([]);
      await s
        .error(
          `insert into public.ride (id, activity_id, delta, at, recorded_by)
           values (gen_random_uuid(), $1, 1, now(), auth.uid())`,
          [ZIPLINE],
        )
        .then((e) => expect(e).toMatch(/row-level security/));
      await s.as(null);
      expect(await s.error('select * from public.ride')).toMatch(
        /permission denied/,
      );
    });
  });

  it('never go below zero in a day, and a resend is kept once', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      const id = 'ad000000-0000-4000-8000-0000000000ff';
      expect(await tap(s, 1, 'now()', id)).toBe(1);
      expect(await tap(s, 1, 'now()', id)).toBe(0);
      expect(await tap(s, -1)).toBe(1);
      expect(
        await s.error(
          `insert into public.ride (id, activity_id, delta, at, recorded_by)
         values (gen_random_uuid(), $1, -1, now(), auth.uid())`,
          [ZIPLINE],
        ),
      ).toMatch(/no-ride-to-undo/);
      // Yesterday's rides don't pay for today's undo.
      expect(await tap(s, 1, "now() - interval '1 day'")).toBe(1);
      expect(
        await s.error(
          `insert into public.ride (id, activity_id, delta, at, recorded_by)
         values (gen_random_uuid(), $1, -1, now(), auth.uid())`,
          [ZIPLINE],
        ),
      ).toMatch(/no-ride-to-undo/);
      expect(
        await s.error(
          `insert into public.ride (id, activity_id, delta, at, recorded_by)
         values (gen_random_uuid(), $1, 1, now() + interval '2 hours', auth.uid())`,
          [ZIPLINE],
        ),
      ).toMatch(/row-level security/);
    });
  });

  it('add up per activity and day', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      await tap(s, 1);
      await tap(s, 1);
      await tap(s, -1);
      await tap(s, 1, "now() - interval '1 day'");
      const rows = await s.rows<{ rides: string }>(
        `select rides::text from public.ride_totals(
           ((now() at time zone 'Africa/Tunis')::date - 1),
           (now() at time zone 'Africa/Tunis')::date)`,
      );
      expect(rows.map((r) => r.rides)).toEqual(['1', '1']);
    });
  });

  it('wear gear: rides since its last passed check, against its own limit', async () => {
    await scenario(async (s) => {
      await s.as(OWNER);
      const [item] = await s.rows<{ id: string }>(
        `insert into public.equipment (kind, label, activity_id, check_every_days, check_every_rides)
         values ('trolley', 'T-RIDES', $1, 30, 500) returning id::text`,
        [ZIPLINE],
      );
      await s.count(
        `insert into public.equipment (kind, label, activity_id, check_every_days)
         values ('trolley', 'T-DAYS', $1, 30)`,
        [ZIPLINE],
      );
      expect(
        await s.error(
          `insert into public.equipment (kind, label, check_every_days, check_every_rides)
           values ('rope', 'R-0', 30, 0)`,
        ),
      ).toMatch(/check constraint/);
      await tap(s, 1, "now() - interval '2 hours'");
      await s.count(
        `insert into public.equipment_check (id, equipment_id, at, passed, recorded_by)
         values (gen_random_uuid(), $1, now() - interval '1 hour', true, auth.uid())`,
        [item?.id],
      );
      await tap(s, 1);
      await tap(s, 1);
      await s.as(OPERATOR);
      expect(
        await s.rows(
          `select equipment_id::text as id, rides_since_check::int as n
           from public.equipment_wear()`,
        ),
      ).toEqual([{ id: item?.id, n: 2 }]);
    });
  });
});

describe('push notifications', () => {
  const KEY = 'B' + 'x'.repeat(86);
  const AUTH = 'a'.repeat(22);
  const subscribe = (endpoint: string, lang = 'en') =>
    `select public.save_push_subscription('${endpoint}', '${KEY}', '${AUTH}', '${lang}')`;
  const FCM = 'https://fcm.googleapis.com/fcm/send/phone-1';

  it('are turned on per phone by active staff, to a browser push service only', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      await s.rows(subscribe(FCM));
      expect(
        await s.rows('select endpoint, lang from public.push_subscription'),
      ).toEqual([{ endpoint: FCM, lang: 'en' }]);
      expect(await s.error(subscribe('https://evil.example/x'))).toMatch(
        /not-a-push-service/,
      );
      expect(
        await s.error(subscribe('http://fcm.googleapis.com/fcm/send/x')),
      ).toMatch(/not-a-push-service/);
      // The same phone, signed in by someone else, becomes theirs.
      await s.as(SUPERVISOR);
      await s.rows(subscribe(FCM, 'ar'));
      expect(await s.rows('select lang from public.push_subscription')).toEqual(
        [{ lang: 'ar' }],
      );
      await s.as(OPERATOR);
      expect(await s.rows('select * from public.push_subscription')).toEqual(
        [],
      );
      await s.rows(`select public.delete_push_subscription('${FCM}')`);
      await s.as(SUPERVISOR);
      expect(
        await s.rows('select endpoint from public.push_subscription'),
      ).toHaveLength(1);
      await s.rows(`select public.delete_push_subscription('${FCM}')`);
      expect(
        await s.rows('select endpoint from public.push_subscription'),
      ).toEqual([]);
      await s.as(FORMER);
      expect(await s.error(subscribe(FCM))).toMatch(/Not active staff/);
      await s.as(null);
      expect(await s.error(subscribe(FCM))).toMatch(/permission denied/);
    });
  });

  it('queue a failed check, an incident, and nothing for a passed check', async () => {
    await scenario(async (s) => {
      await s.as(OPERATOR);
      await s.count(insertCheck, [
        'e0000000-0000-4000-8000-00000000ab01',
        ZIPLINE,
        'opening',
        true,
        OPERATOR,
      ]);
      await s.count(insertCheck, [
        'e0000000-0000-4000-8000-00000000ab02',
        ZIPLINE,
        'during-day',
        false,
        OPERATOR,
      ]);
      await s.count(
        `insert into public.incident (id, kind, activity_id, occurred_at, description, reported_by)
         values (gen_random_uuid(), 'injury', $1, now(), 'Grazed knee', auth.uid())`,
        [ZIPLINE],
      );
      expect(await s.error('select * from public.notification')).toMatch(
        /permission denied/,
      );
      expect(await s.error('select public.claim_notifications()')).toMatch(
        /permission denied/,
      );
      await s.as(null);
      await s.rows('reset role');
      const queued = await s.rows<{
        kind: string;
        audience: string;
        data: unknown;
        skip: string;
      }>(
        'select kind, audience::text, data, skip::text from public.notification order by id',
      );
      expect(queued).toEqual([
        {
          kind: 'check-failed',
          audience: 'checks.clear',
          data: { checkKind: 'during-day' },
          skip: OPERATOR,
        },
        {
          kind: 'incident-filed',
          audience: 'incidents.manage',
          data: { incidentKind: 'injury' },
          skip: OPERATOR,
        },
      ]);
    });
  });

  it('reach those allowed and on duty, never the one who caused it, once', async () => {
    await scenario(async (s) => {
      // Every role has a phone signed up.
      for (const [who, n] of [
        [OWNER, 1],
        [SUPERVISOR, 2],
        [OPERATOR, 3],
      ] as const) {
        await s.as(who);
        await s.rows(subscribe(`https://fcm.googleapis.com/fcm/send/p${n}`));
      }
      await s.as(null);
      await s.rows('reset role');
      await s.rows(
        `insert into public.notification (kind, activity_id, audience, also, skip)
         values ('check-failed', $1, 'checks.clear', array[$2::uuid], $3)`,
        [ZIPLINE, OPERATOR, SUPERVISOR],
      );
      await s.rows('set local role service_role');
      const [n] = await s.rows<{ id: number }>(
        'select id from public.claim_notifications()',
      );
      expect(
        await s.rows('select id from public.claim_notifications()'),
      ).toEqual([]);
      const targets = await s.rows<{ endpoint: string }>(
        'select endpoint from public.push_targets($1) order by endpoint',
        [n?.id],
      );
      // The owner may clear it; the operator is on duty there; the
      // supervisor caused it.
      expect(targets.map((t) => t.endpoint)).toEqual([
        'https://fcm.googleapis.com/fcm/send/p1',
        'https://fcm.googleapis.com/fcm/send/p3',
      ]);
    });
  });

  it('remind those who plan inspections each morning, only when one needs it', async () => {
    await scenario(async (s) => {
      await s.as(null);
      await s.rows('reset role');
      const reminders = () =>
        s.rows<{ data: unknown }>(
          `select data from public.notification where kind = 'inspections-due'`,
        );
      await s.rows('delete from public.inspection_record');
      await s.rows('delete from public.inspection_plan');
      await s.rows('select private.queue_inspection_reminder()');
      expect(await reminders()).toEqual([]);
      await s.rows(
        `insert into public.inspection_plan (id, activity_id, kind, title, every_days, external, blocks_opening)
         values
           ('ac000000-0000-4000-8000-000000000001', null, 'routine', '{"ar":"ع","fr":"f","en":"e"}', 30, false, false),
           ('ac000000-0000-4000-8000-000000000002', null, 'routine', '{"ar":"ع","fr":"f","en":"e"}', 30, false, false),
           ('ac000000-0000-4000-8000-000000000003', null, 'routine', '{"ar":"ع","fr":"f","en":"e"}', 30, false, false)`,
      );
      const today = `(now() at time zone 'Africa/Tunis')::date`;
      await s.rows(
        `insert into public.inspection_record (id, plan_id, done_on, passed, recorded_by) values
           (gen_random_uuid(), 'ac000000-0000-4000-8000-000000000002', ${today} - 25, true, $1),
           (gen_random_uuid(), 'ac000000-0000-4000-8000-000000000003', ${today} - 2, true, $1)`,
        [OWNER],
      );
      await s.rows('select private.queue_inspection_reminder()');
      expect(await reminders()).toEqual([{ data: { overdue: 1, soon: 1 } }]);
    });
  });
});
