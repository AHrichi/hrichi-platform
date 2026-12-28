import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { GUIDES_EN } from './i18n/guides.en';
import { TEAM_EN } from './i18n/team.en';
import { teamLang } from './team-i18n';
import { AREAS, insideOf, pageAt, TEAM_PAGES } from './team-map';

describe('the team map', () => {
  it('has six areas, today first', () => {
    expect(AREAS.map((a) => a.key)).toEqual([
      'today',
      'counter',
      'arena',
      'workshop',
      'guides',
      'venue',
    ]);
  });

  it('knows the page at every address', () => {
    for (const page of TEAM_PAGES) {
      expect(pageAt(page.path).key).toBe(page.key);
      expect(pageAt(`${page.path}?x=1#y`).key).toBe(page.key);
    }
    expect(pageAt('/staff/guides/build-vest').key).toBe('guides');
    expect(pageAt('/staff/').key).toBe('today');
  });

  it('knows the way back from a guide, an event and its tournament', () => {
    for (const page of TEAM_PAGES) expect(insideOf(page.path)).toBeNull();
    expect(insideOf('/staff/guides/build-vest?x=1')).toBe('/staff/guides');
    expect(insideOf('/staff/venue/events/new')).toBe('/staff/venue/events');
    expect(insideOf('/staff/venue/events/7#top')).toBe('/staff/venue/events');
    expect(insideOf('/staff/venue/events/7/tournament')).toBe(
      '/staff/venue/events/7',
    );
  });

  it('opens only the pages that show nothing about the venue', () => {
    expect(TEAM_PAGES.filter((p) => !p.open).map((p) => p.key)).toEqual([
      'today',
      'way',
      'counter',
      'venue',
      'events',
      'launch',
    ]);
  });
});

describe('the team words', () => {
  it('explain every page in one short line and three steps', () => {
    expect(Object.keys(TEAM_EN.pages).sort()).toEqual(
      TEAM_PAGES.map((p) => p.key).sort(),
    );
    for (const [key, page] of Object.entries(TEAM_EN.pages)) {
      expect(page.line.split(/\s+/).length, key).toBeLessThanOrEqual(12);
      expect(page.steps, key).toHaveLength(3);
    }
  });

  it('have every guide, with something to do and something never to do', () => {
    expect(Object.keys(GUIDES_EN).sort()).toEqual(
      GUIDES.map((g) => g.id).sort(),
    );
    for (const [id, guide] of Object.entries(GUIDES_EN)) {
      expect(guide.steps.length, id).toBeGreaterThanOrEqual(5);
      expect(guide.never.length, id).toBeGreaterThanOrEqual(1);
    }
  });

  it('say which language they are really in', () => {
    expect(teamLang('en')).toBe('en');
    expect(teamLang('fr')).toBe('en');
    expect(teamLang('ar')).toBe('en');
  });
});
