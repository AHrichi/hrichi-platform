import type {
  Aspect,
  PhaseId,
  WayId,
} from '@ah/products/lasertag/domain/arena';
import type { ManualCheck } from '@ah/products/lasertag/domain';

/** Said once, on the Venue page's opening list. */
type SaidThere = Extract<WayId, ManualCheck>;

/**
 * From the first paper to a season: what each stage is for, what shows that
 * it is finished, and how to do each step. No price and no date in here:
 * both depend on the place and on who does it.
 */
export const WAY_EN = {
  title: 'From start to finish',
  stage: (n: string, all: string) => `Stage ${n} of ${all}`,
  stageOf: (n: string, title: string, done: string, all: string) =>
    `Stage ${n}: ${title}. ${done} of ${all} done`,
  numbered: (n: string, title: string) => `${n}. ${title}`,
  sum: (done: string, all: string) => `${done} of ${all} steps done`,
  stageDone: 'All done',
  next: 'Next step',
  all: 'See all the steps',
  finished:
    'Every step is done. A new place or a bigger arena starts again at the first stage.',
  show: 'Show the steps for',
  aspects: {
    all: 'Everything',
    paper: 'Papers',
    arena: 'Arena',
    gear: 'Gear',
    app: 'App',
    events: 'Events',
  } satisfies Record<Aspect | 'all', string>,
  goOn: 'Go on when',
  seen: 'The app ticks this one.',
  law: 'The law lines come from our own reading, not from a lawyer. Have them confirmed before the first public day.',
  phases: {
    answers: {
      title: 'Answers on paper',
      goal: 'Before you buy anything: may you do this, where, and what would it look like?',
      goOn: 'you have a written yes for the blasters and a clear rule for players under 18.',
    },
    prototypes: {
      title: 'Two prototype kits',
      goal: 'Build two kits, then measure them at night and in the shade.',
      goOn: 'at 15 m, 95 shots of 100 count at night and 85 of 100 in the shade.',
    },
    friends: {
      title: 'Evenings with friends',
      goal: 'A small arena, six kits, and people who tell you the truth.',
      goOn: 'three people set it up in two hours, and your friends ask when the next one is.',
    },
    tournament: {
      title: 'One tournament',
      goal: 'The full arena, twelve kits, the papers signed, and one winner.',
      goOn: 'the day was full, most players made an account, and the gear failed in fewer than 1 game of 20.',
    },
    season: {
      title: 'A season of evenings',
      goal: 'The same arena with new walls and themes, and one new thing in the app at a time.',
      goOn: 'people come back, and you know what one evening costs and brings in.',
    },
    next: {
      title: 'Choose what comes next',
      goal: 'Let your own numbers decide: a tent for winter, a hall to share, or a building.',
      goOn: 'you have chosen. It starts again at the first stage, with less to learn.',
    },
  } satisfies Record<
    PhaseId,
    { readonly title: string; readonly goal: string; readonly goOn: string }
  >,
  steps: {
    land: [
      'A place for the arena, in writing',
      'Flat, about 24 × 14 m, with shade late in the day. Parking, toilets and power close by. Ask its owner for a written yes.',
    ],
    'safety-asked': [
      'Asked what a removable arena must have',
      'Take your drawing to the civil protection office. Ask about ways out, lamps, extinguishers, wind, and how many people may be inside. The app plans for 50 at most.',
    ],
    'first-plan': [
      'A first arena, drawn and saved',
      'Start from a ready-made one, then play twenty games in the simulator.',
    ],
    'two-kits': [
      'Two kits ready',
      'Build one and measure it, then build the second. Say so on the Venue page each time one works.',
    ],
    'shell-printed': [
      'A shell printed and held',
      'Print one first. Small hands and big hands: can both hold it and reach the trigger?',
    ],
    'range-night': [
      'Range measured at night',
      'Twenty shots at 5, 10 and 15 m on “Gear test”. Keep the results: the simulator uses them.',
    ],
    'range-day': [
      'Range measured in the shade, by day',
      'The same test at the hour you want to open, under a piece of the cloth you want to buy.',
    ],
    'stats-tried': [
      'A real match, from the check-in to the scores',
      'Two players, real gear, until the scores show on both phones.',
    ],
    'six-kits': [
      'Six kits ready',
      'Three against three is the smallest good game. Fix what the first two taught you before you build four more.',
    ],
    materials: [
      'Cloth, posts and weights bought',
      'The list follows your drawing. Buy for a small arena, 10 × 10 m, first: the rest is added to it later.',
    ],
    'set-up-timed': [
      'Set up and taken down against the clock',
      'With the people who will do it on the day, the guide in hand. Write the time down.',
    ],
    'wind-tried': [
      'Weights tried on a windy day',
      'One corner with its weights, and nobody under it. A professional says from which wind you must stop.',
    ],
    'launch-chosen': [
      'Chosen what the app shows first',
      'Games and their numbers first. Open the rest one by one, when people know what they have.',
    ],
    'demo-done': [
      'An evening with friends, played',
      'Make a demo event and play. Then ask each one: what was boring, what was not clear?',
    ],
    'full-arena': [
      'The full arena set up once',
      'Every wall, every lamp, every way out, before the public sees it.',
    ],
    'twelve-kits': [
      'Twelve kits ready',
      'Five against five, and two charged kits waiting in case one stops.',
    ],
    'phones-on': [
      'News can reach phones',
      'Done once, by whoever looks after the app. The Events page says how.',
    ],
    'tournament-announced': [
      'The tournament announced',
      'Make the event and announce it. People say in the app that they are coming.',
    ],
    'tournament-done': [
      'The tournament, played',
      'Keep the scores in the app. Before people leave, tell them when the next evening is.',
    ],
    'maps-open': [
      'Heat map and leaderboard open',
      'People know their numbers now: show them where they were hit, and who leads.',
    ],
    'teams-open': [
      'Friends and clans open',
      'The same faces come back: let them make a team.',
    ],
    'second-plan': [
      'A second arena drawn',
      'New walls with the same pieces, so nobody knows the way by heart.',
    ],
    'theme-tried': [
      'An evening with a theme',
      'Cheap things to hang, the arena drawn for it, its colours in the app.',
    ],
    'gear-care': [
      'Gear looked after every week',
      'Batteries, lenses, straps. Note what breaks: it is what to improve next.',
    ],
    'four-events': ['Four events done', 'Enough to tell luck from a habit.'],
    'numbers-read': [
      'Your own numbers read',
      'Who came back, what broke, what an evening cost and what it brought in.',
    ],
    'winter-chosen': [
      'Chosen where to play in winter',
      'A tent, a hall to share or a building: each one needs new papers.',
    ],
  } satisfies Record<Exclude<WayId, SaidThere>, readonly [string, string]>,
};
