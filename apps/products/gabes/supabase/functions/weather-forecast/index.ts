// The weather forecast for planning (feature 12). Staff phones ask this
// function; it answers from the forecast kept in `weather_forecast` and
// asks MET Norway again only once that has expired (at least 3 hours),
// one refresh at a time. Phones never call MET Norway themselves.
//
// The gateway checks the caller's JWT (verify_jwt); the function then
// reads the forecast as the caller, so RLS decides who sees it (active
// staff), and uses the service key only to store a new one.
//
// MET_USER_AGENT (a secret) names the app and a contact, as MET Norway's
// terms require. Without it the function never calls MET Norway and says
// the forecast isn't set up.
import {
  createClient,
  type SupabaseClient,
} from 'npm:@supabase/supabase-js@2.119.0';
import {
  cacheUntil,
  forecastUrl,
  GABES,
  pointsFromMet,
  RETRY_AFTER_ERROR_MS,
  RETRY_AFTER_REFUSAL_MS,
  updatedAtOf,
} from './met.ts';

interface Row {
  points: unknown[];
  updated_at: string | null;
  fetched_at: string | null;
  last_modified: string | null;
}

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
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
  }
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers,
  });
}

function parkPoint(): { lat: number; lon: number } {
  const lat = Number(Deno.env.get('GABES_PARK_LAT') || NaN);
  const lon = Number(Deno.env.get('GABES_PARK_LON') || NaN);
  const valid =
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180;
  return valid ? { lat, lon } : GABES;
}

const SELECT = 'points, updated_at, fetched_at, last_modified';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return reply(req, 204, null);
  if (req.method !== 'GET' && req.method !== 'POST') {
    return reply(req, 405, { error: 'method' });
  }

  const url = Deno.env.get('SUPABASE_URL') as string;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') as string;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') as string;
  const userAgent = Deno.env.get('MET_USER_AGENT')?.trim() ?? '';

  // As the caller: only active staff read the row.
  const caller = createClient(url, anonKey, {
    global: {
      headers: { Authorization: req.headers.get('Authorization') ?? '' },
    },
    auth: { persistSession: false },
  });
  const read = () =>
    caller.from('weather_forecast').select(SELECT).eq('id', 1).maybeSingle();
  const first = await read();
  if (first.error || !first.data) {
    return reply(req, 403, { error: 'not-allowed' });
  }

  if (userAgent !== '') {
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false },
    });
    const { data: claimed } = await admin.rpc('claim_weather_refresh');
    if (claimed === true) {
      await refresh(admin, first.data as Row, userAgent);
    }
  }

  const latest = (await read()).data as Row | null;
  const row = latest ?? (first.data as Row);
  return reply(req, 200, {
    configured: userAgent !== '',
    updatedAt: row.updated_at,
    fetchedAt: row.fetched_at,
    points: row.points,
  });
});

async function refresh(admin: SupabaseClient, row: Row, userAgent: string) {
  const now = new Date();
  const { lat, lon } = parkPoint();
  const headers: Record<string, string> = {
    'User-Agent': userAgent,
    Accept: 'application/json',
  };
  if (row.last_modified && row.points.length > 0) {
    headers['If-Modified-Since'] = row.last_modified;
  }
  let changes: Record<string, unknown>;
  try {
    const res = await fetch(forecastUrl(lat, lon), {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    const until = cacheUntil(res.headers.get('Expires'), now).toISOString();
    if (res.status === 200) {
      const body = await res.json();
      changes = {
        points: pointsFromMet(body, now),
        updated_at: updatedAtOf(body),
        fetched_at: now.toISOString(),
        expires_at: until,
        last_modified: res.headers.get('Last-Modified')?.slice(0, 100) ?? null,
      };
    } else if (res.status === 304) {
      await res.body?.cancel();
      changes = { fetched_at: now.toISOString(), expires_at: until };
    } else {
      await res.body?.cancel();
      console.error(`MET Norway answered ${res.status}`);
      const wait =
        res.status === 403 || res.status === 429
          ? RETRY_AFTER_REFUSAL_MS
          : RETRY_AFTER_ERROR_MS;
      changes = { expires_at: new Date(now.getTime() + wait).toISOString() };
    }
  } catch (error) {
    console.error(`MET Norway unreachable: ${(error as Error).name}`);
    changes = {
      expires_at: new Date(now.getTime() + RETRY_AFTER_ERROR_MS).toISOString(),
    };
  }
  const { error } = await admin
    .from('weather_forecast')
    .update({ ...changes, claimed_at: null })
    .eq('id', 1);
  if (error) console.error(`Storing the forecast failed: ${error.code}`);
}
