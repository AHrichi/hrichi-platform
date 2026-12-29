import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { FIND } from '../i18n/find.en';
import { TEAM_EN } from '../i18n/team.en';
import { WORDS } from '../i18n/words.en';
import { TEAM_PAGES } from '../team-map';
import { type Findable, search } from './search';

const pages: readonly Findable[] = TEAM_PAGES.map(({ key, path }) => ({
  id: key,
  kind: 'page',
  title: TEAM_EN.pages[key].title,
  line: TEAM_EN.pages[key].line,
  path,
  also: FIND.en.also[key],
}));
const first = (typed: string) => search(pages, typed)[0]?.id;

describe('finding a page by what someone wants', () => {
  it.each([
    ['how do I change prices', 'venue'],
    ['tournament', 'events'],
    ['add a player', 'counter'],
    ['hosting', 'app'],
    ['what does it cost to run the server', 'app'],
    ['report', 'project'],
    ['Blender', 'shell'],
    ['sun', 'arena-light'],
    ['wires', 'wiring'],
    ['glossary', 'words'],
    ['leaderboard', 'launch'],
    ['next step', 'way'],
  ])('“%s” opens %s', (typed, page) => {
    expect(first(typed)).toBe(page);
  });

  it('puts a title before other words, and those before the explanation', () => {
    const thing = (id: string, title: string, also: string, line: string) =>
      ({ id, kind: 'page', title, also, line, path: '/' }) as const;
    const things = [
      thing('line', 'x', 'x', 'the battery'),
      thing('also', 'x', 'battery', 'x'),
      thing('title', 'Battery', 'x', 'x'),
    ];
    expect(search(things, 'batteries').map((t) => t.id)).toEqual([
      'title',
      'also',
      'line',
    ]);
  });

  it('finds nothing for nothing, and for what isn’t there', () => {
    expect(search(pages, '  ')).toEqual([]);
    expect(search(pages, 'zebra')).toEqual([]);
  });

  it('keeps every page findable by at least three other words', () => {
    for (const { key } of TEAM_PAGES) {
      expect(FIND.en.also[key].split(' ').length, key).toBeGreaterThan(2);
    }
    expect(GUIDES.length).toBeGreaterThan(0);
  });
});

describe('the words we use', () => {
  const words = WORDS.en.flatMap((group) => group.words);

  it('each have one address and a short meaning', () => {
    expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
    for (const { id, means } of words) {
      expect(id).toMatch(/^[a-z-]+$/);
      expect(means.split(/\s+/).length, id).toBeLessThanOrEqual(32);
    }
  });
});
