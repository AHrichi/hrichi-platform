import { checkTour } from '@ah/platform/tour';
import { TEAM_PAGES } from '../team/team-map';
import { stepAt, TEAM_TOUR, TOURS } from './tours';
import { tourWords } from './tour-words';

describe('the tours', () => {
  it('are sound', () => {
    expect(checkTour(TOURS.team)).toEqual([]);
    expect(checkTour(TOURS.player)).toEqual([]);
  });

  it('have words for every step, in every language', () => {
    for (const lang of ['ar', 'fr', 'en'] as const) {
      for (const [side, tour] of Object.entries(TOURS)) {
        const words = tourWords(side, lang);
        for (const step of tour.steps) {
          expect(words.text(step.id).body, `${lang} ${step.id}`).not.toBe('');
        }
      }
    }
    // The team pages speak English for now, and so does their tour.
    expect(tourWords('team', 'ar').lang).toBe('en');
    expect(tourWords('player', 'ar').lang).toBe('ar');
  });

  it('pass by every team page, so each “?” can show its own', () => {
    for (const page of TEAM_PAGES) {
      const step = TEAM_TOUR.steps[stepAt('team', page.path)];
      expect(step.route.path).toBe(page.path);
    }
  });
});
