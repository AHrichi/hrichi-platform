import type { LaunchStepId } from '@ah/products/lasertag/domain';

/** Opening the players' app one feature at a time. */
export const LAUNCH_EN = {
  all: 'Everything is open now. For a first evening that is a lot to take in: start with the games and their numbers, then open one thing at a time.',
  start: 'Show only games and numbers',
  hidden:
    'What is closed is only hidden. Every game counts from the first day, so nobody loses anything.',
  list: 'What players see',
  steps: {
    stats: {
      title: 'Games and their numbers',
      text: 'Each player’s games: tags, hits, aim, and how the game went. The badge, the events and the inbox are always there too.',
      when: 'From the first evening.',
    },
    maps: {
      title: 'Heat map and leaderboard',
      text: 'Where a player went and was hit, and who leads this week.',
      when: 'When people ask who was the best.',
    },
    teams: {
      title: 'Friends and clans',
      text: 'Players find each other, make a clan, talk, and draw their tactics together.',
      when: 'When the same faces come back.',
    },
    season: {
      title: 'Levels, challenges and badges',
      text: 'Something to work towards from one evening to the next.',
      when: 'When some people have played five games or more.',
    },
    booking: {
      title: 'Booking in the app',
      text: 'Players keep a place by themselves, alone or as a group, and a clan can challenge another one.',
      when: 'When you open on fixed days. Until then, events are enough.',
    },
  } satisfies Record<
    LaunchStepId,
    { readonly title: string; readonly text: string; readonly when: string }
  >,
  when: 'A good moment:',
  states: { open: 'Open', next: 'Next', later: 'Later' },
  open: 'Open it now',
  openOf: (what: string) => `Open it now: ${what}`,
  close: 'Close it again',
  closeOf: (what: string) => `Close it again: ${what}`,
  saved: 'Saved. Players see it the next time they open the app.',
};
