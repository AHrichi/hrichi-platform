import type { WordsOf } from '../../tours/app-tour';
import type { TEAM_TOUR } from '../../tours/team-tour';
import type { Piece } from './filled/filled';

/** The team tour: a title and a line for each of its steps. */
const TOUR_EN: WordsOf<typeof TEAM_TOUR> = {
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

export const TOUR: Piece<WordsOf<typeof TEAM_TOUR>> = {
  id: 'tour',
  en: TOUR_EN,
};
