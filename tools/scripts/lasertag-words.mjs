// The laser tag team app's words, for the person who translates them.
//
//   node tools/scripts/lasertag-words.mjs
//     writes the table to fill in: dist/lasertag-words.csv
//   node tools/scripts/lasertag-words.mjs <filled table.csv>
//     checks it, keeps what is good, and gives the app each part that is whole
//
// The table opens in Excel or Google Sheets, with a column for each language
// the players' app has and what is already translated in it. A part (one file
// of words) shows in a language once all its lines are there; FIRST_PIECES in
// team-i18n.ts says which ones the language can't do without.
//
// When English changes, the old translation of that line no longer counts:
// `filled.spec.ts` fails until this script has run again, and the part is in
// English until someone translates the line. Better than an old instruction.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const WORDS = join(
  import.meta.dirname,
  '../../libs/products/lasertag/feature/src/lib/team/i18n',
);
const FILLED = join(WORDS, 'filled');
const KEPT = join(FILLED, 'table.json');
const TABLE = 'dist/lasertag-words.csv';
const LANGUAGES = { fr: 'French', ar: 'Arabic', de: 'German', it: 'Italian' };
/** Each file's words. Those of `null` are inside the team's own. */
const PIECES = {
  'team.en.ts': (file) => file.TEAM_EN,
  'guide-names.en.ts': (file) => file.GUIDE_NAMES_EN,
  'guides.en.ts': (file) => file.GUIDE_STEPS.en,
  'arena-tools.en.ts': (file) => file.ARENA_TOOLS.en,
  'app.en.ts': (file) => file.APP.en,
  'project.en.ts': (file) => file.PROJECT.en,
  'find.en.ts': (file) => file.FIND.en,
  'tour.en.ts': (file) => file.TOUR.en,
  'words.en.ts': (file) => file.WORDS.en,
  'arena.en.ts': null,
  'events.en.ts': null,
  'launch.en.ts': null,
  'way.en.ts': null,
};

// Node reads TypeScript by itself, but wants the files' full names.
registerHooks({
  resolve: (name, context, next) =>
    next(/^\.\.?\/.*(?<!\.ts)$/.test(name) ? `${name}.ts` : name, context),
  load: (url, context, next) =>
    next(
      url,
      url.endsWith('.ts')
        ? { ...context, format: 'module-typescript' }
        : context,
    ),
});
const load = (path) => import(pathToFileURL(path));
const { linesOf } = await load(join(FILLED, 'filled.ts'));

/** Every English line by piece: { team: { 'app.part': 'Team' } }. */
const english = {};
for (const file of readdirSync(WORDS).filter((f) => f.endsWith('.en.ts'))) {
  if (!(file in PIECES)) throw new Error(`Add ${file} to PIECES`);
  if (PIECES[file])
    english[file.replace('.en.ts', '')] = linesOf(
      PIECES[file](await load(join(WORDS, file))),
    );
}

/** What was translated before: { fr: { team: { id: { en, to } } } }. */
const kept = existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) : {};

/** A line's translation, if it was made from the English of today. */
function translation(lang, piece, id) {
  const lines = kept[lang]?.[piece] ?? {};
  const en = english[piece][id];
  if (lines[id]?.en === en) return lines[id].to;
  // A step put in before it gives a line another id.
  return Object.values(lines).find((line) => line.en === en)?.to;
}

const blanksIn = (text) => [...new Set(text.match(/\{\d\}/g))].sort().join(' ');

/** Reads a table, with the commas or semicolons Excel likes to write. */
function readTable(path) {
  const bytes = readFileSync(path);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(
      'The table is not in UTF-8, so its accents are lost. In Excel: Save as, "CSV UTF-8".',
    );
  }
  const mark = [',', ';', '\t'].sort(
    (a, b) =>
      text.split('\n')[0].split(b).length - text.split('\n')[0].split(a).length,
  )[0];
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === mark || c === '\n') {
      rows.at(-1).push(cell.replace(/\r$/, ''));
      cell = '';
      if (c === '\n') rows.push([]);
    } else cell += c;
  }
  rows.at(-1).push(cell.replace(/\r$/, ''));
  if (quoted) throw new Error('The table ends inside a quoted cell.');
  return rows;
}

/** Takes a filled table in; says what it could not use. */
function takeIn(path) {
  const [head, ...rows] = readTable(path);
  const problems = [];
  for (const [lang, name] of Object.entries(LANGUAGES)) {
    const at = head.findIndex((title) => title.trim() === name);
    if (at < 0) continue;
    const now = {};
    for (const [where, en, ...rest] of rows) {
      const to = [where, en, ...rest][at]?.trim();
      const [, piece, id] = where?.match(/^([a-z-]+)\.(.+)$/) ?? [];
      if (!to || !piece) continue;
      const line = english[piece]?.[id];
      const say = (why) => problems.push(`${name}, ${where}: ${why}`);
      if (line === undefined) say('this line is no longer in the app');
      else if (line !== en) say('its English has changed since');
      else if (blanksIn(line) !== blanksIn(to))
        say(`must hold ${blanksIn(line) || 'no blanks'}, as the English does`);
      else (now[piece] ??= {})[id] = { en, to };
    }
    for (const [piece, lines] of Object.entries(now)) {
      kept[lang] ??= {};
      kept[lang][piece] = { ...kept[lang][piece], ...lines };
    }
  }
  return problems;
}

/** Gives the app every piece that is whole, and says how far each one is. */
function giveOut() {
  const imports = [];
  const tidy = {};
  for (const [lang, name] of Object.entries(LANGUAGES)) {
    const whole = {};
    const said = [];
    for (const [piece, lines] of Object.entries(english)) {
      const ids = Object.keys(lines);
      const done = Object.fromEntries(
        ids.flatMap((id) => {
          const to = translation(lang, piece, id);
          return to ? [[id, to]] : [];
        }),
      );
      const count = Object.keys(done).length;
      if (count) {
        (tidy[lang] ??= {})[piece] = Object.fromEntries(
          Object.entries(done).map(([id, to]) => [id, { en: lines[id], to }]),
        );
        said.push(`${piece} ${count}/${ids.length}`);
      }
      if (count === ids.length) whole[piece] = done;
    }
    const file = join(FILLED, `${lang}.json`);
    if (Object.keys(whole).length) {
      writeFileSync(file, `${JSON.stringify(whole, null, 2)}\n`);
      imports.push(
        `  ${lang}: () => import('./${lang}.json').then((m) => m.default),\n`,
      );
    } else rmSync(file, { force: true });
    console.log(`${name}: ${said.join(', ') || 'nothing yet'}`);
  }
  if (Object.keys(tidy).length)
    writeFileSync(KEPT, `${JSON.stringify(tidy, null, 2)}\n`);
  else rmSync(KEPT, { force: true });
  writeFileSync(
    join(FILLED, 'languages.ts'),
    `// Written by tools/scripts/lasertag-words.mjs: don't edit by hand.
import type { AppLang } from '../../../i18n/barq-i18n';
import type { Filled } from './filled';

/** Each language is its own download, asked for by whoever reads it. */
export const FILLED: Partial<Record<AppLang, () => Promise<Filled>>> = {${
      imports.length ? `\n${imports.join('')}` : ''
    }};
`,
  );
}

const cell = (text) => `"${text.replaceAll('"', '""')}"`;
function noteOn(id, text) {
  const notes = [];
  if (/=\d$/.test(id)) notes.push(`Said when {0} is ${id.at(-1)}`);
  const blanks = blanksIn(text);
  if (blanks)
    notes.push(`Keep ${blanks}: the app puts a name or a number there`);
  return notes.join('. ');
}
function writeTable() {
  const rows = Object.entries(english).flatMap(([piece, lines]) =>
    Object.entries(lines).map(([id, text]) => [
      `${piece}.${id}`,
      text,
      noteOn(id, text),
      ...Object.keys(LANGUAGES).map(
        (lang) => translation(lang, piece, id) ?? '',
      ),
    ]),
  );
  mkdirSync(dirname(TABLE), { recursive: true });
  writeFileSync(
    TABLE,
    // The mark at the front tells Excel that it is UTF-8.
    '\uFEFF' +
      [
        ['Id (leave as it is)', 'English', 'Note', ...Object.values(LANGUAGES)],
        ...rows,
      ]
        .map((row) => row.map(cell).join(','))
        .join('\r\n'),
  );
  const count = rows.reduce(
    (sum, [, text]) => sum + text.split(/\s+/).length,
    0,
  );
  console.log(`${rows.length} lines, about ${count} words, in ${TABLE}`);
}

const problems = process.argv[2] ? takeIn(process.argv[2]) : [];
giveOut();
writeTable();
if (problems.length) {
  console.log(`\n${problems.length} lines were not used:`);
  for (const problem of problems) console.log(`- ${problem}`);
  process.exitCode = 1;
}
