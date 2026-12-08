// Staff accounts without email (ADR-0035): the admin makes an account or
// resets a password here, and hands the one-time password over in person.
// Runs on Supabase Edge Functions (Deno). The gateway checks the caller's
// JWT (verify_jwt); this function then asks the database, as the caller,
// whether they hold `staff.manage`, and only then uses the service key.
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

const DOMAIN = 'staff.gabes.invalid';
const NAME = /^[a-z0-9][a-z0-9._-]{1,30}$/;
const ROLE = /^[a-z][a-z0-9-]{1,30}$/;
// No look-alikes (0/o, 1/l/i): the password is read out or copied by hand.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Four groups of four: about 79 bits, easy to type on a phone. */
function temporaryPassword(): string {
  const out: string[] = [];
  const bytes = new Uint8Array(1);
  while (out.length < 16) {
    crypto.getRandomValues(bytes);
    const b = bytes[0] as number;
    // Rejection sampling keeps every letter equally likely.
    if (b < 256 - (256 % ALPHABET.length)) {
      out.push(ALPHABET[b % ALPHABET.length] as string);
    }
  }
  return [0, 4, 8, 12].map((i) => out.slice(i, i + 4).join('')).join('-');
}

/** Origins allowed to call from a browser, comma-separated in the env. */
function allowedOrigin(req: Request): string | null {
  const origin = req.headers.get('Origin');
  const allowed = (Deno.env.get('GABES_APP_ORIGINS') ?? 'http://localhost:4316')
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return reply(req, 204, null);
  if (req.method !== 'POST') return reply(req, 405, { error: 'method' });

  const url = Deno.env.get('SUPABASE_URL') as string;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') as string;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') as string;

  // As the caller: RLS and whoami() decide, never this function.
  const caller = createClient(url, anonKey, {
    global: {
      headers: { Authorization: req.headers.get('Authorization') ?? '' },
    },
    auth: { persistSession: false },
  });
  const { data: me, error: meError } = await caller.rpc('whoami');
  const permissions: string[] = me?.[0]?.permissions ?? [];
  if (meError || !permissions.includes('staff.manage')) {
    return reply(req, 403, { error: 'not-allowed' });
  }

  const body = await req.json().catch(() => null);
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });

  if (body?.action === 'create') {
    const signInName = String(body.signInName ?? '')
      .trim()
      .toLowerCase();
    const fullName = String(body.fullName ?? '').trim();
    const roleId = String(body.roleId ?? '');
    if (
      !NAME.test(signInName) ||
      fullName.length < 1 ||
      fullName.length > 120 ||
      !ROLE.test(roleId)
    ) {
      return reply(req, 400, { error: 'invalid' });
    }
    const { data: role } = await admin
      .from('role')
      .select('id')
      .eq('id', roleId)
      .maybeSingle();
    if (!role) return reply(req, 400, { error: 'invalid' });

    const temporary = temporaryPassword();
    const { data: created, error } = await admin.auth.admin.createUser({
      email: `${signInName}@${DOMAIN}`,
      password: temporary,
      email_confirm: true,
      user_metadata: { temporary_password: true },
    });
    if (error || !created.user) {
      const taken = /already|registered|exists/i.test(error?.message ?? '');
      return reply(req, taken ? 409 : 500, {
        error: taken ? 'name-taken' : 'failed',
      });
    }
    const { error: staffError } = await admin.from('staff').insert({
      user_id: created.user.id,
      full_name: fullName,
      role_id: roleId,
      sign_in_name: signInName,
    });
    if (staffError) {
      // No account without its staff row.
      await admin.auth.admin.deleteUser(created.user.id);
      const taken = staffError.code === '23505';
      return reply(req, taken ? 409 : 500, {
        error: taken ? 'name-taken' : 'failed',
      });
    }
    return reply(req, 200, {
      staffId: created.user.id,
      signInName,
      temporaryPassword: temporary,
    });
  }

  if (body?.action === 'reset') {
    const staffId = String(body.staffId ?? '');
    const { data: staff } = await admin
      .from('staff')
      .select('user_id, sign_in_name')
      .eq('user_id', staffId)
      .maybeSingle();
    if (!staff) return reply(req, 404, { error: 'not-found' });
    const temporary = temporaryPassword();
    const { error } = await admin.auth.admin.updateUserById(staffId, {
      password: temporary,
      user_metadata: { temporary_password: true },
    });
    if (error) return reply(req, 500, { error: 'failed' });
    return reply(req, 200, {
      staffId,
      signInName: staff.sign_in_name ?? '',
      temporaryPassword: temporary,
    });
  }

  return reply(req, 400, { error: 'invalid' });
});
