import type { RoadmapSection } from '../models/roadmap.model';

type Doc = RoadmapSection['officialDocs'][number];

/** The most pages one request opens. */
const MAX_PAGES = 3;

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** The page above: `/guide/signals` for `/guide/signals/rxjs`. */
function parentOf({ title, url }: Doc): Doc[] {
  const page = parse(url);
  const parts = page?.pathname.split('/').filter(Boolean) ?? [];
  // One level up from there is a menu or the home page, not an article; and
  // above a file (`/docs/current/indexes.html`) is a table of contents.
  if (!page || parts.length < 3 || parts.at(-1)?.includes('.')) return [];
  return [{ title, url: `${page.origin}/${parts.slice(0, -1).join('/')}` }];
}

const wordsOf = (text: string) =>
  new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? []);

/**
 * The pages worth opening for a section: its own, the page above, then those
 * of other sections that share words with it. The AI that wrote the roadmap
 * guesses addresses, and many don't exist; the one that reads them says
 * which are about the section, so an extra page does no harm.
 */
export function pagesFor(
  section: RoadmapSection,
  sections: readonly RoadmapSection[],
): Doc[] {
  const own = section.officialDocs;
  const topic = wordsOf([section.title, ...section.subtopics].join(' '));
  const host = own[0] && parse(own[0].url)?.host;
  const related = sections
    .filter((other) => other.id !== section.id)
    .flatMap((other) => other.officialDocs)
    .filter((doc) => !host || parse(doc.url)?.host === host)
    .map((doc) => {
      const about = wordsOf(`${doc.title} ${parse(doc.url)?.pathname ?? ''}`);
      return { doc, shared: [...topic].filter((w) => about.has(w)).length };
    })
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .map(({ doc }) => doc);
  const pages = [
    ...own.slice(0, 2),
    ...own.flatMap(parentOf),
    ...own.slice(2),
    ...related,
  ];
  return pages
    .filter((doc, i) => pages.findIndex(({ url }) => url === doc.url) === i)
    .slice(0, MAX_PAGES);
}
