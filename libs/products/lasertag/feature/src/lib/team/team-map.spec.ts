import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { APP } from './i18n/app.en';
import { ARENA_TOOLS } from './i18n/arena-tools.en';
import { FIND } from './i18n/find.en';
import { GUIDE_STEPS } from './i18n/guides.en';
import { PROJECT } from './i18n/project.en';
import { TEAM_EN } from './i18n/team.en';
import { WORDS } from './i18n/words.en';
import { GUIDE_NAMES, TEAM, teamLang } from './team-i18n';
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
    expect(pageAt('/guides/build-vest').key).toBe('guides');
    expect(pageAt('/').key).toBe('today');
  });

  it('knows the way back from a guide, an event and its tournament', () => {
    for (const page of TEAM_PAGES) expect(insideOf(page.path)).toBeNull();
    expect(insideOf('/guides/build-vest?x=1')).toBe('/guides');
    expect(insideOf('/venue/events/new')).toBe('/venue/events');
    expect(insideOf('/venue/events/7#top')).toBe('/venue/events');
    expect(insideOf('/venue/events/7/tournament')).toBe('/venue/events/7');
  });

  it('opens only the pages that show nothing about the venue', () => {
    expect(TEAM_PAGES.filter((p) => !p.open).map((p) => p.key)).toEqual([
      'today',
      'way',
      'counter',
      'venue',
      'events',
      'launch',
      'project',
      'app',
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
    for (const words of [GUIDE_NAMES.en, GUIDE_STEPS.en]) {
      expect(Object.keys(words).sort()).toEqual(GUIDES.map((g) => g.id).sort());
    }
    for (const [id, guide] of Object.entries(GUIDE_STEPS.en)) {
      expect(guide.steps.length, id).toBeGreaterThanOrEqual(5);
      expect(guide.never.length, id).toBeGreaterThanOrEqual(1);
    }
  });

  it('are whole in every language they are in', () => {
    const pieces = {
      GUIDE_NAMES,
      GUIDE_STEPS,
      ARENA_TOOLS,
      APP,
      PROJECT,
      FIND,
      WORDS,
    };
    for (const [name, piece] of Object.entries(pieces)) {
      expect(Object.keys(piece).sort(), name).toEqual(Object.keys(TEAM).sort());
    }
  });

  it('say which language they are really in', () => {
    expect(teamLang('en')).toBe('en');
    expect(teamLang('fr')).toBe('en');
    expect(teamLang('ar')).toBe('en');
  });
});
