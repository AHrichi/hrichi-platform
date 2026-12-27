import type { HubArea, NavKey } from '../../app-areas';

/** A page, or an area's own page, that the "?" explains. */
export type HelpKey = NavKey | HubArea;

/**
 * What a page says of itself (ADR-0052). `line` is under its title: what it
 * is for, in twelve words at most. `steps` are behind the "?": how it works,
 * three short sentences that start with what to do.
 */
export interface PageHelpText {
  readonly line: string;
  readonly steps: readonly [string, string, string];
}

export interface PageHelpCopy {
  readonly label: string;
  readonly title: string;
  readonly show: string;
  /** Above the links to the videos of the page. */
  readonly watch: string;
  readonly tours: string;
  readonly close: string;
  readonly pages: Readonly<Record<HelpKey, PageHelpText>>;
}

export const PAGE_HELP_EN: PageHelpCopy = {
  label: 'Help',
  title: 'How this page works',
  show: 'Show me on the page',
  watch: 'Watch it done',
  tours: 'All the tours and videos',
  close: 'Close the help',
  pages: {
    home: {
      line: 'What needs you now, and what comes next.',
      steps: [
        'Start with “Needs you”: answer from here, or open the page.',
        'Look below for what is on today and in the next days.',
        'The building work follows, with what is left to do on it.',
      ],
    },
    visitors: {
      line: 'Bookings, films, camping, courses and the website.',
      steps: [
        'Open the calendar to see everything planned at once.',
        'Answer people in Requests, let them in at the Ticket gate.',
        'Change what they see online in Public website.',
      ],
    },
    calendar: {
      line: 'Everything planned, day by day.',
      steps: [
        'Tap a day to see what is on it.',
        'Tap an item to answer, move or change it.',
        'Press Add to put something on the day you chose.',
      ],
    },
    requests: {
      line: 'Answer the people who want to come.',
      steps: [
        'Press Confirm or Decline on each new request.',
        'Then write to them on WhatsApp: the message is ready.',
        'The other tabs have the movie tickets and the open day.',
      ],
    },
    screenings: {
      line: 'Plan a movie night and follow it to the end.',
      steps: [
        'Add the film, its time, your capacity and the licence.',
        'Open the film for its poster, its bookings and its tickets.',
        'On the night, let people in with the ticket gate.',
      ],
    },
    gate: {
      line: 'Check movie tickets and let people in.',
      steps: [
        'Open the night before the doors do: its list comes onto the phone.',
        'Scan each ticket: the screen says who may come in.',
        'It works with no signal, and sends the entries later.',
      ],
    },
    camps: {
      line: 'Plan camps, answer guests and count everyone at night.',
      steps: [
        'Plan a camp: a name, the first night, how many places.',
        'Open it to see what is left to do before it starts.',
        'Set the camping site once, in the second tab.',
      ],
    },
    courses: {
      line: 'Give courses: write them, plan dates, answer requests, print certificates.',
      steps: [
        'Write the course in “The courses”: its name, your own words, the price.',
        'Plan a date, or give one to whoever is waiting.',
        'Afterwards, open the date: say who came, then print certificates.',
      ],
    },
    website: {
      line: 'Change what visitors see on the website.',
      steps: [
        'Choose a part, then change its texts, photos or dates.',
        'Nothing shows online until you press Publish.',
        'If something is missing, “What to fix” takes you to it.',
      ],
    },
    site: {
      line: 'The building work: see it, build it, design it.',
      steps: [
        'Start with the plan: everything is placed on it.',
        'Record what is built in Elements, Palms and Tests.',
        'Draw walls, fields, houses and signs in Design.',
      ],
    },
    plan: {
      line: 'Palms, games and buildings on one map, to scale.',
      steps: [
        'Tap something to open it, or drag it to move it.',
        'Add a palm or an element by GPS or by hand.',
        'Undo and redo are under the north button.',
      ],
    },
    'park-3d': {
      line: 'The whole park standing up, from what you record.',
      steps: [
        'Turn it with one finger, zoom with two.',
        'Tap anything to open its page or correct its size.',
        'What is only planned is see-through.',
      ],
    },
    elements: {
      line: 'Platforms, spans and anchors, from plan to handover.',
      steps: [
        'Add each element once, with its kind and its palms.',
        'Move it forward as it is built, checked and handed over.',
        'A failed check closes it until it is put right.',
      ],
    },
    palms: {
      line: 'Every palm that holds something, and whether it may.',
      steps: [
        'Record its height, girth and lean, with a photo.',
        'See the pull of every cable on it.',
        'It must be signed off before anything on it opens.',
      ],
    },
    tests: {
      line: 'Concrete, cables and timber: test, note, check.',
      steps: [
        'Choose what you are testing.',
        'Follow the steps and type what you measured.',
        'The page does the sums and says when to come back.',
      ],
    },
    tasks: {
      line: 'Today’s work: who, where, and the guide to follow.',
      steps: [
        'Pick the day; “For me” shows only your tasks.',
        'Start a task, follow its guide, mark it done, or say you’re stuck.',
        'A yellow line is a clash, like one person on two tasks.',
      ],
    },
    teammates: {
      line: 'Who is where, and a nudge to anyone on the team.',
      steps: [
        'Share your place for as long as you choose; it stops by itself.',
        'Tap Nudge, or 📣 for the whole team, then what to say: their phones ring.',
        'A dashed marker is an older place: it says how old.',
      ],
    },
    diary: {
      line: 'One page a day: who worked, the weather, a note.',
      steps: [
        'The app fills in what was recorded that day.',
        'Add who worked, the weather and what happened.',
        'Open an earlier day to read it again.',
      ],
    },
    stock: {
      line: 'What came in, what went out, what is short.',
      steps: [
        'Record each delivery, and each time something is taken.',
        'Set a minimum: the list to buy fills itself.',
        'Search to find where something is kept.',
      ],
    },
    walls: {
      line: 'Design a climbing wall, its holds and its routes.',
      steps: [
        'Choose the size, then tap the grid to put holds.',
        'Give each route its colour.',
        'Check the warnings, then print the materials list.',
      ],
    },
    paintball: {
      line: 'Lay out a paintball field in 3D.',
      steps: [
        'Place walls, bunkers, towers and flags.',
        'Drag to move, and use the handles to turn.',
        'Undo stays on this phone for a week.',
      ],
    },
    houses: {
      line: 'Design a house: walls, doors, windows and roof.',
      steps: [
        'Join walls into rooms, then add doors and windows.',
        'Choose the roof.',
        'Read the checks, then print the materials list.',
      ],
    },
    signs: {
      line: 'Make the park’s signs and print them at real size.',
      steps: [
        'Choose a model, or a set of station badges.',
        'Write the text: the norms are checked as you type.',
        'Print, or save it as a PDF.',
      ],
    },
    guides: {
      line: 'How to do each job, and help to calculate.',
      steps: [
        'Type a word to find a guide in any language.',
        'Follow it one step at a time: it keeps your place.',
        'The calculators and measuring tools are below.',
      ],
    },
    guide: {
      line: 'The build in eight steps, from phone to handover.',
      steps: [
        'Do the steps in order: each opens the right page.',
        'A step ticks itself from what you record.',
        'Come back any time: the next one is marked.',
      ],
    },
    howto: {
      line: 'Short videos: the app, the website and the building work.',
      steps: [
        'Choose a part: the app and the website, or the building work.',
        'Tap a video to watch it, in your language when there is one.',
        'No signal? The videos on the app can be read instead.',
      ],
    },
    safety: {
      line: 'Safety guides and permits for risky work.',
      steps: [
        'Read a guide before the job, then approve it.',
        'Ask for a permit before hot work or work at height.',
        'Everything here opens with no signal.',
      ],
    },
    knots: {
      line: 'Knots, pulleys and gear, shown step by step.',
      steps: [
        'Choose a knot by its use or its name.',
        'Follow the pictures, then check it with the last one.',
        'Your training comes first: this is a reminder.',
      ],
    },
    library: {
      line: 'Every material and tool, and how to recognise it.',
      steps: [
        'Search by name, or answer a few questions.',
        'Open one for its use and when to throw it away.',
        'Check the datasheet of what you really buy.',
      ],
    },
    calc: {
      line: 'Cables, loads, timber and concrete: type, and read.',
      steps: [
        'Choose what to calculate.',
        'Type your numbers, or drag the drawing.',
        'Strengths and factors come from your datasheet.',
      ],
    },
    measure: {
      line: 'Measure with the phone: level, lean, height, distance.',
      steps: [
        'Calibrate the phone first, on something flat.',
        'Choose a tool and follow the screen.',
        'Use the result as a note, not as a survey.',
      ],
    },
    weather: {
      line: 'The forecast against your limits for each job.',
      steps: [
        'Choose the kind of work.',
        'Green hours are within your limits.',
        'The wind measured on site always decides.',
      ],
    },
    notifications: {
      line: 'Hear on this phone when someone books or a teammate nudges you.',
      steps: [
        'Turn them on once on each phone.',
        'Choose what to hear about, then send a test.',
        'On an iPhone, add the app to the Home Screen first.',
      ],
    },
    team: {
      line: 'Who can sign in, and what they may do.',
      steps: [
        'Add a person, and give them their one-time password.',
        'Change a role to change what they may do.',
        'Deactivate someone who leaves: their records stay.',
      ],
    },
    log: {
      line: 'Who did what, and when: the server writes it.',
      steps: [
        'Pick a person, a kind of change, or a period.',
        'Open “What changed” to see before and after.',
        'Show older to go further back.',
      ],
    },
    resources: {
      line: 'How full the server is, and how this phone is doing.',
      steps: [
        'Look for a badge that says Look soon or Act now.',
        'Biggest tables and folders show what fills the space.',
        'Check again after a big import or clean-up.',
      ],
    },
  },
};
