import type {
  Aspect,
  PhaseId,
  WayId,
} from '@ah/products/lasertag/domain/arena';
import type { ManualCheck } from '@ah/products/lasertag/domain';

/** Said once, on the Venue page's opening list. */
type SaidThere = Extract<WayId, ManualCheck>;

/**
 * From one kit on a table to a company: what each stage is for, what shows
 * that it is finished, and how to do each step. No price and no date in
 * here: both depend on the place and on who does it.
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
    'Every step is done. Each new place starts again with one free evening.',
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
    table: {
      title: 'One kit on a table',
      goal: 'One blaster and one vest, without a shell. Buy nothing else until a hit counts.',
      goOn: 'at 15 m in the dark, 95 shots of 100 count.',
    },
    prototypes: {
      title: 'Two kits, two players',
      goal: 'Printed shells, a second kit, and a first real match in the app.',
      goOn: 'two friends play a whole evening and nothing breaks.',
    },
    friends: {
      title: 'Evenings with friends',
      goal: 'A place somebody lends you, six kits, and people who tell you the truth. Nobody pays yet.',
      goOn: 'your friends ask when the next one is.',
    },
    paid: {
      title: 'First paid evenings',
      goal: 'The same place, for adults, with the papers signed and a price on the door.',
      goOn: 'four paid evenings in a row sold more than half of their games.',
    },
    regular: {
      title: 'One fixed evening, one tournament',
      goal: 'The same evening every week, twelve kits, and one new thing in the app at a time.',
      goOn: 'people come back, and every month ends above zero once everyone is paid.',
    },
    arena: {
      title: 'Your own movable arena',
      goal: 'Your own walls and themes, paid for by the evenings as far as they can.',
      goOn: 'three people set it up in two hours, and it is full most evenings.',
    },
    company: {
      title: 'A laser game company',
      goal: 'A second place, people who are paid for their work, and a roof for winter.',
      goOn: 'it runs for a week without you.',
    },
  } satisfies Record<
    PhaseId,
    { readonly title: string; readonly goal: string; readonly goOn: string }
  >,
  steps: {
    'partners-page': [
      'One page between those who start this',
      'Who pays what, who does what, how you share what comes in, and what happens when someone leaves. Sign it while you all agree.',
    ],
    'law-asked': [
      'Asked a lawyer the two questions',
      'May we make and use toy blasters? What do we need for players under 18? Ask now: the answers take time. A test on a table looks like no weapon.',
    ],
    'parts-bought': [
      'Parts for one kit bought',
      'Set the parts list to one kit and ask three shops. One kit, nothing more.',
    ],
    'first-hit': [
      'A first hit on the table',
      'Pull the trigger, and the vest lights up. “Gear test” shows the hit.',
    ],
    'range-night': [
      'Range measured in the dark',
      'Twenty shots at 5, 10 and 15 m on “Gear test”. Keep the results: the simulator uses them.',
    ],
    'shell-printed': [
      'A shell printed and held',
      'A print shop can do it: no printer to buy yet. Small hands and big hands: can both hold it and reach the trigger?',
    ],
    'two-kits': [
      'Two kits ready',
      'Give the first one its shell, then build the second. Say so on the Venue page each time one works.',
    ],
    'stats-tried': [
      'A real match, from the check-in to the scores',
      'Two players, real gear, until the scores show on both phones.',
    ],
    'place-lent': [
      'A place lent for one evening',
      'A park, a sports club, a café with a garden. Ask for one free evening, not for a contract. About 20 × 10 m, with lights, toilets, and things to hide behind.',
    ],
    'place-walked': [
      'The place walked at night',
      'With its owner. Look for holes, ropes, steps and water, and mark where nobody may run. Hang lamps low where people walk.',
    ],
    'six-kits': [
      'Six kits ready',
      'Three against three is the smallest good game. Fix what the first two taught you before you build four more.',
    ],
    'launch-chosen': [
      'Chosen what the app shows first',
      'Two games and their numbers. Open the rest one by one, when people know what they have.',
    ],
    'demo-done': [
      'An evening with friends, played',
      'Make a demo event and play. All adults, and one person who only watches.',
    ],
    'players-asked': [
      'Every player asked, the same evening',
      'What was the best moment? When were you bored? Did a hit feel unfair? What would you pay? Who would you bring? Write the answers down.',
    ],
    'place-agreed': [
      'One page signed with the place',
      'Which evening, who sells the ticket, how you share it, whose insurance, who pays for a broken kit. Try it for two months, and stay free to play elsewhere.',
    ],
    'phones-on': [
      'News can reach phones',
      'Done once, by whoever looks after the app. The Events page says how.',
    ],
    'paid-evening': [
      'A first paid evening, played',
      'Make an open event with a price. Count the games you sold, not only the people.',
    ],
    'board-open': [
      'Leaderboard open',
      'When people ask who was the best, show them.',
    ],
    'four-events': [
      'Four paid evenings done',
      'Enough to tell luck from a habit.',
    ],
    'twelve-kits': [
      'Twelve kits ready',
      'Five against five, and two charged kits waiting in case one stops. Build them when six are too few, not before.',
    ],
    'gear-care': [
      'Gear looked after every week',
      'Batteries, lenses, straps. Note what breaks: it is what to improve next.',
    ],
    'own-company': [
      'Your own company',
      'With an accountant, and an insurance in its name. Until then, the place can sell the tickets if its accountant agrees.',
    ],
    'modes-open': [
      'More games and blasters open',
      'When the first two games feel known: Infection, and a blaster to choose.',
    ],
    'tournament-announced': [
      'The tournament announced',
      'Make the event and announce it. People say in the app that they are coming.',
    ],
    'tournament-done': [
      'The tournament, played',
      'Keep the scores in the app. Before people leave, tell them when the next evening is.',
    ],
    'teams-open': [
      'Friends and clans open',
      'The same faces come back: let them make a team.',
    ],
    'season-open': [
      'Levels and challenges open',
      'Something to come back for, once some people have played five games.',
    ],
    'numbers-read': [
      'Your own numbers read',
      'Who came back, what broke, what an evening cost and what it brought in.',
    ],
    'first-plan': [
      'A first arena, drawn and saved',
      'Start from a ready-made one, then play twenty games in the simulator.',
    ],
    land: [
      'A place for the arena, in writing',
      'Flat, about 24 × 14 m, with shade late in the day. Parking, toilets and power close by. Ask its owner for a written yes.',
    ],
    'safety-asked': [
      'Asked what a removable arena must have',
      'Take your drawing to the civil protection office. Ask about ways out, lamps, extinguishers, wind, and how many people may be inside. The app plans for 50 at most.',
    ],
    'range-day': [
      'Range measured in the shade, by day',
      'The same test at the hour you want to open, under a piece of the cloth you want to buy. 85 shots of 100 should count at 15 m.',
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
    'full-arena': [
      'The full arena set up once',
      'Every wall, every lamp, every way out, before the public sees it.',
    ],
    'maps-open': [
      'Heat map open',
      'Real gear can’t tell where a player is yet. It needs small beacons on your walls, still to be made: open the map once they work.',
    ],
    'theme-tried': [
      'An evening with a theme',
      'Cheap things to hang, the arena drawn for it, its colours in the app.',
    ],
    'second-plan': [
      'A second arena drawn',
      'New walls with the same pieces, so nobody knows the way by heart.',
    ],
    'winter-chosen': [
      'Chosen where to play in winter',
      'A tent, a hall to share or a building: each one needs new papers. Let your own numbers decide.',
    ],
    'booking-open': [
      'Booking open in the app',
      'When you play on fixed days in your own place, people keep a slot by themselves.',
    ],
    'people-paid': [
      'Everyone is paid for their work',
      'You too. If the evenings can’t carry it, it is still a hobby: change the price, the number of kits or the place.',
    ],
    'second-place': [
      'A second place plays',
      'With your kits and your app: a hotel, another park, another town. Someone there runs it from the guides, without you.',
    ],
  } satisfies Record<Exclude<WayId, SaidThere>, readonly [string, string]>,
};
