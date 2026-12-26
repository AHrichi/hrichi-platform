/** The Notifications page's words (ADR-0049). */
export interface NotificationsCopy {
  readonly title: string;
  readonly lead: string;
  readonly thisDevice: string;
  readonly states: {
    readonly checking: string;
    readonly on: string;
    readonly off: string;
    readonly stopped: string;
    readonly blocked: string;
    readonly installFirst: string;
    readonly noWorker: string;
    readonly unsupported: string;
    readonly demo: string;
  };
  readonly turnOn: string;
  readonly turningOn: string;
  readonly turnOff: string;
  readonly test: string;
  readonly testSent: string;
  readonly turnedOn: string;
  readonly turnedOff: string;
  readonly saved: string;
  readonly blockedHow: string;
  readonly blockedSteps: readonly string[];
  readonly iphoneHow: string;
  readonly iphoneSteps: readonly string[];
  readonly about: string;
  readonly aboutHint: string;
  readonly topics: {
    readonly requests: { readonly name: string; readonly hint: string };
    readonly cinema: { readonly name: string; readonly hint: string };
    readonly 'open-day': { readonly name: string; readonly hint: string };
    readonly camps: { readonly name: string; readonly hint: string };
    readonly courses: { readonly name: string; readonly hint: string };
    readonly nudges: { readonly name: string; readonly hint: string };
  };
  readonly lastTopic: string;
  readonly privacy: string;
  readonly otherDevices: string;
  readonly noOthers: string;
  readonly since: (day: string) => string;
  readonly lastSent: (when: string) => string;
  readonly neverSent: string;
  readonly remove: string;
  readonly removeNamed: (device: string) => string;
  readonly removed: string;
  readonly inviteTitle: string;
  readonly inviteNudges: string;
  readonly inviteBody: string;
  readonly inviteStopped: string;
  readonly inviteHow: string;
  readonly notNow: string;
  readonly problems: {
    readonly offline: string;
    readonly failed: string;
    readonly gone: string;
  };
}

export const NOTIFICATIONS_EN: NotificationsCopy = {
  title: 'Notifications',
  lead: 'Your phone tells you as soon as someone books on the website or a teammate nudges you, even with the app closed.',
  thisDevice: 'This device',
  states: {
    checking: 'Checking…',
    on: 'On for this device',
    off: 'Off for this device',
    stopped: 'Stopped: turn them on again',
    blocked: 'Blocked in the settings',
    installFirst: 'Add the app to your Home Screen first',
    noWorker: 'Needs the installed app',
    unsupported: 'This browser can’t show notifications',
    demo: 'The demo sends none',
  },
  turnOn: 'Turn on notifications',
  turningOn: 'Turning on…',
  turnOff: 'Turn off',
  test: 'Send a test',
  testSent: 'Test sent: it should show in a few seconds.',
  turnedOn: 'Done. Send a test to see one.',
  turnedOff: 'Notifications are off for this device.',
  saved: 'Saved.',
  blockedHow: 'To allow them',
  blockedSteps: [
    'Open the site’s settings: the icon next to the address, or on an installed app, the phone’s settings for “Gabes Adventure”.',
    'Set Notifications to Allow.',
    'Come back to this page.',
  ],
  iphoneHow: 'On an iPhone or iPad',
  iphoneSteps: [
    'Open this page in Safari and tap Share.',
    'Choose “Add to Home Screen”.',
    'Open the app from its new icon, come back here, and turn notifications on.',
  ],
  about: 'Tell me about',
  aboutHint: 'Choose what this device hears about.',
  topics: {
    requests: {
      name: 'Booking requests',
      hint: 'A family, a class or a team asks to come.',
    },
    cinema: {
      name: 'Movie bookings',
      hint: 'Seats booked for a movie night.',
    },
    'open-day': {
      name: 'Open-day sign-ups',
      hint: 'Someone signs up for the open day.',
    },
    camps: {
      name: 'Camping bookings',
      hint: 'Someone books a place at a camp.',
    },
    courses: {
      name: 'Course requests',
      hint: 'Someone asks for a course.',
    },
    nudges: {
      name: 'Nudges from teammates',
      hint: 'A colleague calls you, or answers your nudge.',
    },
  },
  lastTopic: 'Keep at least one, or turn notifications off.',
  privacy:
    'A booking’s notification says what was booked, for how many and when. The visitor’s name and number stay in the app.',
  otherDevices: 'Your other devices',
  noOthers: 'None. Open this page on another device to add it.',
  since: (day) => `Since ${day}`,
  lastSent: (when) => `Last notification: ${when}`,
  neverSent: 'Nothing sent yet',
  remove: 'Remove',
  removeNamed: (device) => `Remove ${device}`,
  removed: 'Removed: that device gets no more notifications.',
  inviteTitle: 'Know as soon as someone books',
  inviteNudges: 'Hear it when a teammate nudges you',
  inviteBody: 'Get a notification on this device, even with the app closed.',
  inviteStopped:
    'This device stopped getting notifications. Turn them on again.',
  inviteHow: 'How to turn them on',
  notNow: 'Not now',
  problems: {
    offline: 'No connection. Try again when you have signal.',
    failed: 'That didn’t work. Try again in a moment.',
    gone: 'This device stopped getting notifications. Turn them on again.',
  },
};
