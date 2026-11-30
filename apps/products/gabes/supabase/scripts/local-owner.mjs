// Creates the first owner on the LOCAL Supabase stack (`supabase start`),
// so the team app can be tried end to end; everyone else is then made from
// the app's Staff screen. It refuses any URL that isn't this machine: the
// password is for local development only.
//
// Usage (from the repo root, with the stack running):
//   node apps/products/gabes/supabase/scripts/local-owner.mjs
import { execFileSync } from 'node:child_process';

const SUPABASE_CLI = [
  '-y',
  'supabase@3.1.0',
  '--workdir',
  'apps/products/gabes',
];

/** Local-only; never use it anywhere else. */
const LOCAL_OWNER = {
  signInName: 'owner',
  password: 'local-gabes-only',
  fullName: 'Owner (local)',
};
const LOGIN = `${LOCAL_OWNER.signInName}@staff.gabes.invalid`;

function status() {
  const out = execFileSync('npx', [...SUPABASE_CLI, 'status', '-o', 'json'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const json = JSON.parse(out.slice(out.indexOf('{')));
  const url = json.API_URL;
  const key = json.SERVICE_ROLE_KEY ?? json.SECRET_KEY;
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url ?? '')) {
    throw new Error(`Not a local Supabase stack: ${url}`);
  }
  if (!key) throw new Error('No service key in `supabase status`');
  return { url, key };
}

async function call(base, key, method, path, body, prefer) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
      ...(prefer ? { prefer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, json: text ? JSON.parse(text) : null };
}

const { url, key } = status();
const created = await call(url, key, 'POST', '/auth/v1/admin/users', {
  email: LOGIN,
  password: LOCAL_OWNER.password,
  email_confirm: true,
});
let id = created.json?.id;
if (created.status >= 300) {
  const list = await call(
    url,
    key,
    'GET',
    '/auth/v1/admin/users?per_page=1000',
  );
  id = list.json?.users?.find((u) => u.email === LOGIN)?.id;
  if (!id) throw new Error(`Couldn't create or find ${LOGIN}`);
}
const staff = await call(
  url,
  key,
  'POST',
  '/rest/v1/staff?on_conflict=user_id',
  {
    user_id: id,
    full_name: LOCAL_OWNER.fullName,
    role_id: 'owner',
    sign_in_name: LOCAL_OWNER.signInName,
    active: true,
  },
  'resolution=merge-duplicates',
);
if (staff.status >= 300) throw new Error(JSON.stringify(staff.json));
console.log(
  `Local owner ready: sign in as "${LOCAL_OWNER.signInName}" with "${LOCAL_OWNER.password}" (this machine only).`,
);
