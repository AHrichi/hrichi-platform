// Players' passkeys also work in the team's app (ADR-0072): a browser asks
// this app's /.well-known/webauthn which other addresses may use them, and
// only believes an answer typed as JSON. The file has no extension, so its
// type is said here. Run after prepare-hosting.mjs, which writes _headers
// from scratch:
//   node apps/products/lasertag/web/passkey-origins.mjs <built folder>
import { appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir || !existsSync(join(dir, '.well-known/webauthn'))) {
  console.error(`No .well-known/webauthn in ${dir ?? 'the built folder'}`);
  process.exit(1);
}
appendFileSync(
  join(dir, '_headers'),
  '\n/.well-known/webauthn\n  Content-Type: application/json\n',
);
console.log('Typed .well-known/webauthn as JSON');
