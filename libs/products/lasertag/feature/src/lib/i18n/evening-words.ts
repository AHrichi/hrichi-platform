import type { ArenaThemeId, EventKind } from '@ah/products/lasertag/domain';
import type { Stage } from '@ah/products/lasertag/domain/tournament';

/** A column's short name and what it stands for. */
type Column = readonly [short: string, name: string];

/**
 * The players' words for events, tournaments and what isn't open yet
 * (ADR-0070), in English: `copy.en.ts` holds them as `evening`. The team's
 * English pages take a few names from here too.
 */
export const EVENING_EN = {
  title: 'Events',
  all: 'All events',
  none: 'No evening is planned yet. The next one will show here.',
  past: 'Past events',
  gone: 'This event isn’t here any more.',
  on: 'On now',
  over: 'It’s over. Thank you to everyone who came.',
  results: 'See the results',
  map: 'See it on the map',
  free: 'Free',
  coming: 'You’re coming',
  /** Under the button: what pressing it does. */
  keeps:
    'It keeps a place for you. If your plans change, say so here and someone else can have it.',
  full: 'Every place is taken. When someone can’t come, a place opens here.',
  needsBadge:
    'To keep a place you need a badge. It takes a minute and costs nothing.',
  share: 'Send it to your friends',
  copied: 'Copied: paste it wherever you talk.',
  copyFailed: 'Copy this link by hand:',
  cup: 'The tournament',
  cupLive: 'The scores follow by themselves while the games are on.',
  retry: 'Try again',
  follow: {
    title: 'Hear about the next evenings',
    text: 'When a new evening is announced, it comes to your inbox here. Nothing else, and you can stop whenever you like.',
    on: 'Tell me about new events',
    following: 'You follow the events: their news comes to your inbox.',
    off: 'Stop following',
    visitor: 'Make your badge, and BARQ can tell you when the next one is.',
    minor:
      'BARQ writes to adults only. A parent can follow the events from their own phone and tell you.',
  },
  phone: {
    ask: 'Should this phone tell you too, when the app is closed? It asks you to allow it, then needs a few seconds.',
    turnOn: 'Yes, on this phone',
    asking: 'One moment…',
    on: 'This phone tells you when a new evening is announced.',
    turnOff: 'Not on this phone any more',
    blocked:
      'Notifications are switched off for BARQ in this phone’s settings. Allow them there, then come back here.',
    'install-first':
      'An iPhone only tells apps on its Home Screen. Press Share, then “Add to Home Screen”, open BARQ from there, and come back to this page.',
    unsupported:
      'Notifications can’t be turned on from here. The news still comes to your inbox.',
    demo: 'In the demo no phone rings. In the real app this is where your phone asks you.',
    failed: 'That didn’t work. Check your connection and try again.',
  },
  install: {
    title: 'Put BARQ on your phone',
    text: 'It opens like any other app, and your badge works without a connection.',
    button: 'Add it',
    iphone:
      'Press Share at the bottom of the screen, then “Add to Home Screen”.',
    later: 'Not now',
  },
  soon: {
    title: 'Not open yet',
    text: 'BARQ opens one step at a time, so that everyone learns the game first. Every game you play already counts: you lose nothing by waiting.',
    events: 'See the events',
  },
  themes: {
    circus: 'Circus',
    neon: 'Neon',
    space: 'Space',
    jungle: 'Jungle',
  } satisfies Record<ArenaThemeId, string>,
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
      played: ['P', 'Played'] as Column,
      won: ['W', 'Won'] as Column,
      drawn: ['D', 'Drawn'] as Column,
      lost: ['L', 'Lost'] as Column,
      difference: ['+/−', 'Difference'] as Column,
      points: ['Pts', 'Points'] as Column,
    },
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

export type EveningCopy = typeof EVENING_EN;
