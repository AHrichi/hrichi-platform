import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

/**
 * The park's database for a test: every migration and the seed on PGlite,
 * four people, and `scenario`, which runs as each of them and rolls back.
 */
const root = join(import.meta.dirname, '..');

export const OWNER = 'a0000000-0000-4000-8000-0000000000a1';
export const SUPERVISOR = 'a0000000-0000-4000-8000-0000000000a2';
export const OPERATOR = 'a0000000-0000-4000-8000-0000000000a3';
export const FORMER = 'a0000000-0000-4000-8000-0000000000a4';

/** A solved puzzle, for the forms: `openParkDb` makes 0 every answer. */
export const PROOF = `(select c || '{"number": 0}'::jsonb from public.form_challenge() c)`;

export interface Session {
  /** Act as this user from now on (null: a visitor). */
  as(userId: string | null): Promise<void>;
  /** Act as the server functions do (the service key). */
  asService(): Promise<void>;
  /** Act as the database's owner: to look behind the policies. */
  asAdmin(): Promise<void>;
  rows<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  /** The first column of the first row. */
  value<T = unknown>(sql: string, params?: unknown[]): Promise<T>;
  count(sql: string, params?: unknown[]): Promise<number>;
  /** The error a statement raises; fails the test if it succeeds. */
  error(sql: string, params?: unknown[]): Promise<string>;
}

export interface ParkDb {
  readonly db: PGlite;
  scenario(fn: (s: Session) => Promise<void>): Promise<void>;
  close(): Promise<void>;
}

export async function openParkDb(): Promise<ParkDb> {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  const run = async (...path: string[]) =>
    db.exec(readFileSync(join(root, ...path), 'utf8'));
  await run('spec', 'supabase-stand-in.sql');
  for (const file of readdirSync(join(root, 'migrations')).sort()) {
    if (file.endsWith('.sql')) await run('migrations', file);
  }
  await run('seed.sql');
  await db.exec(`
    update private.form_guard set hardness = 1;
    insert into auth.users (id, email) values
      ('${OWNER}', 'owner@example.test'),
      ('${SUPERVISOR}', 'supervisor@example.test'),
      ('${OPERATOR}', 'operator@example.test'),
      ('${FORMER}', 'former@example.test');
    insert into public.staff (user_id, full_name, role_id, active) values
      ('${OWNER}', 'Owner', 'owner', true),
      ('${SUPERVISOR}', 'Supervisor', 'supervisor', true),
      ('${OPERATOR}', 'Operator', 'operator', true),
      ('${FORMER}', 'Former supervisor', 'supervisor', false);
  `);

  async function scenario(fn: (s: Session) => Promise<void>): Promise<void> {
    await db.exec('begin');
    let savepoint = 0;
    const claims = (userId: string | null) =>
      db.query(`select set_config('request.jwt.claims', $1, true)`, [
        userId ? JSON.stringify({ sub: userId, role: 'authenticated' }) : '',
      ]);
    const session: Session = {
      async as(userId) {
        await db.exec('reset role');
        await claims(userId);
        await db.exec(`set local role ${userId ? 'authenticated' : 'anon'}`);
      },
      async asService() {
        await db.exec('reset role');
        await claims(null);
        await db.exec('set local role service_role');
      },
      async asAdmin() {
        await db.exec('reset role');
        await claims(null);
      },
      async rows<T>(sql: string, params: unknown[] = []) {
        return (await db.query<T>(sql, params)).rows;
      },
      async value<T>(sql: string, params: unknown[] = []) {
        const row = (await db.query<Record<string, T>>(sql, params)).rows[0];
        return Object.values(row ?? {})[0] as T;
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

  return { db, scenario, close: () => db.close() };
}
