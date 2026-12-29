import type { Piece } from './filled/filled';

/**
 * How the app runs (ADR-0074): where it lives, what it costs, its limits,
 * and why. The limits are those the companies publish; `CHECKED` in
 * `keeping/app-facts.ts` says when somebody last read them.
 */
const APP_EN = {
  short: {
    title: 'In short',
    cost: '0 TND a month',
    lines: [
      'Every part runs on a free plan. We gave the hosting company no bank card, so it can’t send a bill.',
      'If a day’s free share is used up, that part stops until 1:00 in the morning, then works again. Our other apps use the same share.',
      'Nobody has to look after a computer: there isn’t one of ours.',
    ],
    checked: (day: string) =>
      `The limits below were read on the companies’ own pages on ${day}. Read them again twice a year.`,
  },
  now: {
    title: 'What it holds today',
    players: 'Accounts',
    matches: 'Matches played',
    events: 'Events',
    bookings: 'Bookings',
    phones: 'Phones that get news',
    size: (used: string, all: string) =>
      `Database: ${used} MB of ${all} MB used`,
    noSize: 'The demo has no real database to measure.',
    newsOn: 'News to phones is switched on.',
    newsOff:
      'News to phones is switched off: people only see it inside the app.',
  },
  drawing: {
    title: 'How it fits together',
    layers: [
      {
        name: 'What people open',
        boxes: ['Players’ app', 'Team’s app', 'Lobby screen'],
        link: 'ask, over the internet',
      },
      {
        name: 'The service',
        boxes: ['Checks who you are, then does what you asked'],
        link: 'reads and writes',
      },
      {
        name: 'The database',
        boxes: ['Accounts, games, events, prices, kits'],
        link: '',
      },
    ],
    score: 'How a hit becomes a score',
    scoreSteps: [
      'Vest',
      'Gateway',
      'Counter’s computer',
      'Service and database',
      'Players’ phones',
    ],
    scoreLinks: ['radio', 'USB cable', 'internet', 'internet'],
    change: 'How a change reaches the phones',
    changeSteps: [
      'The change is written',
      'Automatic checks',
      'Published',
      'Phones take it at the next visit',
    ],
    changeLinks: ['GitHub', 'only if all pass', 'Cloudflare'],
  },
  parts: {
    title: 'Where each part lives',
    lead: 'Press a part to see its limit, and why it is there.',
    where: 'Where',
    free: 'Free up to',
    full: 'If it is full',
    why: 'Why there',
    list: [
      {
        id: 'pages',
        name: 'The pages of both apps',
        where: 'Cloudflare, copied to its centres around the world',
        free: 'No limit on visits',
        full: 'It can’t be.',
        why: 'Pages are ready-made files, so they open fast, even on a weak connection, and there is nothing to repair.',
      },
      {
        id: 'service',
        name: 'The service',
        where: 'Cloudflare Workers',
        free: '100,000 requests a day. A thousand players could each ask 100 times.',
        full: 'The pages still open, but signing in, check-in and saving scores wait until 1:00 in the morning.',
        why: 'It only runs when someone asks, so an empty Monday costs nothing and a full Saturday needs no preparation.',
      },
      {
        id: 'database',
        name: 'The database',
        where: 'Cloudflare D1, in Western Europe',
        free: '500 MB. Each day, 5 million lines read and 100,000 written.',
        full: 'Too many lines: it waits until 1:00 in the morning. Too big: nothing new is saved until it is made smaller or paid for.',
        why: 'It sits beside the service. Cloudflare can bring back any minute of the last 7 days, so a mistake can be undone.',
      },
      {
        id: 'boards',
        name: 'The clans’ live drawing boards',
        where: 'Cloudflare Durable Objects',
        free: '100,000 requests a day, counted apart from the service',
        full: 'Drawing together stops until 1:00 in the morning. Nothing else does.',
        why: 'Several people move the same drawing at once, and one place has to keep the order.',
      },
      {
        id: 'news',
        name: 'News on phones',
        where:
          'The services of Google, Apple and Mozilla, who make the browsers',
        free: 'They ask for no payment',
        full: 'A phone that can’t be reached still finds the news in the app’s inbox.',
        why: 'It needs no app store and no SMS, which is paid by the message.',
      },
      {
        id: 'code',
        name: 'The app’s code and its checks',
        where: 'GitHub',
        free: 'No limit while the code is public. About 2,000 minutes of checks a month if it is private.',
        full: 'What is online stays online, but no new version can be checked or published until the next month.',
        why: 'Every change is kept, can be taken back, and is tested before anyone sees it.',
      },
      {
        id: 'gear',
        name: 'The gear',
        where: 'In your hands, joined to the counter’s computer by a cable',
        free: 'It needs no internet of its own',
        full: 'It doesn’t fill up. What limits it is the number of kits.',
        why: 'The game must not depend on the arena’s Wi-Fi. Only the counter’s computer needs the internet.',
      },
    ],
  },
  later: {
    title: 'What would cost money later',
    sum: 'Nothing yet',
    list: [
      [
        'More room',
        'Cloudflare’s first paid plan starts at 5 dollars a month and lifts the daily limits. Needed only if people often meet the limit.',
      ],
      [
        'An address of your own',
        'A name like barq.tn is paid by the year. Choose it before many people join: everyone’s fingerprint sign-in belongs to today’s address, and would have to be made again.',
      ],
      [
        'Raw recordings of matches',
        'Off today, because that storage asks for a bank card. Scores and numbers don’t need it.',
      ],
      [
        'Being in the app stores',
        'Both stores ask for a fee and a review. The web app needs neither.',
      ],
    ],
  },
  why: {
    title: 'Why it is built this way',
    sum: 'Eight choices',
    reason: 'Why:',
    price: 'What we give up:',
    list: [
      [
        'A web app, not one from a store',
        'A player scans a code at the door and is in, on any phone. A new version reaches everyone the same day.',
        'People have to be shown how to put it on their Home screen, above all on an iPhone.',
      ],
      [
        'Two apps, one service',
        'Players see only what is for them, and their app stays light. Accounts and games are still kept once.',
        'A change to the service has to suit both.',
      ],
      [
        'No passwords',
        'The phone’s own fingerprint, face or PIN signs in. There is nothing to forget, and nothing to steal from us.',
        'A lost phone needs help at the counter, with a code from the team.',
      ],
      [
        'The app is the referee, not the gear',
        'The gear only says who hit whom. Lives, teams and rules are in the app, so a new game needs no new gear.',
        'The counter’s computer must stay on during a match.',
      ],
      [
        'Light and radio, no Wi-Fi in the arena',
        'It works in a field or a garden, and costs little to build.',
        'The gear doesn’t know where a player stands, so no heat map of a real game yet.',
      ],
      [
        'Everything is built, then opened one thing at a time',
        'New players understand two games at once, not twelve pages. What is closed keeps counting.',
        'The team has to decide when to open the next step.',
      ],
      [
        'The demo lives on the device',
        'You can show the whole app to a partner without internet trouble and without touching real data.',
        'What you do there is not kept for others.',
      ],
      [
        'Free plans first',
        'There is no income yet, so there must be no monthly bill.',
        'There are daily limits. This page shows how close they are.',
      ],
    ],
  },
  limits: {
    title: 'What it can’t do',
    sum: 'Good to know before an evening',
    list: [
      'The counter needs the internet. If it drops when a match ends, keep the page open: the scores wait there for you to save them again.',
      'Real gear needs Chrome or Edge on a computer. A phone or an iPad can’t read the gateway.',
      'On an iPhone, news arrives only once the app is on the Home screen.',
      'It is made for one venue. A second one needs work first.',
      'The team’s pages are in English. Players choose among five languages.',
      'It has never been used by a crowd, nor with real kits. The first evenings are the test.',
    ],
  },
  keep: {
    title: 'Keep it running',
    sum: 'Ten minutes a month',
    month: 'Once a month',
    monthList: [
      'Open this page and look at the database’s size.',
      'Sign in on a phone and on the counter’s computer.',
      'On the Venue page, check who is in the team. Remove people who left.',
      'Keep two managers. If the only one loses their phone, nobody can let them back in.',
    ],
    broken: 'If something doesn’t work',
    brokenList: [
      'Is it only you? Try another phone, on mobile data instead of Wi-Fi.',
      'Open the service’s check, below. “ok” and “ready” must both say true.',
      'Does it work again after 1:00 in the morning? Then a daily limit was met: see “Where each part lives”.',
      'Write down what you pressed, the time and the words on the screen. With these, whoever repairs it finds it quickly.',
    ],
    links: 'Addresses',
    players: 'Players’ app',
    team: 'Team’s app',
    health: 'The service’s check',
  },
};
export type AppCopy = typeof APP_EN;
export const APP: Piece<AppCopy> = { id: 'app', en: APP_EN };
