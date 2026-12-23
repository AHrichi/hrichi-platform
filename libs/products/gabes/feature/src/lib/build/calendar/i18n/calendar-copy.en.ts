import type {
  CalendarFlag,
  CalendarType,
  ParkEventKind,
  ParkEventProblem,
  TeamBookingProblem,
} from '@ah/products/gabes/domain';

/** The calendar's words (ADR-0051). French and Arabic follow this shape. */
export interface CalendarCopy {
  readonly title: string;
  readonly lead: string;
  readonly back: string;
  readonly view: string;
  readonly views: Readonly<Record<'month' | 'week' | 'list', string>>;
  readonly previous: Readonly<Record<'month' | 'week' | 'list', string>>;
  readonly next: Readonly<Record<'month' | 'week' | 'list', string>>;
  readonly today: string;
  readonly add: string;
  readonly show: string;
  readonly showAll: string;
  readonly cancelled: string;
  readonly types: Readonly<Record<CalendarType, string>>;
  /** One of them, on its card. */
  readonly one: Readonly<Record<CalendarType, string>>;
  readonly loading: string;
  readonly updating: string;
  readonly offlineSince: (time: string) => string;
  readonly offline: string;
  readonly failed: string;
  readonly retry: string;
  readonly toLookAt: (count: string) => string;
  readonly flags: Readonly<Record<CalendarFlag, string>>;

  readonly dayName: (day: string, count: string, items: string) => string;
  readonly dayEmpty: (day: string) => string;
  readonly more: (count: string) => string;
  readonly expected: (count: string) => string;
  readonly closed: string;
  readonly closedFor: (why: string) => string;
  readonly openFrom: (hours: string) => string;
  readonly nothing: string;
  readonly nothingHidden: string;
  readonly addHere: string;
  readonly earlier: (count: string) => string;
  readonly emptyMonth: string;

  readonly allDay: string;
  readonly slots: Readonly<
    Record<'morning' | 'afternoon' | 'evening' | 'any', string>
  >;
  readonly dayOf: (n: string, of: string) => string;
  readonly people: (count: string) => string;
  readonly places: (taken: string, all: string) => string;
  readonly nights: (count: string) => string;
  readonly statuses: Readonly<
    Record<'new' | 'confirmed' | 'declined' | 'done', string>
  >;
  readonly onSite: string;
  readonly offSite: string;
  readonly fromSite: string;
  readonly fromTeam: string;
  readonly isCancelled: string;

  readonly sheet: {
    readonly close: string;
    readonly when: string;
    readonly people: string;
    readonly what: string;
    readonly place: string;
    readonly phone: string;
    readonly theirNote: string;
    readonly yourNote: string;
    readonly note: string;
    readonly reference: string;
    readonly confirm: string;
    readonly decline: string;
    readonly done: string;
    readonly again: string;
    readonly whatsapp: string;
    readonly call: string;
    readonly move: string;
    readonly setTime: string;
    readonly edit: string;
    readonly remove: string;
    readonly removeAsk: string;
    readonly removeYes: string;
    readonly keep: string;
    readonly openCamp: string;
    readonly openCourse: string;
    readonly instructor: string;
    readonly openDay: string;
    readonly signups: string;
    readonly openFilm: string;
    readonly gate: string;
    readonly licence: string;
    readonly saveNote: string;
    readonly saved: string;
    readonly movedTell: (count: string) => string;
  };

  readonly move: {
    readonly title: (what: string) => string;
    readonly day: string;
    readonly time: string;
    readonly timeHint: string;
    readonly noTime: string;
    readonly warn: (count: string) => string;
    readonly save: string;
    readonly cancel: string;
    readonly past: string;
    readonly badDay: string;
    readonly begun: string;
    readonly thatDay: string;
    readonly free: string;
  };

  readonly adding: {
    readonly title: string;
    readonly on: (day: string) => string;
    readonly film: { readonly name: string; readonly hint: string };
    readonly camp: { readonly name: string; readonly hint: string };
    readonly course: { readonly name: string; readonly hint: string };
    readonly visit: { readonly name: string; readonly hint: string };
    readonly event: { readonly name: string; readonly hint: string };
    readonly back: string;
  };

  readonly booking: {
    readonly title: string;
    readonly name: string;
    readonly phone: string;
    readonly phoneHint: string;
    readonly people: string;
    readonly kind: string;
    readonly kinds: Readonly<
      Record<
        | 'family'
        | 'friends'
        | 'team-building'
        | 'birthday'
        | 'school'
        | 'other',
        string
      >
    >;
    readonly day: string;
    readonly time: string;
    readonly timeHint: string;
    readonly slot: string;
    readonly activities: string;
    readonly note: string;
    readonly noteHint: string;
    readonly language: string;
    readonly save: string;
    readonly saved: string;
    readonly problems: Readonly<Record<TeamBookingProblem, string>>;
  };

  readonly event: {
    readonly titleNew: string;
    readonly titleEdit: string;
    readonly name: string;
    readonly kind: string;
    readonly kinds: Readonly<Record<ParkEventKind, string>>;
    readonly from: string;
    readonly to: string;
    readonly allDay: string;
    readonly at: string;
    readonly until: string;
    readonly untilHint: string;
    readonly place: string;
    readonly note: string;
    readonly repeat: string;
    readonly repeatHint: (count: string, last: string) => string;
    readonly once: string;
    readonly save: string;
    readonly saved: string;
    readonly removed: string;
    readonly problems: Readonly<Record<ParkEventProblem, string>>;
  };
  readonly cancel: string;
  readonly fewer: string;
  readonly moreOf: string;
  readonly notAllowed: string;
  readonly saveOffline: string;
  readonly saveFailed: string;
  readonly gone: string;
  readonly moved: (what: string, day: string) => string;
  readonly undo: string;
  readonly undone: string;
  readonly dismiss: string;

  /** On the Today page. */
  readonly soon: {
    readonly needs: string;
    readonly calm: string;
    readonly today: string;
    readonly title: string;
    readonly none: string;
    readonly open: string;
    readonly all: (count: string) => string;
    readonly answer: string;
    /** People asked for a course and have no date yet: on no day. */
    readonly courses: (count: string) => string;
    readonly coursesHint: string;
    readonly licence: string;
    readonly openIt: string;
    readonly confirmed: (who: string) => string;
    readonly undo: string;
    readonly undone: (who: string) => string;
  };
}

export const CALENDAR_EN: CalendarCopy = {
  title: 'Calendar',
  lead: 'Movie nights, bookings, camps, courses, the open day and your own events, in one place.',
  back: 'Calendar',
  view: 'View',
  views: { month: 'Month', week: 'Week', list: 'List' },
  previous: {
    month: 'Previous month',
    week: 'Previous week',
    list: 'Previous month',
  },
  next: { month: 'Next month', week: 'Next week', list: 'Next month' },
  today: 'Today',
  add: 'Add',
  show: 'Show',
  showAll: 'Show everything',
  cancelled: 'Cancelled',
  types: {
    film: 'Movie nights',
    camp: 'Camps',
    course: 'Courses',
    visit: 'Bookings',
    event: 'Events',
    openday: 'Open day',
  },
  one: {
    film: 'Movie night',
    camp: 'Camp',
    course: 'Course',
    visit: 'Booking',
    event: 'Event',
    openday: 'Open day',
  },
  loading: 'Loading…',
  updating: 'Updating…',
  offlineSince: (time) => `No connection. This is how it was at ${time}.`,
  offline: 'No connection. The calendar shows as soon as there is signal.',
  failed: 'The calendar couldn’t be read.',
  retry: 'Try again',
  toLookAt: (count) =>
    count === '1' ? '1 thing to look at' : `${count} things to look at`,
  flags: {
    answer: 'Waiting for an answer',
    over: 'More people than places',
    'no-licence': 'No screening licence yet',
    closed: 'The park is closed that day',
    'off-site': 'Not on the website',
  },

  dayName: (day, count, items) => `${day}, ${count} planned: ${items}`,
  dayEmpty: (day) => `${day}, nothing planned`,
  more: (count) => `+${count}`,
  expected: (count) =>
    count === '1' ? '1 person expected' : `${count} people expected`,
  closed: 'Closed',
  closedFor: (why) => `Closed: ${why}`,
  openFrom: (hours) => `Open ${hours}`,
  nothing: 'Nothing planned.',
  nothingHidden: 'Nothing with these filters.',
  addHere: 'Add something',
  earlier: (count) =>
    count === '1' ? 'Show 1 earlier day' : `Show ${count} earlier days`,
  emptyMonth: 'Nothing planned this month.',

  allDay: 'All day',
  slots: {
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    any: 'Any time',
  },
  dayOf: (n, of) => `Day ${n} of ${of}`,
  people: (count) => (count === '1' ? '1 person' : `${count} people`),
  places: (taken, all) => `${taken} of ${all} places`,
  nights: (count) => (count === '1' ? '1 night' : `${count} nights`),
  statuses: {
    new: 'To answer',
    confirmed: 'Confirmed',
    declined: 'Declined',
    done: 'Done',
  },
  onSite: 'On the website',
  offSite: 'Not on the website',
  fromSite: 'Asked on the website',
  fromTeam: 'Written down by the team',
  isCancelled: 'Cancelled',

  sheet: {
    close: 'Close',
    when: 'When',
    people: 'People',
    what: 'For',
    place: 'Where',
    phone: 'Phone',
    theirNote: 'Their note',
    yourNote: 'Your note',
    note: 'Note',
    reference: 'Reference',
    confirm: 'Confirm',
    decline: 'Decline',
    done: 'Mark as done',
    again: 'Open again',
    whatsapp: 'Write on WhatsApp',
    call: 'Call',
    move: 'Move',
    setTime: 'Change day or time',
    edit: 'Change',
    remove: 'Delete',
    removeAsk: 'Delete this event? It can’t be brought back.',
    removeYes: 'Yes, delete it',
    keep: 'Keep it',
    openCamp: 'Open the camp',
    openCourse: 'Open this date',
    instructor: 'Instructor',
    openDay: 'Open its settings',
    signups: 'See who signed up',
    openFilm: 'Open the film',
    gate: 'Open the ticket gate',
    licence: 'Licence saved',
    saveNote: 'Save the note',
    saved: 'Saved.',
    movedTell: (count) =>
      count === '1'
        ? 'Moved. 1 person is expecting the old day: tell them.'
        : `Moved. ${count} people are expecting the old day: tell them.`,
  },

  move: {
    title: (what) => `Move “${what}”`,
    day: 'New day',
    time: 'Time',
    timeHint: 'As it is, unless you change it.',
    noTime: 'No time agreed yet',
    warn: (count) =>
      count === '1'
        ? '1 person has booked for the old day. The app doesn’t tell them: you do.'
        : `${count} people have booked for the old day. The app doesn’t tell them: you do.`,
    save: 'Move it',
    cancel: 'Cancel',
    past: 'Choose today or a later day.',
    badDay: 'Choose a day.',
    begun: 'It has already begun: it can’t be moved.',
    thatDay: 'Already that day',
    free: 'Nothing else that day.',
  },

  adding: {
    title: 'What do you want to add?',
    on: (day) => `On ${day}`,
    film: { name: 'Movie night', hint: 'A film, its time and its places.' },
    camp: { name: 'Camp', hint: 'One night or more in the tents.' },
    course: {
      name: 'Course date',
      hint: 'One of your courses, its hours and places.',
    },
    visit: {
      name: 'Booking',
      hint: 'Someone called or wrote and wants to come.',
    },
    event: {
      name: 'Other event',
      hint: 'A concert, a private party, works, a training day…',
    },
    back: 'Back',
  },

  booking: {
    title: 'Write down a booking',
    name: 'Name',
    phone: 'Phone',
    phoneHint: 'Optional, but it lets you answer on WhatsApp.',
    people: 'People',
    kind: 'Who comes?',
    kinds: {
      family: 'Family',
      friends: 'Friends',
      'team-building': 'Team building',
      birthday: 'Birthday',
      school: 'School or camp',
      other: 'Other',
    },
    day: 'Day',
    time: 'Time agreed',
    timeHint: 'Leave it empty if you haven’t agreed on one.',
    slot: 'Part of the day',
    activities: 'Activities',
    note: 'Note',
    noteHint: 'Lunch, allergies, a birthday cake…',
    language: 'They speak',
    save: 'Save the booking',
    saved: 'Booking saved and confirmed.',
    problems: {
      'missing-name': 'Write a name.',
      'bad-day': 'Choose a day.',
      'past-day': 'Choose today or a later day.',
      'bad-people': 'Between 1 and 500 people.',
      'bad-phone': 'This phone number doesn’t look right.',
      'bad-time': 'This isn’t a time.',
    },
  },

  event: {
    titleNew: 'Add an event',
    titleEdit: 'Change the event',
    name: 'Name',
    kind: 'What is it?',
    kinds: {
      public: 'For visitors',
      private: 'Private party',
      works: 'Works or checks',
      team: 'For the team',
      other: 'Other',
    },
    from: 'First day',
    to: 'Last day',
    allDay: 'All day',
    at: 'Starts at',
    until: 'Ends at',
    untilHint: 'Optional.',
    place: 'Where',
    note: 'Note',
    repeat: 'Repeat every week',
    repeatHint: (count, last) => `${count} in all, the last on ${last}.`,
    once: 'Just once.',
    save: 'Save the event',
    saved: 'Event saved.',
    removed: 'Event deleted.',
    problems: {
      'missing-title': 'Give it a name.',
      'bad-day': 'Choose the days.',
      'too-far': 'At most two years ahead.',
      'ends-first': 'The last day comes before the first.',
      'too-long': 'At most 60 days.',
      'bad-time': 'Set the time it starts, or choose “All day”.',
      'time-order':
        'It ends before it starts. If it goes past midnight, set the last day to the next day.',
    },
  },
  cancel: 'Cancel',
  fewer: 'One fewer',
  moreOf: 'One more',
  notAllowed: 'Your role doesn’t let you change this.',
  saveOffline:
    'No connection: nothing was changed. Try again when there is signal.',
  saveFailed: 'That didn’t work. Try again.',
  gone: 'It has changed since, or was deleted. Here is the calendar now.',
  moved: (what, day) => `“${what}” is now on ${day}.`,
  undo: 'Undo',
  undone: 'Put back.',
  dismiss: 'Close this message',

  soon: {
    needs: 'Needs you',
    calm: 'Nobody is waiting for you.',
    today: 'On today',
    title: 'Coming up',
    none: 'Nothing planned in the next two weeks.',
    open: 'Open the calendar',
    all: (count) => `See all ${count}`,
    answer: 'Answer',
    courses: (count) =>
      count === '1'
        ? '1 course request without a date'
        : `${count} course requests without a date`,
    coursesHint: 'Agree on a day with them.',
    licence: 'Add the licence',
    openIt: 'Open',
    confirmed: (who) => `${who}: confirmed. Tell them on WhatsApp.`,
    undo: 'Undo',
    undone: (who) => `${who} is waiting for an answer again.`,
  },
};
