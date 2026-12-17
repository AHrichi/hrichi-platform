import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../wizard/gabes-wizard';
import { PRIMARY, SECONDARY, SIDE_MENU } from './build-layout';
import { BUILD_ROUTES } from './build.routes';
import { BUILD_AR } from './i18n/build-copy.ar';
import { BUILD_EN } from './i18n/build-copy.en';
import { BUILD_FR } from './i18n/build-copy.fr';
import { HOME_TILES } from './home/build-home';

/** The construction pages, from the routes: every top-level path. */
function pages(): string[] {
  const shell = BUILD_ROUTES.find((r) => r.children);
  return (shell?.children ?? [])
    .map((r) => r.path ?? '')
    .filter((p) => p !== '' && !p.includes('/'));
}

describe('the construction pages stay in step', () => {
  it('are all in the side menu and in the phone’s menus', () => {
    const side = SIDE_MENU.map((i) => i.path);
    const phone = [...PRIMARY, ...SECONDARY].map((i) => i.path);
    for (const p of pages()) {
      expect(side, p).toContain(`/build/${p}`);
      expect(phone, p).toContain(`/build/${p}`);
    }
  });

  it('each have a tile on the overview, except the guide (its own card)', () => {
    for (const p of pages().filter((p) => p !== 'guide')) {
      expect(HOME_TILES as readonly string[], p).toContain(p);
    }
  });

  it('each have a step in the tour', () => {
    const routes = CHAPTERS.flatMap((c) => c.steps).map(
      (s) => s.route?.path ?? '',
    );
    for (const p of pages()) expect(routes, p).toContain(`build/${p}`);
  });

  it('are named in every language', () => {
    for (const p of pages()) {
      for (const copy of [BUILD_EN, BUILD_FR, BUILD_AR]) {
        const name = (copy.nav as Record<string, string>)[p];
        expect(name?.trim().length, p).toBeGreaterThan(0);
      }
    }
  });
});
