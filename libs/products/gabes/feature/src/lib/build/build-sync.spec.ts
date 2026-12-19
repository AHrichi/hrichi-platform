import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../wizard/gabes-wizard';
import { AREAS, movedFrom, PAGES } from './app-areas';
import { BUILD_ROUTES } from './build.routes';
import { BUILD_AR } from './i18n/build-copy.ar';
import { BUILD_EN } from './i18n/build-copy.en';
import { BUILD_FR } from './i18n/build-copy.fr';

/** The app's pages, from the routes: every path with no parameter. */
function routed(): string[] {
  const frame = BUILD_ROUTES.find((r) => r.children);
  return (frame?.children ?? [])
    .map((r) => r.path ?? '')
    .filter((p) => p !== '' && !p.includes(':') && !p.includes('/new'));
}

const COPIES = [BUILD_EN, BUILD_FR, BUILD_AR];

describe('the app’s map and its pages stay in step (ADR-0039)', () => {
  it('has a route for every page and area, and a page or area for every route', () => {
    const paths = routed().map((p) => `/${p}`);
    for (const p of PAGES) expect(paths, p.key).toContain(p.path);
    for (const a of AREAS) expect(paths, a.key).toContain(a.path);
    const known = [...PAGES.map((p) => p.path), ...AREAS.map((a) => a.path)];
    for (const path of paths) expect(known, path).toContain(path);
  });

  it('puts every page in its area’s address', () => {
    for (const p of PAGES.filter((p) => p.area !== 'account')) {
      expect(p.path.startsWith(`/${p.area}`), p.key).toBe(true);
    }
  });

  it('gives each page a step in the tour', () => {
    const routes = CHAPTERS.flatMap((c) => c.steps).map(
      (s) => `/${s.route?.path ?? ''}`,
    );
    for (const p of PAGES) expect(routes, p.key).toContain(p.path);
  });

  it('names every page and area in every language', () => {
    for (const copy of COPIES) {
      for (const p of PAGES) {
        expect(copy.nav[p.key].trim().length, p.key).toBeGreaterThan(0);
      }
      for (const a of AREAS) {
        expect(copy.areas[a.key].title.trim().length, a.key).toBeGreaterThan(0);
        expect(copy.areas[a.key].lead.trim().length, a.key).toBeGreaterThan(0);
      }
    }
  });

  it('sends an address from before the areas to where its page now is', () => {
    expect(movedFrom([])).toBe('/today');
    expect(movedFrom(['palms', 'P-01'])).toBe('/site/palms/P-01');
    expect(movedFrom(['guide'])).toBe('/guides/build');
    expect(movedFrom(['calc'])).toBe('/tools/calc');
    expect(movedFrom(['team'])).toBe('/team');
    expect(movedFrom(['elements', 'E-1', 'file'])).toBe(
      '/site/elements/E-1/file',
    );
    expect(movedFrom(['nothing-here'])).toBe('/today');
  });
});
