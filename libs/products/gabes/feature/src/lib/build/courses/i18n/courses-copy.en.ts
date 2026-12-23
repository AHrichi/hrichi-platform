import type {
  CourseGuestProblem,
  CourseProblem,
  CourseRequestStatus,
  CourseSessionKind,
  SessionPhase,
  SessionProblem,
} from '@ah/products/gabes/domain';
import type {
  CourseAsker,
  DaySlot,
  Lang,
} from '@ah/products/gabes/domain/site';

/**
 * The words of the course pages (ADR-0056). None of them says what a course
 * teaches: that is the owner's to write, or whoever is qualified to give it.
 */
export const COURSES_EN = {
  title: 'Courses',
  back: 'All the courses',
  loading: 'Loading…',
  retry: 'Try again',
  tabs: { dates: 'Dates and requests', courses: 'The courses' },
  langs: { ar: 'Arabic', fr: 'French', en: 'English' } satisfies Record<
    Lang,
    string
  > as Record<Lang, string>,
  people: (count: string) => (count === '1' ? '1 person' : `${count} people`),
  places: (taken: string, all: string) => `${taken} of ${all} places taken`,
  left: (count: string) =>
    count === '0'
      ? 'full'
      : count === '1'
        ? '1 place left'
        : `${count} places left`,
  span: (from: string, to: string) => `${from} to ${to}`,
  hours: (from: string, to: string) => `${from} to ${to}`,
  eachDay: (hours: string) => `${hours} each day`,
  onSite: 'On the website',
  offSite: 'Not on the website',
  cancelled: 'Called off',
  kinds: {
    open: 'Open to everyone',
    group: 'One group’s own',
  } satisfies Record<CourseSessionKind, string> as Record<
    CourseSessionKind,
    string
  >,
  phases: { coming: 'To come', now: 'Now', past: 'Over' } satisfies Record<
    SessionPhase,
    string
  > as Record<SessionPhase, string>,
  slots: {
    any: 'any time',
    morning: 'in the morning',
    afternoon: 'in the afternoon',
    evening: 'in the evening',
  } satisfies Record<DaySlot, string> as Record<DaySlot, string>,

  todo: {
    title: 'Still to do',
    nothing: 'Nothing left to do.',
    answer: (n: string) =>
      n === '1' ? '1 request to answer' : `${n} requests to answer`,
    over: (n: string) =>
      n === '1' ? '1 person too many' : `${n} people too many`,
    instructor: 'No instructor yet',
    names: (n: string) => (n === '1' ? '1 name missing' : `${n} names missing`),
    attendance: (n: string) =>
      n === '1' ? 'Say whether 1 person came' : `Say whether ${n} people came`,
    certificates: (n: string) =>
      n === '1' ? '1 certificate to give' : `${n} certificates to give`,
  },

  /** The first tab. */
  dates: {
    add: 'Plan a date',
    coming: 'Dates to come',
    none: 'No date planned yet.',
    past: (count: string) => `Past dates (${count})`,
    waiting: 'Waiting for a date',
    waitingLead: 'They asked without a date, or theirs was called off.',
    hidden: 'Visitors see no course yet.',
    hiddenAction: 'See the courses',
  },

  /** The second tab. */
  list: {
    add: 'Add a course',
    lead: 'Visitors see them in this order.',
    order: 'The courses, in order',
    up: 'Move up',
    down: 'Move down',
    drag: 'Drag to move, or use the arrow keys',
    moved: (what: string, place: string) => `${what}: position ${place}`,
    empty: 'No course yet',
    emptyLead:
      'Add the first one: its name, and what visitors should know. The words are yours.',
    missing: (langs: string) => `To write in ${langs}`,
    perPerson: (price: string) => `${price} per person`,
    perGroup: (price: string) => `${price} for a group`,
    onRequest: 'Price on request',
    archived: (count: string) => `No longer given (${count})`,
  },

  /** One course: what visitors read, the price, the places. */
  editor: {
    titleNew: 'Add a course',
    titleEdit: 'Change the course',
    notFound: 'This course doesn’t exist.',
    own: 'Write it yourself, or ask whoever gives the course. The app never fills in what a safety or first aid course teaches.',
    name: 'Name of the course',
    summary: 'In a sentence or two',
    summaryHint: 'On its card, in the list of courses.',
    texts: 'What visitors read',
    about: 'About the course',
    aboutHint: 'Leave an empty line between paragraphs.',
    learn: 'What people learn',
    audience: 'Who it is for',
    bring: 'What to bring',
    line: 'One per line.',
    filled: (count: string) => `${count} written`,
    instructor: 'Given by',
    instructorHint: 'Shown to visitors. Leave it empty to say nothing.',
    details: 'Price, places and length',
    person: 'Price per person (DT)',
    group: 'Price for a group (DT)',
    priceHint: 'Empty: visitors read “price on request”.',
    places: 'Most people at once',
    placesHint: 'A group’s price is for up to this many.',
    hours: 'Length, in hours',
    hoursHint: 'In all, over its days. Empty says nothing.',
    minAge: 'Youngest age',
    minAgeHint: 'Empty says nothing.',
    certificate: 'Certificate of attendance',
    certificateHint:
      'You print one for each person who came. It says they attended, not that they are qualified.',
    picture: 'Photo',
    teamNote: 'Note for the team',
    teamNoteHint: 'Visitors never see it.',
    published: 'Show it on the website',
    publishedHint: 'Visitors can then read it and ask for it.',
    archive: 'Stop giving it',
    archiveHint: 'It leaves the lists and the website. Its past dates stay.',
    unarchive: 'Give it again',
    save: 'Save the course',
    saved: 'Saved.',
    unsaved: 'Changes not saved yet.',
    planDate: 'Plan a date',
    problems: {
      'missing-title': 'Give the course a name.',
      'bad-places': 'Between 1 and 200 people.',
      'bad-price': 'A price in dinars, like 45 or 45.5.',
      'nothing-to-read':
        'Before visitors see it, write what it is in a sentence or two.',
    } satisfies Record<CourseProblem, string> as Record<CourseProblem, string>,
    badHours: 'A length in hours, like 3 or 3.5.',
    badAge: 'An age from 1 to 99.',
  },

  /** Planning a date, or changing one. */
  form: {
    titleNew: 'Plan a date',
    titleEdit: 'Change the date',
    titleFor: (who: string) => `A date for ${who}`,
    course: 'Course',
    kind: 'Who is it for?',
    kindHints: {
      open: 'Anyone can ask for a place on the website.',
      group: 'Only the people you add. The website doesn’t show it.',
    } satisfies Record<CourseSessionKind, string> as Record<
      CourseSessionKind,
      string
    >,
    day: 'First day',
    days: 'Days in a row',
    from: 'From',
    to: 'Until',
    capacity: 'Places',
    place: 'Where',
    instructor: 'Instructor',
    instructorHint: 'On the certificate too.',
    note: 'Note for the team',
    published: 'Show it on the website',
    offCourse: 'Its course isn’t on the website yet, so visitors won’t see it.',
    create: 'Plan it',
    save: 'Save',
    cancel: 'Cancel',
    fewer: 'Fewer',
    more: 'More',
    clash: {
      instructor: (what: string, when: string) =>
        `The same instructor already has “${what}” ${when}.`,
      place: (what: string, when: string) =>
        `“${what}” is already there ${when}.`,
    },
    past: 'This day is past.',
    problems: {
      'bad-day': 'Choose the first day.',
      'too-far': 'Choose a day in the next two years.',
      'bad-days': 'From 1 to 30 days.',
      'bad-time': 'Set both times.',
      'time-order': 'It ends before it begins.',
      'bad-places': 'Between 1 and 200 places.',
    } satisfies Record<SessionProblem, string> as Record<
      SessionProblem,
      string
    >,
  },

  /** One date's page. */
  date: {
    notFound: 'This date doesn’t exist.',
    openCourse: 'The course',
    saved: 'Date saved.',
    edit: 'Change',
    print: 'Print the list',
    cancel: 'Call it off',
    restore: 'Bring it back',
    cancelAsk: (people: string) =>
      `Call this date off? ${people} expect it. The app doesn’t tell them: you do. They go back to “Waiting for a date”.`,
    cancelYes: 'Yes, call it off',
    cancelNo: 'Keep it',
    cancelledLead: 'It was called off: visitors can’t choose it any more.',
    money: (paid: string, due: string) => `Paid: ${paid} · To collect: ${due}`,
  },

  /** Who asked. */
  folk: {
    title: 'Requests',
    none: 'Nobody yet. Requests from the website come here by themselves.',
    add: 'Add someone who called',
    statuses: {
      new: 'To answer',
      confirmed: 'Confirmed',
      declined: 'Declined',
    } satisfies Record<CourseRequestStatus, string> as Record<
      CourseRequestStatus,
      string
    >,
    who: { person: 'For themselves', group: 'A group' } satisfies Record<
      CourseAsker,
      string
    > as Record<CourseAsker, string>,
    wish: (when: string) => `Would like ${when}`,
    calledOff: (when: string) => `Was on ${when}, called off`,
    total: (amount: string) => `To pay: ${amount}`,
    noTotal: 'Price to agree',
    paid: 'Paid',
    markPaid: 'Mark as paid',
    unmarkPaid: 'Mark as not paid',
    confirm: 'Confirm',
    chooseDate: 'Give them a date',
    otherDate: 'Another date',
    chooseLead: 'Confirms them on the date you tap.',
    noDates: 'This course has no date to come.',
    makeDate: 'Plan a new date for them',
    done: (name: string, when: string) =>
      `${name} is confirmed: ${when}. Now tell them.`,
    declined: (count: string) => `Declined (${count})`,
    decline: 'Decline',
    restore: 'Bring back',
    whatsapp: 'Write on WhatsApp',
    call: 'Call',
    more: 'More',
    change: 'Change',
    visitorNote: 'Their note',
    staffNote: 'Your note',
    saveNote: 'Save the note',
    /** Sent on WhatsApp, in the visitor's language. */
    replyNew: (name: string, course: string, when: string) =>
      `Hello ${name}, thank you for asking for “${course}” on ${when}. We are looking at it and will confirm soon.`,
    replyConfirmed: (name: string, course: string, when: string, ref: string) =>
      `Hello ${name}, your place at “${course}” is confirmed: ${when}. Reference: ${ref}.`,
    replyAsk: (name: string, course: string) =>
      `Hello ${name}, thank you for asking for “${course}”. Which days would suit you?`,
  },

  /** Writing someone down, or changing what they asked. */
  guest: {
    titleNew: 'Someone who called or wrote',
    titleEdit: 'Change the request',
    who: 'Who is it for?',
    organisation: 'Company, school or association',
    name: 'Name',
    phone: 'Phone',
    phoneHint: 'Optional, but it lets you answer on WhatsApp.',
    people: 'People',
    wish: 'Day they would like',
    wishHint: 'Optional.',
    slot: 'When in the day',
    total: 'Price in all (DT)',
    totalHint: 'Follows the course’s price unless you change it.',
    note: 'Note',
    language: 'They speak',
    save: 'Add them',
    saveChange: 'Save',
    problems: {
      'missing-name': 'Write a name.',
      'missing-organisation': 'Write the group’s name.',
      'bad-people': 'Between 1 and 200 people.',
      'bad-phone': 'This phone number doesn’t look right.',
      'bad-day': 'This isn’t a day.',
    } satisfies Record<CourseGuestProblem, string> as Record<
      CourseGuestProblem,
      string
    >,
  },

  /** Who came, by name, and their certificates. */
  names: {
    title: 'Names and attendance',
    summary: (came: string, all: string) => `${came} of ${all} came`,
    count: (named: string, all: string) => `${named} of ${all} names`,
    lead: 'From the first day, say here who came.',
    none: 'Confirm a request first: its people are listed here.',
    came: 'Came',
    absent: 'Absent',
    group: (name: string) => `${name}: attendance`,
    everyone: 'Everyone came',
    add: 'Add names',
    addHint: (count: string) =>
      count === '1'
        ? '1 name missing. You can paste a list.'
        : `${count} names missing. You can paste a list.`,
    save: 'Save the names',
    tooMany: (count: string) =>
      count === '1' ? 'One name too many.' : `${count} names too many.`,
    rename: 'Correct the name',
    printShort: 'Print',
    more: (name: string) => `More for ${name}`,
    remove: 'Remove',
    give: (count: string) =>
      count === '1' ? 'Give 1 certificate' : `Give ${count} certificates`,
    giveHint: 'A number for each person who came. Then print them.',
    giveLater: 'Certificates are given from the last day on.',
    printAll: (count: string) =>
      count === '1'
        ? 'Print the certificate'
        : `Print the ${count} certificates`,
    printOne: (name: string) => `Print ${name}’s certificate`,
    number: (no: string) => `Certificate ${no}`,
    given: (count: string) =>
      count === '1' ? '1 certificate given.' : `${count} certificates given.`,
  },

  /** The attendance list, on paper. */
  sheet: {
    name: 'Name',
    group: 'Group',
    phone: 'Phone',
    signature: 'Signature',
    dayN: (n: string) => `Day ${n}`,
    instructor: (name: string) => `Instructor: ${name}`,
    printed: (when: string) => `Printed ${when}`,
    private:
      'Names and numbers of visitors: keep this sheet with the team, and destroy it when you no longer need it.',
  },

  /** On the certificate, in the person's language. */
  certificate: {
    title: 'Certificate of attendance',
    says: (park: string) => `${park} certifies that`,
    attended: 'attended the course',
    on: (day: string) => `on ${day}`,
    fromTo: (from: string, to: string) => `from ${from} to ${to}`,
    hours: (from: string, to: string) => `from ${from} to ${to}`,
    hoursEach: (from: string, to: string) => `from ${from} to ${to} each day`,
    at: (place: string) => `at ${place}`,
    instructor: 'Instructor',
    signature: 'Signature and stamp',
    given: (day: string) => `Given on ${day}`,
    number: (no: string) => `No. ${no}`,
    only: 'This certificate says that the person was present. It is not a diploma, a licence or an official qualification.',
  },

  /** What the database said no to. */
  refused: {
    'more-names-than-people':
      'There would be more names than people. Change the number of people first.',
    'has-certificates':
      'Someone in this request already has a certificate for this date.',
    'no-certificates':
      'Certificates are given from the last day of a date that was held.',
    'course-closed': 'This course or this date is no longer given.',
    'no-request': 'This request was declined in the meantime.',
  } as Readonly<Record<string, string>>,
};

export type CoursesCopy = typeof COURSES_EN;
