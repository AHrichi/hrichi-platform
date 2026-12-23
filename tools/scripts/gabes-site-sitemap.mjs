// Writes sitemap.xml and robots.txt for Gabès Adventure's public site
// (ADR-0041), from the pages Angular prerendered. Each page lists its
// versions in the other two languages (hreflang), so search engines show
// the French page to a French search and the Arabic one to an Arabic search.
//
// Usage: node tools/scripts/gabes-site-sitemap.mjs <dist/browser dir>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir] = process.argv.slice(2);
if (!dir) {
  console.error('Usage: node tools/scripts/gabes-site-sitemap.mjs <dir>');
  process.exit(1);
}

// One place for the address: the domain's SITE_URL.
const seo = readFileSync(
  'libs/products/gabes/domain/src/lib/site/site-seo.ts',
  'utf8',
);
const SITE_URL = /SITE_URL = '([^']+)'/.exec(seo)?.[1];
if (!SITE_URL) throw new Error('SITE_URL not found in site-seo.ts');

const LANGS = ['fr', 'ar', 'en'];
// PATH_WORDS in site-seo.ts: the words that differ by language.
const WORDS = [
  { fr: 'activites', ar: 'activites', en: 'activities' },
  { fr: 'reserver', ar: 'reserver', en: 'book' },
  { fr: 'infos-pratiques', ar: 'infos-pratiques', en: 'visit' },
  { fr: 'billet', ar: 'billet', en: 'ticket' },
  { fr: 'formations', ar: 'formations', en: 'courses' },
];

function inLang(path, lang) {
  const [, from, ...rest] = path.split('/');
  const words = rest.map((part, i) => {
    if (i > 0) return part;
    const w = WORDS.find((x) => x[from] === part);
    return w ? w[lang] : part;
  });
  return ['', lang, ...words].join('/');
}

const { routes } = JSON.parse(
  readFileSync(join(dir, '..', 'prerendered-routes.json'), 'utf8'),
);
// Seat picking and tickets are for people already booking, not searches.
const UNLISTED = /\/(places|seats|billet|ticket)$/;
// The courses page (ADR-0056) has nothing to find until there is a course.
const { courses } = JSON.parse(
  readFileSync('apps/products/gabes/site/src/content/published.json', 'utf8'),
);
const NO_COURSES = /^\/(fr|ar)\/formations$|^\/en\/courses$/;
const pages = Object.keys(routes)
  .filter((r) => LANGS.some((l) => r === `/${l}` || r.startsWith(`/${l}/`)))
  .filter((r) => !UNLISTED.test(r))
  .filter((r) => courses?.length || !NO_COURSES.test(r))
  .sort();

const today = new Date().toISOString().slice(0, 10);
const url = (p) => new URL(p, SITE_URL).href;
const entries = pages.map((p) => {
  const alternates = LANGS.map(
    (l) =>
      `    <xhtml:link rel="alternate" hreflang="${l}" href="${url(inLang(p, l))}"/>`,
  );
  alternates.push(
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${url(inLang(p, 'fr'))}"/>`,
  );
  const depth = p.split('/').length - 1;
  const priority = depth === 1 ? '1.0' : depth === 2 ? '0.8' : '0.7';
  return `  <url>\n    <loc>${url(p)}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n${alternates.join('\n')}\n  </url>`;
});

writeFileSync(
  join(dir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`,
);
writeFileSync(
  join(dir, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /fr/billet\nDisallow: /ar/billet\nDisallow: /en/ticket\n\nSitemap: ${url('/sitemap.xml')}\n`,
);
console.log(`gabes-site-sitemap: ${pages.length} pages`);
