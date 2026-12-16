// Delivers queued push notifications (feature 17). The database decides
// what to send and to whom (see the push_notifications migration); this
// only encrypts and posts to each phone's push service. It is called by
// the database itself (pg_net), with a shared secret, never by phones.
//
// Secrets: PUSH_HOOK_SECRET (also in the database's Vault),
// VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (scripts/push-setup.mjs makes
// them), VAPID_SUBJECT (a contact, as for MET Norway).
import {
  createClient,
  type SupabaseClient,
} from 'npm:@supabase/supabase-js@2.119.0';
import { type Lang, messageFor, type Queued } from './messages.ts';
import {
  b64urlDecode,
  encrypt,
  isPushEndpoint,
  ngswPayload,
  vapidAuthorization,
} from './webpush.ts';

interface Notification extends Queued {
  id: number;
  activity_id: string | null;
}

interface Target {
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: Lang;
}

/** Compares without leaking where two strings differ. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const secret = Deno.env.get('PUSH_HOOK_SECRET') ?? '';
  if (
    secret.length < 32 ||
    !same(req.headers.get('x-push-secret') ?? '', secret)
  ) {
    return new Response(null, { status: 401 });
  }
  const keys = {
    publicKey: Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
    privateKey: Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
  };
  if (!keys.publicKey || !keys.privateKey) {
    return Response.json({ error: 'not-configured' }, { status: 503 });
  }
  const subject =
    Deno.env.get('VAPID_SUBJECT') ??
    'https://github.com/AHrichi/hrichi-platform';
  const testPrefix = Deno.env.get('PUSH_TEST_ENDPOINT_PREFIX') ?? '';

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') as string,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') as string,
    { auth: { persistSession: false } },
  );
  const { data: claimed, error } = await admin.rpc('claim_notifications');
  if (error) {
    console.error(`claim failed: ${error.code}`);
    return Response.json({ error: 'claim-failed' }, { status: 500 });
  }
  let sent = 0;
  let gone = 0;
  for (const n of (claimed ?? []) as Notification[]) {
    const { data: targets } = await admin.rpc('push_targets', {
      notification_id: n.id,
    });
    const names = n.activity_id
      ? await activityName(admin, n.activity_id)
      : null;
    for (const t of (targets ?? []) as Target[]) {
      if (!isPushEndpoint(t.endpoint, testPrefix)) continue;
      const m = messageFor(n, t.lang, names?.[t.lang] ?? null);
      const result = await deliver(t, ngswPayload(m.title, m.body, m.url), {
        keys,
        subject,
        urgent: n.kind !== 'inspections-due',
      });
      if (result === 'sent') {
        sent += 1;
        await admin
          .from('push_subscription')
          .update({ last_ok_at: new Date().toISOString() })
          .eq('endpoint', t.endpoint);
      } else if (result === 'gone') {
        // The phone unsubscribed or the browser dropped it.
        gone += 1;
        await admin
          .from('push_subscription')
          .delete()
          .eq('endpoint', t.endpoint);
      }
    }
  }
  return Response.json({ notifications: claimed?.length ?? 0, sent, gone });
});

async function activityName(
  admin: SupabaseClient,
  id: string,
): Promise<Record<Lang, string> | null> {
  const { data } = await admin
    .from('activity')
    .select('name')
    .eq('id', id)
    .maybeSingle();
  return (data?.name as Record<Lang, string> | undefined) ?? null;
}

async function deliver(
  t: Target,
  payload: string,
  options: {
    keys: { publicKey: string; privateKey: string };
    subject: string;
    urgent: boolean;
  },
): Promise<'sent' | 'gone' | 'failed'> {
  try {
    const { body } = await encrypt(
      new TextEncoder().encode(payload),
      b64urlDecode(t.p256dh),
      b64urlDecode(t.auth),
    );
    const res = await fetch(t.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidAuthorization(
          t.endpoint,
          options.keys,
          options.subject,
        ),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        // A day: a phone that's off still hears about it this morning.
        TTL: '86400',
        Urgency: options.urgent ? 'high' : 'normal',
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410) return 'gone';
    if (!res.ok) console.error(`push service answered ${res.status}`);
    return res.ok ? 'sent' : 'failed';
  } catch (error) {
    console.error(`push failed: ${(error as Error).name}`);
    return 'failed';
  }
}
