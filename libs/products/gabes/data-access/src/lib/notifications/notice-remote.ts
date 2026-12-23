import type { NoticeDevice, NoticeTopic } from '@ah/products/gabes/domain';
import type { Lang } from '@ah/products/gabes/domain/site';
import type { SupabaseClient } from '@supabase/supabase-js';
import { RemoteError } from '../remote-error';
import { functionError } from '../supabase/function-error';
import { callPostgrest } from '../supabase/postgrest';

/** What a browser gives when it subscribes to push. */
export interface PushAddress {
  readonly endpoint: string;
  readonly keys: { readonly p256dh: string; readonly auth: string };
}

export interface NoticeChoice {
  readonly topics: readonly NoticeTopic[];
  readonly lang: Lang;
  readonly label: string;
}

/**
 * Notifications on the team's phones (ADR-0049): this person's devices,
 * the key a browser subscribes with, and a test. The database decides who
 * may turn them on and who is told what.
 */
export interface NoticeRemote {
  /** The demo park sends nothing. */
  readonly demo: boolean;
  /** The server's public key, for `PushManager.subscribe`. */
  key(): Promise<string>;
  /** This person's own devices, the newest first. */
  devices(): Promise<readonly NoticeDevice[]>;
  /** Turns a device on, or changes what it is told. */
  save(address: PushAddress, choice: NoticeChoice): Promise<void>;
  remove(endpoint: string): Promise<void>;
  /** One notification to this device, now. */
  test(endpoint: string): Promise<void>;
}

export class SupabaseNotices implements NoticeRemote {
  readonly demo = false;
  constructor(private readonly client: () => Promise<SupabaseClient>) {}

  async key(): Promise<string> {
    const reply = (await this.call({ action: 'key' })) as {
      publicKey?: unknown;
    };
    if (typeof reply?.publicKey !== 'string') {
      throw new RemoteError('server', 'no-key');
    }
    return reply.publicKey;
  }

  async devices(): Promise<readonly NoticeDevice[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('push_device')
        .select('id, endpoint, topics, label, created_at, sent_at')
        .order('created_at', { ascending: false }),
    )) as {
      id: string;
      endpoint: string;
      topics: NoticeTopic[];
      label: string;
      created_at: string;
      sent_at: string | null;
    }[];
    return rows.map((r) => ({
      id: r.id,
      endpoint: r.endpoint,
      topics: r.topics,
      label: r.label,
      createdAt: r.created_at,
      sentAt: r.sent_at,
    }));
  }

  async save(address: PushAddress, choice: NoticeChoice): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.rpc('save_push_device', {
        endpoint: address.endpoint,
        p256dh: address.keys.p256dh,
        auth: address.keys.auth,
        topics: choice.topics,
        lang: choice.lang,
        label: choice.label,
      }),
    );
  }

  async remove(endpoint: string): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('push_device').delete().eq('endpoint', endpoint),
    );
  }

  async test(endpoint: string): Promise<void> {
    await this.call({ action: 'test', endpoint });
  }

  private async call(body: Record<string, string>): Promise<unknown> {
    const db = await this.client();
    let reply: { data: unknown; error: unknown };
    try {
      reply = await db.functions.invoke('notices', { body });
    } catch (error) {
      throw new RemoteError('offline', String(error));
    }
    if (reply.error) throw await functionError(reply.error);
    return reply.data;
  }
}

/** The demo park's: a page to look at, and nothing sent. */
export class DemoNotices implements NoticeRemote {
  readonly demo = true;
  private list: NoticeDevice[] = [];

  async key(): Promise<string> {
    throw new RemoteError('rejected', 'demo');
  }
  async devices(): Promise<readonly NoticeDevice[]> {
    return this.list;
  }
  async save(address: PushAddress, choice: NoticeChoice): Promise<void> {
    this.list = [
      {
        id: address.endpoint,
        endpoint: address.endpoint,
        topics: choice.topics,
        label: choice.label,
        createdAt: new Date().toISOString(),
        sentAt: null,
      },
      ...this.list.filter((d) => d.endpoint !== address.endpoint),
    ];
  }
  async remove(endpoint: string): Promise<void> {
    this.list = this.list.filter((d) => d.endpoint !== endpoint);
  }
  async test(): Promise<void> {
    throw new RemoteError('rejected', 'demo');
  }
}
