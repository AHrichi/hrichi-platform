import { type BuildEvent, isBuildEvent } from '@ah/products/gabes/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RemoteError } from '../remote-error';
import { callPostgrest } from '../supabase/postgrest';
import type { BuildPull, BuildRemote } from './build-remote';

const BUCKET = 'build-photos';
/** Rows per pull; the phone asks again from the last one it got. */
export const PULL_PAGE = 1000;

interface BuildEventRow {
  id: string;
  kind: string;
  at: string;
  data: unknown;
  recorded_by: string | null;
  received_at: string;
  base?: string | null;
}

/** The build log on the park's Supabase project (`build.manage`, or the crew's `build.record`). */
export class SupabaseBuildRemote implements BuildRemote {
  constructor(private readonly client: () => Promise<SupabaseClient>) {}

  async send(event: BuildEvent): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('build_event').upsert(
        {
          id: event.id,
          kind: event.kind,
          at: event.at,
          data: event.data,
          ...(event.by ? { recorded_by: event.by } : {}),
          ...(event.base === undefined ? {} : { base: event.base }),
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async pull(since: string | null): Promise<BuildPull> {
    const db = await this.client();
    let query = db
      .from('build_event')
      .select('id, kind, at, data, recorded_by, received_at, base')
      .order('received_at')
      .order('id')
      .limit(PULL_PAGE);
    // At or after: two events can share a received_at; ids dedupe them.
    if (since) query = query.gte('received_at', since);
    const rows = (await callPostgrest(query)) as BuildEventRow[];
    const events: BuildEvent[] = [];
    for (const r of rows) {
      const e = {
        id: r.id,
        kind: r.kind,
        at: r.at,
        by: r.recorded_by,
        data: r.data,
        ...(r.base === undefined || r.base === null ? {} : { base: r.base }),
      };
      if (isBuildEvent(e)) events.push(e);
    }
    return {
      events,
      latest: rows.at(-1)?.received_at ?? null,
      more: rows.length === PULL_PAGE,
    };
  }

  async uploadPhoto(id: string, bytes: ArrayBuffer): Promise<void> {
    const db = await this.client();
    let reply: { error: { message: string } | null };
    try {
      reply = (await db.storage.from(BUCKET).upload(`${id}.jpg`, bytes, {
        contentType: 'image/jpeg',
        upsert: false,
      })) as typeof reply;
    } catch (error) {
      throw new RemoteError('offline', String(error));
    }
    const error = reply.error;
    if (error && !/already exists|duplicate/i.test(error.message)) {
      throw new RemoteError(
        /fetch|network|load failed/i.test(error.message)
          ? 'offline'
          : 'rejected',
        error.message,
      );
    }
  }
}
