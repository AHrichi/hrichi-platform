import type {
  NudgeAnswer,
  NudgeKind,
  ShareHours,
} from '@ah/products/gabes/domain';

/** The Teammates page and its bar over every page (ADR-0066). */
export const TEAMMATES_EN = {
  title: 'Teammates',
  you: 'you',
  loading: 'Looking for the team…',
  offline: 'No connection. The team shows again when you have signal.',
  failed: 'The team can’t be read now. Try again in a moment.',
  again: 'Try again',

  share: {
    title: 'Your place',
    off: 'You’re not sharing it.',
    on: (time: string) => `Shared until ${time}.`,
    waiting: 'Shared; waiting for the GPS.',
    elsewhere: (time: string) =>
      `Shared until ${time} from your other device. Stop works from here too.`,
    howLong: 'For how long',
    hours: { 1: '1 hour', 4: '4 hours', 8: '8 hours' } satisfies Record<
      ShareHours,
      string
    >,
    start: 'Share my place',
    starting: 'Finding you…',
    stop: 'Stop sharing',
    seenBy: (names: string) => `Seen by ${names}`,
    seenByNobody: 'Nobody else has the right to see it yet.',
    rules: 'How it works',
    rulesList: [
      'It’s yours to turn on. It stops by itself at the end of the time.',
      'Your phone says where it is while the app is open on screen. Locked, or in another app, the team sees your last place and how old it is.',
      'Only your last place is kept, never your path. It is deleted when you stop.',
    ],
    problems: {
      denied:
        'Location is blocked for this app. Allow it in the phone’s settings, then try again.',
      unavailable:
        'The phone can’t find where it is. Turn location on, go outside, and try again.',
      unsupported: 'This device can’t say where it is.',
      offline: 'No connection. Try again when you have signal.',
      failed: 'That didn’t work. Try again in a moment.',
      'stop-later':
        'This phone has stopped. Your last place goes as soon as there is signal.',
    },
  },

  map: {
    label: 'Map of the team',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    everyone: 'Everyone',
    park: 'Park',
    me: 'Me',
    nobody: 'Nobody shares their place now.',
    away: (count: string) => `${count} away from the park`,
    credit: 'Map',
  },

  list: {
    title: 'The team',
    now: 'Now',
    minutes: (n: string) => `${n} min ago`,
    hours: (n: string) => `${n} h ago`,
    near: (what: string) => `near ${what}`,
    fromYou: (metres: string) => `${metres} m from you`,
    farFromYou: (km: string) => `${km} km from you`,
    sure: (metres: string) => `to ${metres} m`,
    noPlaceYet: 'Shares their place; no position yet',
    notSharing: 'Not sharing their place',
    onNow: 'On the app now',
    seen: (when: string) => `On the app ${when}`,
    closed: 'Can’t open the app: their role has no pages in it yet',
    show: 'Show on the map',
    showNamed: (name: string) => `Show ${name} on the map`,
    nudge: 'Nudge',
    nudgeNamed: (name: string) => `Nudge ${name}`,
    noRight:
      'You see the team, not where they are. The owner can give your role the right to.',
  },

  nudge: {
    title: (name: string) => `Nudge ${name}`,
    all: 'Nudge the whole team',
    close: 'Close',
    lead: 'Tap what to say: it goes at once.',
    leadAll: 'Tap what to say: it goes to everyone at once.',
    toAll: (names: string) => `To ${names}`,
    quietAll: (names: string) => `Only in the app, notifications off: ${names}`,
    quiet: 'Their notifications are off: they’ll see it in the app.',
    kinds: {
      hello: 'Hello!',
      call: 'Call me',
      come: 'Come to me',
      where: 'Where are you?',
      ok: 'Everything OK?',
    } satisfies Record<NudgeKind, string>,
    answers: {
      ok: 'OK',
      coming: 'On my way',
      later: 'Not now',
    } satisfies Record<NudgeAnswer, string>,
    sent: (name: string) => `Sent to ${name}`,
    sentQuiet: (name: string) =>
      `Sent to ${name}, who will see it in the app: their notifications are off.`,
    sentAll: 'Sent to the whole team. Their answers show under “Nudges today”.',
    answered: 'Answer sent.',
    tooSoonAll: 'You just nudged the whole team. Give them a minute.',
    problems: {
      'too-soon': 'You just nudged them. Give them half a minute.',
      'too-many': 'That’s a lot of nudges. Wait a little.',
      offline: 'No connection: it wasn’t sent. Try again with signal.',
      failed: 'It wasn’t sent. Try again in a moment.',
    },
  },

  words: {
    title: 'Your own nudges',
    lead: 'Write what you often say. It shows under the five others when you nudge someone, and arrives as you wrote it.',
    write: 'Write your own',
    label: 'What it says',
    hint: 'Start with an emoji to give it a picture.',
    ideasLabel: 'Ideas',
    ideas: ['🌴 Come to the park', '🚨 Emergency meeting', '☕ Break time'],
    everyone: 'For the whole team',
    everyoneHint: 'Everyone can send it.',
    save: 'Add to the list',
    added: 'Added to the list.',
    team: 'Whole team',
    remove: 'Delete',
    removeNamed: (words: string) => `Delete ${words}`,
    removed: 'Deleted.',
    problems: {
      empty: 'Write what it says first.',
      'too-many': 'You have twenty already. Delete one first.',
      offline: 'No connection: it wasn’t kept. Try again with signal.',
      failed: 'That didn’t work. Try again in a moment.',
    },
  },

  history: {
    title: 'Nudges today',
    toYou: (name: string) => `${name} to you`,
    fromYou: (name: string) => `You to ${name}`,
    toAll: (name: string) => `${name} to the whole team`,
    youToAll: 'You to the whole team',
    answered: (n: string, of: string) => `${n} of ${of} answered`,
    who: (answer: string, names: string) => `${answer}: ${names}`,
    noAnswer: 'No answer yet',
  },

  bar: {
    label: 'From your teammates',
    says: (name: string) => `${name}:`,
    saysAll: (name: string) => `${name} to the whole team:`,
    more: (n: string) => `${n} more`,
    shareToo: 'Share my place for 1 hour',
    sharing: (time: string) => `You share your place until ${time}`,
    sharingPaused: 'You share your place',
    stop: 'Stop',
  },
};

export type TeammatesCopy = typeof TEAMMATES_EN;
