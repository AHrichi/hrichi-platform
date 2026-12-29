import type { PageKey } from '../team-map';
import type { Piece } from './filled/filled';

/** The finder's words, loaded the first time someone opens it. */
const FIND_EN = {
  label: 'Search the pages, the guides and the words',
  placeholder: 'Try “price”, “battery” or “tournament”',
  found: (n: string) => (n === '1' ? '1 result' : `${n} results`),
  none: (typed: string) =>
    `Nothing for “${typed}”. Try one simple word, like “gear” or “money”.`,
  /** Said beside a result that isn't a page. */
  guide: 'Guide',
  word: 'Meaning',
  /**
   * Other words people look for, page by page. A page without them doesn't
   * pass the tests: nobody should have to know a page's name to find it.
   */
  also: {
    today: 'start home now next bookings day',
    way: 'plan steps stages progress project roadmap what to do next todo',
    counter:
      'check in checkin player badge scan vest match game play session scores guest reception',
    arena: 'field walls map layout place ground tent',
    'arena-plan': 'draw design walls cover exits doors floor map edit layout',
    'arena-simulator': 'simulate try test game bots teams balance fair watch',
    'arena-light': 'sun shade day night daylight range cover cloth lamps',
    'arena-materials':
      'buy shopping list cost price money cloth posts weights wind set up',
    'arena-themes':
      'decoration dress colours halloween ramadan circus jungle neon special',
    workshop: 'gear hardware build make electronics blaster vest kit',
    shot: 'hit how it works infrared light flash signal explain',
    parts:
      'buy shopping list cost price money components board battery led order',
    wiring: 'wires pins cable solder connect board esp32 battery diagram',
    shell: '3d print printer blender claude model case plastic shape design',
    test: 'usb connect gateway range distance check kit broken pretend',
    guides: 'how to help learn instructions steps manual',
    words: 'glossary meaning dictionary vocabulary explain word',
    venue:
      'settings change hours opening price money kits gear repair team staff add manager insurance list',
    events:
      'evening tournament announce news message notification invite cancel date money earn pay ticket',
    launch:
      'open close features leaderboard clans heat map booking levels modes show hide players app',
    project:
      'report approach story why plan risks law lawyer notes private money timeline',
    app: 'hosting server cost free limit limits database backup architecture technical cloudflare github internet website maintenance broken',
  } satisfies Record<PageKey, string>,
};
export type FindCopy = typeof FIND_EN;
export const FIND: Piece<FindCopy> = { id: 'find', en: FIND_EN };
