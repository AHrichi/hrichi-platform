import type { LaunchStepId } from '@ah/products/lasertag/domain';

/** Opening the players' app one feature at a time. */
export const LAUNCH_EN = {
  all: 'Everything is open now. For a first evening that is a lot to take in: start with the games and their numbers, then open one thing at a time.',
  start: 'Show only two games and their numbers',
  hidden:
    'What is closed is only hidden. Every game counts from the first day, so nobody loses anything.',
  list: 'What players see',
  steps: {
    stats: {
      title: 'Two games and their numbers',
      text: 'Team match and free-for-all, with the same blaster for everyone. Then each player’s tags, hits and aim. The badge, the events and the inbox are always there too.',
      when: 'From the first evening.',
    },
    board: {
      title: 'Leaderboard',
      text: 'Who leads this week.',
      when: 'When people ask who was the best.',
    },
    modes: {
      title: 'More games and blasters',
      text: 'Infection, and four more blasters to choose from at the counter.',
      when: 'When the first two games feel known.',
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
    maps: {
      title: 'Heat map',
      text: 'Where a player went and was hit. The computer’s games have it; real gear can’t tell where players are yet.',
      when: 'When your own arena has beacons on its walls.',
    },
    booking: {
      title: 'Booking in the app',
      text: 'Players keep a place by themselves, alone or as a group, and a clan can challenge another one.',
      when: 'When you open on fixed days in your own place. Until then, events are enough.',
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
  counter:
    'Two games and one blaster for now. Open the others on “What the app shows”, when players know these.',
  saved: 'Saved. Players see it the next time they open the app.',
};
