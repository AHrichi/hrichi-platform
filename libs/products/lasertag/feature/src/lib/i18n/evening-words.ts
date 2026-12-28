import type { EventKind } from '@ah/products/lasertag/domain';
import type { Stage } from '@ah/products/lasertag/domain/tournament';

/**
 * The players' words for events and tournaments (ADR-0070). Only English
 * exists so far: whoever shows them marks them as English, whatever the
 * reader's language, so they are read out and laid out properly.
 */
export const EVENING_EN = {
  title: 'Events',
  kinds: {
    demo: 'Demo evening',
    open: 'Open evening',
    tournament: 'Tournament',
  } satisfies Record<EventKind, string>,
  tournament: {
    table: 'The table',
    group: (letter: string) => `Group ${letter}`,
    stages: {
      league: 'League',
      group: 'Group',
      last16: 'Round of 16',
      quarter: 'Quarter-final',
      semi: 'Semi-final',
      third: 'Third place',
      final: 'Final',
    } satisfies Record<Stage, string>,
    columns: {
      place: 'Place',
      team: 'Team',
      played: ['P', 'Played'],
      won: ['W', 'Won'],
      drawn: ['D', 'Drawn'],
      lost: ['L', 'Lost'],
      difference: ['+/−', 'Difference'],
      points: ['Pts', 'Points'],
    } as const,
    games: 'The games',
    next: 'Next',
    versus: 'against',
    winnerOf: (game: string) => `Winner of game ${game}`,
    loserOf: (game: string) => `Loser of game ${game}`,
    firstOf: (group: string) => `First of group ${group}`,
    secondOf: (group: string) => `Second of group ${group}`,
    champion: (team: string) => `${team} won the tournament`,
  },
};
