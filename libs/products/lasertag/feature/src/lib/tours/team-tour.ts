import type { TourDefinition } from '@ah/platform/tour';
import { type AppTour, wordsIn, type WordsOf } from './app-tour';

/**
 * The team's side, in the order of ADR-0069: the day first, then the arena,
 * how the gear is made and joined up, then the venue. Nothing is pressed for
 * the reader, so it is safe on a real venue too.
 */
export const TEAM_TOUR = {
  app: 'lasertag',
  id: 'team',
  version: 2,
  steps: [
    { id: 'areas', targets: ['team-tabs'], route: { path: '/' } },
    { id: 'find', targets: ['team-find'], route: { path: '/' } },
    { id: 'today', targets: ['today-now'], route: { path: '/' } },
    {
      id: 'counter',
      targets: ['counter-checkin'],
      route: { path: '/counter' },
    },
    {
      id: 'match',
      targets: ['counter-match'],
      route: { path: '/counter' },
    },
    { id: 'arena', targets: ['arena-mine'], route: { path: '/arena' } },
    {
      id: 'plan',
      targets: ['arena-tools'],
      route: { path: '/arena/plan' },
    },
    {
      id: 'simulator',
      targets: ['sim-play'],
      route: { path: '/arena/simulator' },
    },
    {
      id: 'light',
      targets: ['light-answers'],
      route: { path: '/arena/light' },
    },
    {
      id: 'materials',
      targets: ['materials-list'],
      route: { path: '/arena/materials' },
    },
    {
      id: 'themes',
      targets: ['arena-themes'],
      route: { path: '/arena/themes' },
    },
    {
      id: 'workshop',
      targets: ['workshop-cards'],
      route: { path: '/workshop' },
    },
    {
      id: 'shot',
      targets: ['shot-journey'],
      route: { path: '/workshop/shot' },
    },
    {
      id: 'parts',
      targets: ['parts-list'],
      route: { path: '/workshop/parts' },
    },
    {
      id: 'wiring',
      targets: ['wiring-board'],
      route: { path: '/workshop/wiring' },
    },
    {
      id: 'shell',
      targets: ['shell-view'],
      route: { path: '/workshop/shell' },
    },
    {
      id: 'blender',
      targets: ['shell-blender'],
      route: { path: '/workshop/shell' },
    },
    {
      id: 'test',
      targets: ['test-connect'],
      route: { path: '/workshop/test' },
    },
    {
      id: 'guides',
      targets: ['guides-list'],
      route: { path: '/guides' },
    },
    {
      id: 'words',
      targets: ['words-first'],
      route: { path: '/guides/words' },
    },
    { id: 'way', targets: ['way-now'], route: { path: '/way' } },
    {
      id: 'events',
      targets: ['events-ahead'],
      route: { path: '/venue/events' },
    },
    {
      id: 'launch',
      targets: ['launch-steps'],
      route: { path: '/venue/launch' },
    },
    {
      id: 'project',
      targets: ['project-short'],
      route: { path: '/venue/project' },
    },
    {
      id: 'app',
      targets: ['app-short'],
      route: { path: '/venue/app' },
    },
    {
      id: 'opening',
      targets: ['venue-opening'],
      route: { path: '/venue' },
    },
    {
      id: 'hours',
      targets: ['venue-hours'],
      route: { path: '/venue' },
    },
  ],
} as const satisfies TourDefinition;

/** In English for everyone until the team pages speak more languages. */
const TEAM_TOUR_EN: WordsOf<typeof TEAM_TOUR> = {
  areas: {
    title: 'Places, by what you came to do',
    body: 'Today, the counter, the guides, the venue. The “?” beside each title explains the page.',
  },
  find: {
    title: 'Lost? Say what you want to do',
    body: 'Every page is in here. Type “price” or “battery”, and it finds the page, the guide or what the word means.',
  },
  today: {
    title: 'Start here every day',
    body: 'Is a session open? Who is coming? Is a kit broken? What is left before opening day?',
  },
  counter: {
    title: 'A player arrives',
    body: 'Scan their badge, then their vest. From now on every hit counts for them.',
  },
  match: {
    title: 'Run a match',
    body: 'Choose the mode and who plays the shots: the simulator, or the real gear. Scores go to every phone and the TV.',
  },
  arena: {
    title: 'An arena you can move',
    body: 'Draw it here before you buy anything. Start from a ready-made one: it already passed every check.',
  },
  plan: {
    title: 'Draw the walls',
    body: 'Choose a wall, tap the floor, and the other team gets the same. The checks beside it say if it is safe and fun.',
  },
  simulator: {
    title: 'Watch a game in it',
    body: 'Computer players try your arena. Play twenty games at once to see if both sides are equal and where nobody goes.',
  },
  light: {
    title: 'The sun, and how to stop it',
    body: 'By day a shot counts from much closer. This says which cheap shade is enough for your arena.',
  },
  materials: {
    title: 'What to buy for it',
    body: 'Posts, cloth, weights, lamps: counted from your drawing. Type the prices you find and they add up.',
  },
  themes: {
    title: 'One arena, many evenings',
    body: 'A theme is its own drawing, cheap things to hang, and new colours on the players’ app.',
  },
  workshop: {
    title: 'How the gear is made',
    body: 'Light from the blaster, radio from the vest, a cable to this computer. Each card explains one part.',
  },
  shot: {
    title: 'Follow one shot',
    body: 'Press Fire and watch it travel. Damage a flash: the vest refuses the shot, as the real one does.',
  },
  parts: {
    title: 'What to buy',
    body: 'Say how many kits. Type the prices you find: the total follows, and stays on this device.',
  },
  wiring: {
    title: 'How it is connected',
    body: 'Every wire, its colour and its pin. Tap one to read what it does.',
  },
  shell: {
    title: 'Shape the shell in 3D',
    body: 'Turn it, open it up, change its sizes. The checks say if everything fits and if it still looks like a toy.',
  },
  blender: {
    title: 'Go further with Blender and Claude',
    body: 'Save the file, open it in Blender, and tell Claude what to change. Bring the model back to see it here.',
  },
  test: {
    title: 'Try the gear, even without any',
    body: 'Pretend gear answers like the real kits. With real ones, test the lights and measure the range here.',
  },
  guides: {
    title: 'Every task, step by step',
    body: 'Open the venue, build a blaster, repair a kit. One step at a time, and it remembers where you stopped.',
  },
  words: {
    title: 'What does that word mean?',
    body: 'Kit, vest, session, passkey: each one in a sentence or two, with the page where you meet it.',
  },
  way: {
    title: 'From start to finish',
    body: 'Seven stages, from one kit on a table to a company. The first card says what to do next.',
  },
  events: {
    title: 'Evenings and tournaments',
    body: 'Plan an evening, announce it, and tell the people who come. A tournament draws its own games.',
  },
  launch: {
    title: 'Open the app one step at a time',
    body: 'Start with two games and their numbers. Open the leaderboard, the clans and the rest when people are ready.',
  },
  project: {
    title: 'The project, explained',
    body: 'What we do, in which order and why. Managers keep their private notes at the bottom.',
  },
  app: {
    title: 'How the app itself runs',
    body: 'Where it lives, what it costs, how full it is, and what to do if something breaks.',
  },
  opening: {
    title: 'Before the first day',
    body: 'What is left to do. The two law lines come first: they can stop the project.',
  },
  hours: {
    title: 'Your hours and prices',
    body: 'Change them here and players see them at once. That is the whole tour: now try anything.',
  },
};

export const TEAM: AppTour = {
  definition: TEAM_TOUR,
  words: () => wordsIn('en', TEAM_TOUR_EN),
};
