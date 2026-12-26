// Notices on the team's phones (ADR-0049). Two callers:
//
//   the database  after a visitor books or a teammate nudges, with `x-notice-token`:
//                 "send what waits". It carries nothing else; what to send
//                 and to whom is read from the database.
//   a phone       signed in, from the Notifications page: `key` (the public key
//                 a browser subscribes with) and `test` (one message to
//                 this very device).
//
// The gateway doesn't check a JWT here (the database has none to show):
// the function asks the database who the caller is instead.
//
// The signing keys are made here the first time a phone asks, and kept in
// the database's private schema. Nobody types or reads them.
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { type ClaimedNotice, deliver } from './deliver.ts';
import { type Lang, noticePayload, testText } from './messages.ts';
import { generateVapidKeys, sendPush, type VapidKeys } from './web-push.ts';

const APP = 'https://product-gabes-ops.ahmed-hrichi.workers.dev';

/** Origins allowed to call from a browser, comma-separated in the env. */
function allowedOrigin(req: Request): string | null {
  const origin = req.headers.get('Origin');
  const allowed = (Deno.env.get('GABES_APP_ORIGINS') ?? 'http://localhost:4317')
    .split(',')
    .map((o) => o.trim());
  return origin && allowed.includes(origin) ? origin : null;
}

function reply(req: Request, status: number, body: unknown): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };
  const origin = allowedOrigin(req);
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] =
      'authorization, apikey, content-type, x-client-info';
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
  }
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers,
  });
}

const url = Deno.env.get('SUPABASE_URL') as string;
const admin = createClient(
  url,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') as string,
  { auth: { persistSession: false } },
);

/** The keys kept in the database, made now if there are none. */
async function signingKeys(): Promise<VapidKeys> {
  const fresh = await generateVapidKeys();
  const { data, error } = await admin.rpc('push_keys', {
    url: `${url}/functions/v1/notices`,
    public_key: fresh.publicKey,
    private_key: fresh.privateKey,
  });
  if (error || !data?.publicKey) throw new Error(`push_keys: ${error?.code}`);
  // Push services want a contact: the app's address, not a person's.
  return { ...data, subject: APP };
}

async function sendWaiting(token: string): Promise<boolean> {
  const { data, error } = await admin.rpc('claim_notices', { token });
  if (error) return false;
  const notices = (data ?? []) as ClaimedNotice[];
  if (!notices.length) return true;
  const keys = await signingKeys();
  const now = new Date();
  const result = await deliver(notices, (target, payload, topic) =>
    sendPush(target, payload, keys, {
      now,
      urgent: true,
      // "Come to me" is no use hours later, when the phone is back on.
      ...(topic === 'nudges' ? { ttlSeconds: 3600 } : {}),
    }),
  );
  const finished = await admin.rpc('finish_notices', result);
  if (finished.error) console.error(`finish_notices: ${finished.error.code}`);
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return reply(req, 204, null);
  if (req.method !== 'POST') return reply(req, 405, { error: 'method' });

  const token = req.headers.get('x-notice-token');
  if (token) {
    try {
      return (await sendWaiting(token))
        ? reply(req, 200, { ok: true })
        : reply(req, 403, { error: 'not-allowed' });
    } catch (error) {
      console.error(`Sending failed: ${(error as Error).message}`);
      return reply(req, 500, { error: 'failed' });
    }
  }

  // As the caller: whoami() decides, never this function.
  const caller = createClient(
    url,
    Deno.env.get('SUPABASE_ANON_KEY') as string,
    {
      global: {
        headers: { Authorization: req.headers.get('Authorization') ?? '' },
      },
      auth: { persistSession: false },
    },
  );
  const { data: me, error: meError } = await caller.rpc('whoami');
  const who = me?.[0] as { staff_id: string } | undefined;
  // Anyone on the team: everyone hears nudges (ADR-0066). What each may be
  // told is the database's to say, when it is sent.
  if (meError || !who) {
    return reply(req, 403, { error: 'not-allowed' });
  }

  const body = await req.json().catch(() => null);
  try {
    if (body?.action === 'key') {
      return reply(req, 200, { publicKey: (await signingKeys()).publicKey });
    }
    if (body?.action === 'test') {
      const { data: device } = await admin
        .from('push_device')
        .select('id, endpoint, p256dh, auth, lang')
        .eq('endpoint', String(body.endpoint ?? ''))
        .eq('user_id', who.staff_id)
        .maybeSingle();
      if (!device) return reply(req, 404, { error: 'not-found' });
      const lang = device.lang as Lang;
      const result = await sendPush(
        {
          endpoint: device.endpoint,
          keys: { p256dh: device.p256dh, auth: device.auth },
        },
        noticePayload(testText(lang), 'test', lang),
        await signingKeys(),
        { now: new Date(), urgent: true, ttlSeconds: 300 },
      );
      if (result.ok) return reply(req, 200, { ok: true });
      if (result.gone) {
        await admin.rpc('finish_notices', {
          done: [],
          reached: [],
          gone: [device.id],
        });
        return reply(req, 410, { error: 'gone' });
      }
      console.error(`The push service answered ${result.status}`);
      return reply(req, 502, { error: 'push-service' });
    }
  } catch (error) {
    console.error(`${body?.action} failed: ${(error as Error).message}`);
    return reply(req, 500, { error: 'failed' });
  }
  return reply(req, 400, { error: 'action' });
});
