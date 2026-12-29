import type { TourDefinition } from '@ah/platform/tour';
import { type AppTour, wordsIn } from './app-tour';
import { PLAYER_WORDS } from './player-words';

/** A player's side: the badge, a booking, a game and what comes of it. */
export const PLAYER_TOUR = {
  app: 'lasertag',
  id: 'player',
  version: 1,
  steps: [
    { id: 'badge', targets: ['player-badge'], route: { path: '/badge' } },
    { id: 'book', targets: ['player-book'], route: { path: '/book' } },
    { id: 'games', targets: ['player-games'], route: { path: '/games' } },
    {
      id: 'progress',
      targets: ['player-progress'],
      route: { path: '/progress' },
    },
    { id: 'clan', targets: ['player-clan'], route: { path: '/clan' } },
    { id: 'other-side', targets: ['demo-switch'], route: { path: '/' } },
  ],
} as const satisfies TourDefinition;

export const PLAYER: AppTour = {
  definition: PLAYER_TOUR,
  words: (lang) => wordsIn(lang, PLAYER_WORDS[lang]),
};
