#!/usr/bin/env node
// Stamps a built app with the build it is: the commit and the day, e.g.
// "efdb672 2026-12-01" ("efdb672+" when the working tree had changes).
// Runs after the Angular build and before ngsw-config, so the service
// worker's hashes cover the stamped files. The app's code holds the
// placeholder below; dev servers and tests never stamp it and read "dev".
//
//   node tools/scripts/stamp-build.mjs <dir with the built .js files>
//
// GABES_BUILD in the environment overrides the stamp (a CI run can pass
// its own). Fails if no file holds the placeholder, so a refactor can't
// quietly drop it.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PLACEHOLDER = '__GABES_BUILD_STAMP__';
const SAFE = /^[\w.+ -]{1,40}$/;

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: stamp-build.mjs <dir>');
  process.exit(2);
}

function git(...args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

function stamp() {
  const given = process.env.GABES_BUILD?.trim();
  if (given) return given;
  const sha = git('rev-parse', '--short=7', 'HEAD') || 'unknown';
  const dirty = git('status', '--porcelain') !== '' ? '+' : '';
  const day = new Date().toISOString().slice(0, 10);
  return `${sha}${dirty} ${day}`;
}

const value = stamp();
if (!SAFE.test(value)) {
  console.error(`Not a usable build stamp: ${JSON.stringify(value)}`);
  process.exit(1);
}

function* files(root) {
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (name.endsWith('.js')) yield path;
  }
}

let stamped = 0;
for (const file of files(dir)) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(PLACEHOLDER)) continue;
  writeFileSync(file, text.replaceAll(PLACEHOLDER, value));
  stamped += 1;
}

if (stamped === 0) {
  console.error(`No built file in ${dir} holds ${PLACEHOLDER}.`);
  process.exit(1);
}
console.log(`Stamped ${stamped} file(s) with "${value}".`);
