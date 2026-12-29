// Writes every English word of the laser tag team app in one table, for the
// person who translates it:
//   node tools/scripts/lasertag-words.mjs [dist/lasertag-words.csv]
//
// It opens in Excel or Google Sheets, with an empty column for each language
// the players' app has. A language joins the team app once its column is
// full: `Spoken` in team-i18n.ts says how, and team-map.spec.ts checks that
// no piece was forgotten.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const WORDS = join(
  import.meta.dirname,
  '../../libs/products/lasertag/feature/src/lib/team/i18n',
);
const LANGUAGES = ['French', 'Arabic', 'German', 'Italian'];
/** Each file's words. Those of `null` are inside the team's own. */
const PIECES = {
  'team.en.ts': (file) => file.TEAM_EN,
  'guide-names.en.ts': (file) => file.GUIDE_NAMES_EN,
  'guides.en.ts': (file) => file.GUIDE_STEPS.en,
  'arena-tools.en.ts': (file) => file.ARENA_TOOLS.en,
  'app.en.ts': (file) => file.APP.en,
  'project.en.ts': (file) => file.PROJECT.en,
  'find.en.ts': (file) => file.FIND.en,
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
const pieces = {};
for (const file of readdirSync(WORDS).filter((f) => f.endsWith('.en.ts'))) {
  if (!(file in PIECES)) throw new Error(`Add ${file} to PIECES`);
  if (PIECES[file])
    pieces[file.replace('.en.ts', '')] = PIECES[file](
      await import(pathToFileURL(join(WORDS, file))),
    );
}

const rows = [];
/** A sentence with something filled in: {0} stands for the first thing. */
function filled(id, say) {
  const about = say
    .toString()
    .match(/^\(?([^)=]*)\)?\s*=>/)[1]
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  const note = about.map((name, i) => `{${i}}: ${name}`).join(', ');
  rows.push([id, say(...about.map((_, i) => `{${i}}`)), `Keep ${note}`]);
}
function walk(id, value) {
  if (typeof value === 'string') rows.push([id, value, '']);
  else if (typeof value === 'function') filled(id, value);
  else if (value && typeof value === 'object')
    for (const [key, part] of Object.entries(value)) walk(`${id}.${key}`, part);
}
walk('', pieces);

// Not words: ids, page names and dates that the code looks things up by.
const isCode = ([id, text]) =>
  /^(words|app|project)\..*\.\d+\.(id|page|check)$/.test(id) ||
  /^\d{4}-\d\d-\d\d$/.test(text) ||
  !/\p{L}{2}/u.test(text);
const kept = rows
  .map(([id, ...row]) => [id.slice(1), ...row])
  .filter((row) => !isCode(row));

const cell = (text) => `"${text.replaceAll('"', '""')}"`;
const to = process.argv[2] ?? 'dist/lasertag-words.csv';
mkdirSync(dirname(to), { recursive: true });
writeFileSync(
  to,
  // The mark at the front tells Excel that it is UTF-8.
  '\uFEFF' +
    [['Id (leave as it is)', 'English', 'Note', ...LANGUAGES], ...kept]
      .map((row) => row.map(cell).join(','))
      .join('\r\n'),
);
const count = kept.reduce((sum, [, text]) => sum + text.split(/\s+/).length, 0);
console.log(`${kept.length} lines, about ${count} words, in ${to}`);
