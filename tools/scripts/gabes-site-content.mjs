// Fetches what the owner last published on Gabès Adventure's public site
// (ADR-0041) so the build prerenders it: `public_site()` with the public
// key, the same call a visitor's browser makes. Runs before every build of
// `product-gabes-site`. With no answer (no network, the function not yet
// migrated) it keeps the file as it is, so the build goes on with the last
// snapshot, or with the built-in content when there is none.
//
// Usage: node tools/scripts/gabes-site-content.mjs <out.json>
import { readFileSync, writeFileSync } from 'node:fs';

const [out] = process.argv.slice(2);
if (!out) {
  console.error('Usage: node tools/scripts/gabes-site-content.mjs <out.json>');
  process.exit(1);
}

// The publishable key: public by design (the site's environment.ts has it).
const URL_ = 'https://jhnvdtigogfztcxkbldj.supabase.co';
const KEY = 'sb_publishable_P5heyWyZbHixMYGi6NExsA_nNUX0SPL';

if (process.env.GABES_SITE_OFFLINE === '1') {
  console.log('gabes-site-content: offline, snapshot kept');
  process.exit(0);
}

try {
  const res = await fetch(`${URL_}/rest/v1/rpc/public_site`, {
    method: 'POST',
    headers: {
      apikey: KEY,
      authorization: `Bearer ${KEY}`,
      'content-type': 'application/json',
    },
    body: '{}',
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const site = await res.json();
  if (typeof site !== 'object' || site === null || !('version' in site)) {
    throw new Error('not a public_site answer');
  }
  const before = readFileSync(out, 'utf8');
  const after = `${JSON.stringify(site, null, 2)}\n`;
  if (before !== after) writeFileSync(out, after);
  console.log(`gabes-site-content: version ${site.version}`);
} catch (error) {
  console.warn(`gabes-site-content: kept the snapshot (${error.message})`);
}
