import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { checkTour } from '@ah/platform/tour';
import { TEAM_PAGES } from '../team/team-map';
import { stepAt } from './app-tour';
import { PLAYER } from './player-tour';
import { TEAM } from './team-tour';

describe('the tours', () => {
  it('are sound', () => {
    expect(checkTour(TEAM.definition)).toEqual([]);
    expect(checkTour(PLAYER.definition)).toEqual([]);
  });

  it('have words for every step, in every language', () => {
    const injector = TestBed.inject(Injector);
    for (const lang of ['ar', 'fr', 'en'] as const) {
      for (const tour of [TEAM, PLAYER]) {
        const words = tour.words(lang, injector);
        for (const step of tour.definition.steps) {
          expect(words.text(step.id).body, `${lang} ${step.id}`).not.toBe('');
        }
      }
    }
    // The team's tour is in the language its pages show, here English.
    expect(TEAM.words('ar', injector).lang).toBe('en');
    expect(PLAYER.words('ar', injector).lang).toBe('ar');
  });

  it('pass by every team page, so each “?” can show its own', () => {
    for (const page of TEAM_PAGES) {
      const step = TEAM.definition.steps[stepAt(TEAM.definition, page.path)];
      expect(step.route?.path).toBe(page.path);
    }
  });
});
