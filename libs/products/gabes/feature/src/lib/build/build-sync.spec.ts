import { describe, expect, it } from 'vitest';
import { OWN_PAGES } from '../account/own-pages';
import { CHAPTERS } from '../wizard/gabes-wizard';
import { AREAS, movedFrom, pageAt, PAGES } from './app-areas';
import { BUILD_ROUTES } from './build.routes';
import { BUILD_AR } from './i18n/build-copy.ar';
import { BUILD_EN } from './i18n/build-copy.en';
import { helpKeyAt, PAGE_HELP } from './help/page-help';
import { BUILD_FR } from './i18n/build-copy.fr';

/** The app's pages, from the routes: every path with no parameter. */
function routed(): string[] {
  const frame = BUILD_ROUTES.find((r) => r.children);
  return (frame?.children ?? [])
    .filter((r) => !r.redirectTo)
    .map((r) => r.path ?? '')
    .filter((p) => p !== '' && !p.includes(':') && !p.includes('/new'));
}

const COPIES = [BUILD_EN, BUILD_FR, BUILD_AR];

describe('the app’s map and its pages stay in step (ADR-0039)', () => {
  it('has a route for every page and area, and a page or area for every route', () => {
    const paths = routed().map((p) => `/${p}`);
    for (const p of PAGES) expect(paths, p.key).toContain(p.path);
    for (const a of AREAS) expect(paths, a.key).toContain(a.path);
    const known = [
      ...PAGES.map((p) => p.path),
      ...AREAS.map((a) => a.path),
      // Everyone's own, reached from the account and the “?”.
      ...OWN_PAGES.map((r) => `/${r.path}`),
    ];
    for (const path of paths) expect(known, path).toContain(path);
  });

  it('keeps the address of a page that changed area (ADR-0052)', () => {
    const at = (key: string) => PAGES.find((p) => p.key === key);
    expect(at('diary')).toMatchObject({ area: 'site', path: '/today/diary' });
    expect(at('stock')).toMatchObject({ area: 'site', path: '/tools/stock' });
    expect(at('calc')).toMatchObject({ area: 'guides', path: '/tools/calc' });
    expect(at('requests')).toMatchObject({
      area: 'visitors',
      path: '/requests',
    });
    expect(new Set(PAGES.map((p) => p.path)).size).toBe(PAGES.length);
    expect(pageAt('/camps/C-1?tab=x')?.key).toBe('camps');
    expect(pageAt('/tools/calc#top')?.key).toBe('calc');
    expect(pageAt('/visitors')).toBeNull();
  });

  it('explains every page and area behind its “?”, in every language', () => {
    for (const { path } of [...PAGES, ...AREAS]) {
      const key = helpKeyAt(path);
      expect(key, path).not.toBeNull();
      if (!key) continue;
      for (const [lang, copy] of Object.entries(PAGE_HELP)) {
        const { line, steps } = copy.pages[key];
        const where = `${lang} ${key}`;
        // Read at a glance: one short line, three short steps.
        expect(line.split(/\s+/).length, where).toBeLessThanOrEqual(12);
        expect(steps, where).toHaveLength(3);
        for (const step of steps) {
          expect(step.split(/\s+/).length, `${where}: ${step}`).toBeLessThan(
            18,
          );
        }
      }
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
