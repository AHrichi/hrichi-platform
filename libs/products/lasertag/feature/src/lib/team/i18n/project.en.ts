import type { ManualCheck } from '@ah/products/lasertag/domain';
import type { Piece } from './filled/filled';

/**
 * Our project (ADR-0074): what it is, how we go about it and why. This file
 * is part of a public page: no price, no name of a person or a partner, no
 * agreement. Those go in the managers' notes, which the service keeps.
 */
const PROJECT_EN = {
  short: {
    title: 'In short',
    lines: [
      'BARQ is a laser tag game that comes to where people already have fun. The gear is our own, and every player sees their game on their phone.',
      'The app is ready for a first evening. The gear is designed and its programs are written, but no kit has been built yet.',
      'We start with what costs the least: one kit on a table. Each step has to work before the next one costs more.',
    ],
  },
  now: {
    title: 'Where we are',
    all: 'See the seven stages',
  },
  how: {
    title: 'How we go about it',
    lead: 'Seven rules we decided on, each with its reason.',
    list: [
      [
        'Start small',
        'One kit costs little and answers the biggest question: does a hit count, every time? An arena answers nothing until it does.',
      ],
      [
        'Borrow a place before building one',
        'A partner’s place already has ground, lights, toilets and visitors. Our money goes into the gear, which stays ours.',
      ],
      [
        'Friends first, and free',
        'They forgive what breaks and say what is boring. People who pay should not find our faults.',
      ],
      [
        'Ask the law before we sell',
        'Toy weapons, players under 18 and insurance can each stop us. The answers cost less than gear we may not use.',
      ],
      [
        'One new thing at a time',
        'People first learn the game, then find the leaderboard, then clans. Each opening is a reason to come back.',
      ],
      [
        'Measure, then decide',
        'Every stage says what must be seen before going on. If it isn’t, we repeat the stage and buy nothing.',
      ],
      [
        'It must look like a toy',
        'Bright colours, held like a game controller. It is safer, it is kinder to other visitors, and the law may ask for it.',
      ],
    ],
  },
  ready: {
    title: 'What is ready, and what nobody has tried',
    done: 'Checked',
    open: 'Not tried yet',
    list: [
      {
        name: 'App',
        done: 'Tested automatically at every change, and opened at phone and computer size.',
        open: 'A crowd, and a full evening on an iPhone.',
      },
      {
        name: 'News on phones',
        done: 'Switched on in the service.',
        open: 'A real notification arriving on a phone.',
      },
      {
        name: 'Gear',
        done: 'The parts, the wiring and the programs. The programs compile.',
        open: 'A real board, a range, a battery over an evening.',
      },
      {
        name: 'Shell',
        done: 'Drawn in 3D. The app checks that the parts fit inside.',
        open: 'A print, and a hand holding it for an hour.',
      },
      {
        name: 'Match',
        done: 'Played from check-in to scores with pretend gear.',
        open: 'Real players with real kits.',
      },
      {
        name: 'Arena',
        done: 'Drawn, checked and played on the computer.',
        open: 'Cloth, posts and wind. It comes later, on purpose.',
      },
    ],
  },
  risks: {
    title: 'What can stop us',
    lead: 'Three answers must come in writing, from other people, before anybody pays. This is our own reading of the law, not a lawyer’s.',
    who: 'Who answers:',
    done: 'Settled',
    waiting: 'Waiting',
    list: [
      {
        check: 'toy-law',
        ask: 'May these blasters be made and used?',
        who: 'a lawyer, then Commerce and Customs',
        why: 'Tunisia bans toys that look like weapons.',
      },
      {
        check: 'minors-law',
        ask: 'What is needed for players under 18?',
        who: 'a lawyer',
        why: 'Law 2004-63 asks for a guardian’s consent and possibly a judge’s. Until then: adults only.',
      },
      {
        check: 'insurance',
        ask: 'Who is insured when somebody falls?',
        who: 'the place’s insurer and ours',
        why: 'People run in the dark. A place’s insurance may not cover a new game.',
      },
    ] satisfies readonly {
      readonly check: ManualCheck;
      readonly ask: string;
      readonly who: string;
      readonly why: string;
    }[],
  },
  story: {
    title: 'How we got here',
    list: [
      ['2026-11-29', 'The first version is online: accounts, badge, games.'],
      [
        '2026-12-27',
        'The team’s pages, the demo, the gear’s design and the 3D studio.',
      ],
      [
        '2026-12-28',
        'The movable arena, evenings and tournaments, a clearer first visit.',
      ],
      [
        '2026-12-29',
        'Two apps, notifications, and the choice to start small, without an arena.',
      ],
    ] as readonly (readonly [string, string])[],
  },
  notes: {
    title: 'Private notes',
    who: 'Only managers can open this. It is the place for money, prices and agreements.',
    empty: 'Nothing written yet.',
    write: 'Write',
    change: 'Change',
    label: 'Your notes',
    how: 'Start a line with # for a title, or with - for a list.',
    left: (n: string) => `${n} characters left`,
    save: 'Save',
    cancel: 'Leave without saving',
    saved: 'Saved.',
    by: (day: string, who: string) => `Saved on ${day} by @${who}`,
    on: (day: string) => `Saved on ${day}`,
    moved:
      'Someone saved these notes while you were writing. Copy your text, leave without saving, then add it to theirs.',
  },
};
export type ProjectCopy = typeof PROJECT_EN;
export const PROJECT: Piece<ProjectCopy> = { id: 'project', en: PROJECT_EN };
