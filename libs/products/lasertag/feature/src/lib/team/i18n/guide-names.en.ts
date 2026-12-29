import type { GuideId, GuideWords } from '@ah/products/lasertag/domain/gear';

export type GuideName = Pick<GuideWords, 'title' | 'use'>;
export type GuideNamesCopy = Readonly<Record<GuideId, GuideName>>;

/** What each guide is called and when it helps: said on many pages. */
export const GUIDE_NAMES_EN: GuideNamesCopy = {
  'open-day': {
    title: 'Open the venue',
    use: 'Every opening day, an hour before the first booking.',
  },
  'run-match': {
    title: 'Run a match',
    use: 'From the players’ arrival to the scores.',
  },
  'close-day': {
    title: 'Close the venue',
    use: 'After the last match.',
  },
  'run-tournament': {
    title: 'Run a tournament',
    use: 'The day itself, from the first team to the winner.',
  },
  'arena-up': {
    title: 'Put the arena up',
    use: 'Before every evening, with the drawing in your hand.',
  },
  'arena-down': {
    title: 'Take the arena down',
    use: 'After the last game, or as soon as the wind rises.',
  },
  'measure-light': {
    title: 'Measure the light',
    use: 'Once for each place, at the hour you want to play.',
  },
  'build-blaster': {
    title: 'Build a blaster',
    use: 'The first time, or to replace one.',
  },
  'build-vest': {
    title: 'Build a vest',
    use: 'One for each blaster.',
  },
  'load-firmware': {
    title: 'Load the program',
    use: 'On every new board, and when the program changes.',
  },
  'connect-gateway': {
    title: 'Connect the gateway',
    use: 'So the app hears the kits.',
  },
  'print-shell': {
    title: 'Print the shell',
    use: 'One per blaster, and seven sensor cups per vest.',
  },
  'blender-claude': {
    title: 'Design the shell with Claude and Blender',
    use: 'To change the shape in your own words.',
  },
  'range-test': {
    title: 'Test the range',
    use: 'With the first kit, and after any change to the light.',
  },
  'battery-care': {
    title: 'Look after the batteries',
    use: 'Every week, and when a kit gets warm.',
  },
  'broken-kit': {
    title: 'A kit doesn’t work',
    use: 'Between two matches, or at the workbench.',
  },
};
