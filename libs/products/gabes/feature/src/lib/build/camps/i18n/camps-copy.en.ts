import type {
  CampBookingStatus,
  CampKind,
  CampPhase,
  CheckMoment,
  RollCallKind,
  SupplyPer,
  TentProblem,
} from '@ah/products/gabes/domain';
import type {
  CampSettingsProblem,
  Facility,
  PitchKind,
} from '@ah/products/gabes/domain/site';

/** The camping pages' words (ADR-0050). French and Arabic follow it. */
export const CAMPS_EN = {
  title: 'Camping',
  lead: 'Plan the camps, answer who wants to come, give out the tents, and count everyone at night.',
  tabs: { camps: 'Camps', site: 'The camping site' },
  back: 'All camps',
  add: 'Plan a camp',
  loading: 'Loading the camps…',
  retry: 'Try again',
  none: 'No camp planned yet. Plan the first one: you can change everything later.',
  coming: 'Coming',
  past: (count: string) => `Past and cancelled (${count})`,
  open: 'Open',
  kinds: {
    open: 'Open to everyone',
    group: 'One group',
  } satisfies Record<CampKind, string> as Record<CampKind, string>,
  phases: {
    coming: 'Coming',
    now: 'Now',
    past: 'Over',
  } satisfies Record<CampPhase, string> as Record<CampPhase, string>,
  cancelled: 'Cancelled',
  onSite: 'On the website',
  offSite: 'Not on the website',
  nights: (count: string) => (count === '1' ? '1 night' : `${count} nights`),
  dates: (from: string, to: string) => `${from} to ${to}`,
  people: (count: string) => (count === '1' ? '1 person' : `${count} people`),
  places: (taken: string, all: string) => `${taken} of ${all} places taken`,
  /** What to do next, on a camp's card. */
  todo: {
    title: 'To do',
    answer: (count: string) =>
      count === '1' ? '1 booking to answer' : `${count} bookings to answer`,
    over: (count: string) =>
      count === '1'
        ? '1 person more than the places'
        : `${count} people more than the places`,
    tents: (count: string) =>
      count === '1'
        ? '1 group’s tent to sort out'
        : `${count} groups’ tents to sort out`,
    packing: (count: string) =>
      count === '1'
        ? '1 thing left to pack or buy'
        : `${count} things left to pack or buy`,
    checks: (count: string) =>
      count === '1'
        ? '1 check left before the camp'
        : `${count} checks left before the camp`,
    'no-plan': 'No programme or checklist yet',
    'no-watch': 'Nobody is on the team list yet',
    nothing: 'Everything is ready for now.',
  },
  banner: {
    hidden:
      'The website doesn’t show camping yet. Fill in “The camping site”, then turn it on there.',
    hiddenAction: 'Set up the camping site',
    noActivity:
      'Camping isn’t in the website’s activities, so visitors can’t find it.',
    noActivityAction: 'Add it on the Website page',
    requests: (count: string) =>
      count === '1'
        ? '1 group asks for a night at the park.'
        : `${count} groups ask for a night at the park.`,
    requestsAction: 'Answer in Requests',
    full: (night: string, people: string, capacity: string) =>
      `${night}: ${people} people for a site that sleeps ${capacity}.`,
  },
  /** Planning a camp, or changing it. */
  form: {
    titleNew: 'Plan a camp',
    titleEdit: 'Change the camp',
    name: 'Name',
    nameHint: 'What visitors read: “A night under the palms”.',
    kind: 'Who is it for?',
    kindHints: {
      open: 'Anyone can join, on the website or by phone.',
      group: 'One school, company or family. Never on the website.',
    } satisfies Record<CampKind, string> as Record<CampKind, string>,
    startsOn: 'First night',
    nights: 'Nights',
    arrive: 'Arrival',
    leave: 'Departure',
    capacity: 'Places',
    capacityHint: (beds: string) => `Your tents sleep ${beds}.`,
    adult: 'Price per adult (DT)',
    child: 'Price per child (DT)',
    childHint: 'Empty: the same as an adult.',
    priceHint: 'For the whole stay. Empty: “ask us”.',
    story: 'What it is about',
    storyHint: 'Shown on the website. Optional.',
    poster: 'Picture',
    published: 'Show it on the website',
    publishedHint: 'Visitors can book until the camp begins.',
    save: 'Save the camp',
    create: 'Create the camp',
    cancel: 'Cancel',
    saved: 'Camp saved.',
    problems: {
      title: 'Give the camp a name.',
      day: 'Choose the first night.',
      past: 'The first night has passed.',
      nights: 'Between 1 and 14 nights.',
      time: 'Set the arrival and departure times.',
      capacity: 'Between 1 and 500 places.',
      price: 'A price in dinars, like 45 or 45.5.',
    },
  },
  edit: 'Change',
  print: 'Print the camp sheet',
  cancelCamp: 'Cancel the camp',
  cancelAsk: (people: string) =>
    `Cancel this camp? ${people} will need to be told: it doesn’t message them.`,
  cancelYes: 'Yes, cancel it',
  cancelNo: 'Keep it',
  restoreCamp: 'Bring it back',
  cancelledLead: 'This camp is cancelled. Its bookings are kept.',
  notFound: 'This camp isn’t here any more.',
  weather: {
    title: 'The nights',
    low: (degrees: string) => `down to ${degrees} °C`,
    wind: (speed: string) => `wind ${speed} km/h`,
    rain: (mm: string) => `${mm} mm of rain`,
    dry: 'dry',
    tooWindy: (limit: string) =>
      `Above your limit of ${limit} km/h: think of moving or cancelling.`,
    later: 'The forecast comes about a week before.',
    credit: 'Data from MET Norway. For planning: look at the sky on the day.',
  },
  /** Who comes. */
  folk: {
    title: 'People',
    summary: (people: string, adults: string, children: string) =>
      `${people} people: ${adults} adults, ${children} children`,
    add: 'Add someone who called',
    addTitle: 'Someone who called or wrote',
    none: 'Nobody yet. Bookings from the website come here by themselves.',
    name: 'Name',
    phone: 'Phone',
    phoneHint: 'Optional, but it lets you answer on WhatsApp.',
    adults: 'Adults',
    children: 'Children',
    ownTent: 'They bring their own tent',
    note: 'Note',
    noteHint: 'Allergies, medicines, late arrival…',
    language: 'They speak',
    save: 'Add them',
    more: 'More',
    saveChange: 'Save',
    change: 'Change',
    cancel: 'Cancel',
    statuses: {
      new: 'To answer',
      confirmed: 'Confirmed',
      cancelled: 'Cancelled',
    } satisfies Record<CampBookingStatus, string> as Record<
      CampBookingStatus,
      string
    >,
    party: (adults: string, children: string) =>
      children === '0'
        ? adults === '1'
          ? '1 adult'
          : `${adults} adults`
        : `${adults} adults, ${children} children`,
    ownTentTag: 'Own tent',
    total: (amount: string) => `To pay: ${amount}`,
    noTotal: 'Price to agree',
    paid: 'Paid',
    markPaid: 'Mark as paid',
    unmarkPaid: 'Not paid after all',
    confirm: 'Confirm',
    decline: 'Cancel the booking',
    restore: 'Bring back',
    whatsapp: 'Answer on WhatsApp',
    call: 'Call',
    visitorNote: 'Their note',
    staffNote: 'Your note',
    saveNote: 'Save the note',
    money: (paid: string, due: string) => `Paid: ${paid} · To collect: ${due}`,
    extras: 'To prepare for them',
    problems: {
      name: 'Write a name.',
      phone: 'This phone number doesn’t look right.',
      people: 'At least one person.',
    },
    /** Sent on WhatsApp, in the visitor's language. */
    replyConfirmed: (
      name: string,
      camp: string,
      day: string,
      time: string,
      ref: string,
    ) =>
      `Hello ${name}, your place at “${camp}” is confirmed. We expect you on ${day} at ${time}. Reference: ${ref}. Do you have any allergies or medicines we should know about?`,
    replyNew: (name: string, camp: string, day: string) =>
      `Hello ${name}, thank you for booking “${camp}” on ${day}. We are looking at it and will confirm soon.`,
    bring: 'Please bring:',
  },
  /** Which tent. */
  tents: {
    title: 'Tents',
    summary: (placed: string, all: string) =>
      `${placed} of ${all} groups placed`,
    none: 'No tents set up yet. Add them once in “The camping site”.',
    setUp: 'Set up the tents',
    placeAll: 'Place everyone',
    placed: (count: string) =>
      count === '1' ? '1 group placed.' : `${count} groups placed.`,
    left: (names: string) => `No free tent fits: ${names}.`,
    choose: (name: string) => `Tents for ${name}`,
    clear: 'Take back',
    sleeps: (count: string) => `sleeps ${count}`,
    free: 'Free',
    problems: {
      'no-tent': 'No tent yet',
      'too-small': 'Not enough beds',
      shared: 'Also given to another group',
      out: 'This tent is out of use',
      'other-camp': 'Another camp has it those nights',
      'wrong-kind': 'Own tents go on their own places',
      gone: 'This tent is no longer on the list',
    } satisfies Record<TentProblem, string> as Record<TentProblem, string>,
    kinds: {
      tent: 'Park’s tent',
      own: 'Place for own tent',
      cabin: 'Cabin',
    } satisfies Record<PitchKind, string> as Record<PitchKind, string>,
  },
  /** The programme, what to bring, who does what, the checks. */
  plan: {
    ready: 'Start from a ready-made plan',
    readyHint:
      'Fills in the programme, the packing list, the team and the checks. Change every line you like.',
    copy: 'Copy another camp’s plan',
    copyFrom: 'Copy from',
    filled: 'Plan filled in.',
    addLine: 'Add a line',
    editLine: (what: string) => `Change “${what}”`,
    removeLine: 'Remove',
    done: 'Done',
    day: 'Day',
    dayN: (n: string, date: string) => `Day ${n} · ${date}`,
    saving: 'Saving…',
    saved: 'Saved',
    unsaved: 'Not saved yet: no connection.',
    programme: {
      title: 'Programme',
      summary: (count: string) => `${count} steps`,
      none: 'Nothing planned yet.',
      at: 'Time',
      what: 'What',
      who: 'Who',
      new: 'New step',
    },
    supplies: {
      title: 'Packing and shopping',
      summary: (done: string, all: string) => `${done} of ${all} ready`,
      none: 'Nothing on the list yet.',
      kit: 'To pack',
      food: 'To buy',
      count: (people: string, nights: string, tents: string) =>
        `Counted for ${people} people, ${nights} nights, ${tents} tents. It follows the bookings.`,
      name: 'What',
      each: 'How many',
      per: 'For each',
      unit: 'Unit',
      unitHint: 'kg, L… or empty',
      list: 'List',
      new: 'New item',
      pers: {
        camp: 'the whole camp',
        person: 'person',
        tent: 'tent',
        night: 'night',
        'person-night': 'person and night',
        'ten-people': '10 people',
      } satisfies Record<SupplyPer, string> as Record<SupplyPer, string>,
      rule: (each: string, per: string) => `${each} for each ${per}`,
      once: 'for the whole camp',
    },
    team: {
      title: 'Team',
      summary: (named: string, all: string) => `${named} of ${all} filled`,
      none: 'Nobody on duty yet.',
      task: 'Job',
      who: 'Who',
      nobody: 'Nobody yet',
      from: 'From',
      to: 'To',
      new: 'New job',
    },
    checks: {
      title: 'Checks',
      summary: (done: string, all: string) => `${done} of ${all} done`,
      none: 'No checks yet.',
      moments: {
        before: 'Before they arrive',
        evening: 'Every evening',
        morning: 'Every morning',
        after: 'After they leave',
      } satisfies Record<CheckMoment, string> as Record<CheckMoment, string>,
      text: 'What to check',
      when: 'When',
      doneBy: (who: string, when: string) => `${who}, ${when}`,
      again: 'Start again for tonight',
      new: 'New check',
    },
  },
  /** Who is there now. */
  roll: {
    title: 'Roll call',
    summary: (last: string) => `Last: ${last}`,
    never: 'Not done yet',
    lead: 'Count each group. Whoever isn’t counted is missing.',
    none: 'Nobody is confirmed yet.',
    kinds: {
      arrival: 'Arrival',
      evening: 'Evening',
      morning: 'Morning',
      departure: 'Departure',
    } satisfies Record<RollCallKind, string> as Record<RollCallKind, string>,
    all: 'Everyone is here',
    clear: 'Start from zero',
    here: (present: string, expected: string) =>
      `${present} of ${expected} here`,
    missing: (names: string) => `Missing: ${names}`,
    save: 'Save the roll call',
    saveMissing: (count: string) =>
      count === '1'
        ? 'Save with 1 person missing'
        : `Save with ${count} people missing`,
    saved: 'Roll call saved.',
    note: 'Note',
    noteHint: 'Who is late, who went home early…',
    done: 'Done so far',
    line: (kind: string, when: string, who: string) =>
      `${kind}, ${when}, by ${who}`,
    fewer: 'One fewer',
    more: 'One more',
  },
  /** The sheet to print. */
  sheet: {
    people: 'Who comes',
    group: 'Group',
    count: 'People',
    tents: 'Tents',
    phone: 'Phone',
    notes: 'Notes',
    evening: 'Evening',
    morning: 'Morning',
    printed: (when: string) => `Printed ${when}`,
    private:
      'Names and numbers of visitors: keep this sheet with the team and destroy it after the camp.',
  },
  /** The camping site's settings. */
  site: {
    priceUnset: 'No price yet: "ask us" on the website.',
    facilitiesNone: 'Nothing chosen yet.',
    textsMissing: (langs: string) => `Missing in ${langs}.`,
    textsReady: 'Written in the three languages.',
    langs: { ar: 'Arabic', fr: 'French', en: 'English' },
    lead: 'Set this once. New camps start from it, and the website shows it when you turn it on.',
    published: 'Show camping on the website',
    publishedHint:
      'The camping page then shows the open camps, what is included, what to bring and the rules.',
    save: 'Save the settings',
    saved: 'Settings saved.',
    unsaved: 'Changes not saved yet.',
    basics: 'Size and hours',
    capacity: 'People the site can sleep',
    capacityHint: 'In one night, all camps together.',
    arrive: 'Arrival from',
    leave: 'Departure by',
    quiet: 'Quiet hours',
    quietFrom: 'From',
    quietTo: 'Until',
    prices: 'Prices and ages',
    adult: 'Adult, per night (DT)',
    child: 'Child, per night (DT)',
    priceHint: 'A new camp starts from this price times its nights.',
    childUnder: 'Children are under',
    years: 'years',
    childHint: 'They pay the child’s price and come with an adult.',
    wind: 'Wind limit for tents (km/h)',
    windHint:
      'The camp’s page warns above it. Take it from your tents’ maker, or your own rule.',
    pitches: 'Tents and places',
    pitchesSummary: (count: string, beds: string) =>
      `${count}, sleeping ${beds}`,
    pitchesNone: 'None yet. Add several at once below.',
    pitchName: 'Name',
    pitchKind: 'Kind',
    pitchSleeps: 'Sleeps',
    pitchOut: 'Out of use',
    pitchRemove: (name: string) => `Remove ${name}`,
    addSeveral: 'Add several',
    howMany: 'How many',
    letter: 'Names start with',
    addPitches: (count: string) => (count === '1' ? 'Add 1' : `Add ${count}`),
    kinds: {
      tent: 'The park’s tent',
      own: 'Place for a visitor’s tent',
      cabin: 'Cabin',
    } satisfies Record<PitchKind, string> as Record<PitchKind, string>,
    extras: 'Extras to add to a stay',
    extrasHint:
      'A sleeping bag, a mattress, breakfast… Visitors choose how many.',
    extrasNone: 'None yet.',
    extraName: 'Name',
    extraPrice: 'Price each (DT)',
    extraAdd: 'Add an extra',
    extraRemove: 'Remove this extra',
    facilities: 'What the site has',
    facility: {
      toilets: 'Toilets',
      showers: 'Showers',
      water: 'Drinking water',
      electricity: 'Electricity',
      fire: 'Place for a fire',
      kitchen: 'Kitchen',
      lights: 'Lights at night',
      parking: 'Parking',
      prayer: 'Prayer room',
      'first-aid': 'First aid',
    } satisfies Record<Facility, string> as Record<Facility, string>,
    texts: 'What visitors read',
    textsHint: 'One line per item.',
    included: 'What is included',
    bring: 'What to bring',
    rules: 'The camp’s rules',
    problems: {
      'bad-capacity': 'How many people the site can sleep: between 1 and 500.',
      'bad-time': 'Set the four times.',
      'pitch-name': 'A tent has no name.',
      'pitch-twice': 'Two tents have the same name.',
      'extra-name': 'An extra has no name.',
      'sleeps-less':
        'The tents sleep fewer people than the site’s number: check one of them.',
    } satisfies Record<CampSettingsProblem, string> as Record<
      CampSettingsProblem,
      string
    >,
    badPrice: 'A price in dinars, like 45 or 45.5.',
  },
  /** On the Requests page: a group that asked for a night. */
  request: {
    nights: (count: string) =>
      count === '1' ? 'Asks for 1 night' : `Asks for ${count} nights`,
    make: 'Make their camp',
    makeHint: 'Confirms the request and opens a camp with this group in it.',
    open: 'Open their camp',
  },
};

export type CampsCopy = typeof CAMPS_EN;
