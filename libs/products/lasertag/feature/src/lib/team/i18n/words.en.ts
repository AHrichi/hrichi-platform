import type { PageKey } from '../team-map';
import type { Piece } from './filled/filled';

export interface WordEntry {
  /** Where the word lives in an address: `/guides/words#kit`. */
  readonly id: string;
  readonly word: string;
  /** One or two short sentences, with no other hard word in them. */
  readonly means: string;
  /** Where to see it. */
  readonly page?: PageKey;
}
export interface WordGroup {
  readonly title: string;
  readonly words: readonly WordEntry[];
}

/** Every word of the app that a new person would have to ask about. */
const WORDS_EN: readonly WordGroup[] = [
  {
    title: 'The gear',
    words: [
      {
        id: 'kit',
        word: 'Kit',
        means:
          'One blaster and one vest that belong together. Both have the same number: B-07 and V-07.',
        page: 'venue',
      },
      {
        id: 'blaster',
        word: 'Blaster',
        means:
          'What a player holds. It sends a flash of light that the eye can’t see. It is not a laser.',
        page: 'shot',
      },
      {
        id: 'vest',
        word: 'Vest',
        means:
          'What a player wears. It sees the flash, lights up, buzzes, and reports the hit by radio.',
        page: 'shot',
      },
      {
        id: 'sensor',
        word: 'Sensor',
        means:
          'The small parts of the vest that see the flash. Nothing may cover them: no hair, scarf or jacket.',
        page: 'wiring',
      },
      {
        id: 'infrared',
        word: 'Infrared',
        means:
          'The kind of light the blaster sends, the same as a TV remote. The sun is full of it, so a shot reaches less far by day.',
        page: 'arena-light',
      },
      {
        id: 'gateway',
        word: 'Gateway',
        means:
          'A small box on a USB cable. It hears every vest and tells the counter’s computer.',
        page: 'test',
      },
      {
        id: 'board',
        word: 'Board',
        means:
          'The small computer inside each blaster, each vest and the gateway.',
        page: 'wiring',
      },
      {
        id: 'shell',
        word: 'Shell',
        means:
          'The printed plastic body of the blaster. It must look like a toy.',
        page: 'shell',
      },
      {
        id: 'range',
        word: 'Range',
        means: 'How far away a shot still counts. Measure it, don’t guess it.',
        page: 'test',
      },
      {
        id: 'pretend-gear',
        word: 'Pretend gear',
        means:
          'Kits that exist only on the screen. They answer like real ones, so you can try everything today.',
        page: 'test',
      },
    ],
  },
  {
    title: 'At the counter',
    words: [
      {
        id: 'session',
        word: 'Session',
        means:
          'The time the counter is open. Players check in to a session, and it can hold several matches.',
        page: 'counter',
      },
      {
        id: 'check-in',
        word: 'Check-in',
        means:
          'Giving a kit to a player. From then on, what that kit does counts for them.',
        page: 'counter',
      },
      {
        id: 'release',
        word: 'Release a vest',
        means: 'Taking a kit back, so the next player can have it.',
        page: 'counter',
      },
      {
        id: 'badge',
        word: 'Badge',
        means:
          'The page on a player’s phone that says who they are. Its code changes all the time, so a photo of it is useless.',
        page: 'counter',
      },
      {
        id: 'guest',
        word: 'Guest',
        means:
          'Someone who plays without an account. They have 30 days to make one and keep their games.',
        page: 'counter',
      },
      {
        id: 'mode',
        word: 'Mode',
        means:
          'The kind of game: Team match, Free-for-all (everyone alone) or Infection (whoever is caught changes side).',
        page: 'counter',
      },
      {
        id: 'bot',
        word: 'Bot',
        means: 'A player that the computer plays, to fill a team or to try.',
        page: 'arena-simulator',
      },
      {
        id: 'lobby',
        word: 'Lobby screen',
        means:
          'A page for the TV in the waiting area. It shows the scores while people play.',
        page: 'counter',
      },
      {
        id: 'heat-map',
        word: 'Heat map',
        means:
          'A drawing of the arena that shows where most hits happened. It needs real positions, which the gear doesn’t know yet.',
        page: 'launch',
      },
    ],
  },
  {
    title: 'Evenings and bookings',
    words: [
      {
        id: 'event',
        word: 'Event',
        means: 'An evening or a tournament with a day, a place and a price.',
        page: 'events',
      },
      {
        id: 'draft',
        word: 'Draft',
        means: 'Written but not told to anyone. Only the team sees it.',
        page: 'events',
      },
      {
        id: 'announce',
        word: 'Announce',
        means:
          'Show the event to players, and send news to the people who asked for it. It can’t be unsaid, only cancelled.',
        page: 'events',
      },
      {
        id: 'slot',
        word: 'Slot',
        means: 'A time that people can book, like 18:00 to 19:00.',
        page: 'venue',
      },
      {
        id: 'partner',
        word: 'Partner’s place',
        means:
          'A park, a club or a café that lends its ground for an evening, usually for a part of each ticket.',
        page: 'way',
      },
    ],
  },
  {
    title: 'People and accounts',
    words: [
      {
        id: 'manager',
        word: 'Manager',
        means:
          'Can change everything: prices, team, events, what players see. A venue always keeps one.',
        page: 'venue',
      },
      {
        id: 'game-master',
        word: 'Game master',
        means:
          'Runs the counter and the matches, and marks broken kits. Can’t change prices or the team.',
        page: 'venue',
      },
      {
        id: 'passkey',
        word: 'Passkey',
        means:
          'Signing in with your fingerprint, your face or your phone’s PIN. There is no password to forget or to steal.',
      },
      {
        id: 'set-up-code',
        word: 'Set-up code',
        means:
          'A secret word that makes the first manager. After that, managers add people themselves.',
      },
      {
        id: 'demo',
        word: 'Demo',
        means:
          'The same app with made-up people, kept on your device. Press anything: nothing real changes.',
      },
    ],
  },
  {
    title: 'The app itself',
    words: [
      {
        id: 'service',
        word: 'Service',
        means:
          'The program on the internet that both apps ask. It checks who you are, then reads or writes the database.',
        page: 'app',
      },
      {
        id: 'database',
        word: 'Database',
        means: 'Where accounts, games, events and settings are kept.',
        page: 'app',
      },
      {
        id: 'free-plan',
        word: 'Free plan',
        means:
          'What a company gives for nothing, up to a limit. Past it, that part waits until the next day. It never sends a bill.',
        page: 'app',
      },
      {
        id: 'publish',
        word: 'Publish',
        means:
          'Putting a new version of the app online. Automatic checks run first, and a version that fails stays out.',
        page: 'app',
      },
    ],
  },
];

export const WORDS: Piece<readonly WordGroup[]> = { id: 'words', en: WORDS_EN };
