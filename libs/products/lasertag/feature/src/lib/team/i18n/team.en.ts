import type { GearStatus } from '@ah/products/lasertag/domain';
import type { PartId, WireUse } from '@ah/products/lasertag/domain/gear';
import { ARENA_EN } from './arena.en';
import { EVENTS_EN } from './events.en';
import { LAUNCH_EN } from './launch.en';
import { WAY_EN } from './way.en';

/** The team pages' words in English; every language is laid over these. */
export const TEAM_EN = {
  app: {
    part: 'Team',
    players: 'Open the players’ app',
  },
  areas: {
    label: 'Team areas',
    today: 'Today',
    counter: 'Counter',
    arena: 'Arena',
    workshop: 'Workshop',
    guides: 'Guides',
    venue: 'Venue',
    all: 'All pages',
  },
  /** Opens the list of every page, guide and word. */
  find: 'What do you want to do?',
  help: {
    open: 'How this page works',
    close: 'Close',
    show: 'Show me on the page',
    back: (area: string) => `Back to ${area}`,
  },
  /** One line of twelve words at most, then three steps behind the “?”. */
  pages: {
    today: {
      title: 'Today',
      line: 'What needs you now, first things first.',
      steps: [
        'Start at the top: each card says what waits and opens the page for it.',
        'Before the first game, follow the guide “Open the venue”.',
        'At the bottom, the next step of the whole project.',
      ],
    },
    way: {
      title: 'From start to finish',
      line: 'Every step, from one kit on a table to a company.',
      steps: [
        'The circles are seven stages. The first card says what to do next.',
        'Tick a step when it is done. Some, the app sees and ticks itself.',
        'Choose “Gear” or “Papers” to read only those steps, start to finish.',
      ],
    },
    counter: {
      title: 'Counter',
      line: 'Check players in, run the match, give the gear back.',
      steps: [
        'Open a session, then check each player in with their badge and a vest.',
        'Choose the mode and who plays the shots, then start the match.',
        'When it ends the scores are saved; release each vest.',
      ],
    },
    arena: {
      title: 'Arena',
      line: 'Draw the arena, try it, then see what to buy.',
      steps: [
        'Start from a ready-made arena, or draw your own.',
        'Try it in the simulator before you buy anything.',
        'Then the light, the materials and a theme.',
      ],
    },
    'arena-plan': {
      title: 'Draw the arena',
      line: 'Put walls, cover and ways out on the floor.',
      steps: [
        'Choose a tool, then tap the floor. Drag a thing to move it.',
        'The checks follow at once: look at the red ones first.',
        'Save it. A manager can then set the arena up like this.',
      ],
    },
    'arena-simulator': {
      title: 'Game simulator',
      line: 'See how teams move and where they hide, before you build.',
      steps: [
        'Choose the arena, the two teams and the light.',
        'Watch one game from above, as fast as you like.',
        'Play twenty at once to learn if a side is better.',
      ],
    },
    'arena-light': {
      title: 'Sun and shade',
      line: 'How far a shot counts by day, and how to help.',
      steps: [
        'Type how far your gear counts at night.',
        'The table shows what is left under each cover.',
        'Try the ways in order: the cheapest are first.',
      ],
    },
    'arena-materials': {
      title: 'What to buy',
      line: 'Quantities, weights against the wind, and time to set it up.',
      steps: [
        'The list follows your drawing.',
        'Type the prices you found: they stay on this device.',
        'Copy the list for the shop.',
      ],
    },
    'arena-themes': {
      title: 'Themes',
      line: 'Dress the arena and the app for a special evening.',
      steps: [
        'Choose a theme and see how to dress the arena cheaply.',
        'Open the arena drawn for it.',
        'A manager can put the theme on the players’ app.',
      ],
    },
    workshop: {
      title: 'Workshop',
      line: 'How the gear works, how to build it, how to test it.',
      steps: [
        'Begin with “One shot” to see how a hit reaches the app.',
        'Then the parts, the wiring and the printed shell.',
        'When a kit is built, connect it on “Gear test”.',
      ],
    },
    shot: {
      title: 'One shot, step by step',
      line: 'Follow a shot from the trigger to the score.',
      steps: [
        'Choose who fires and with what: the flashes change with it.',
        'Press Fire and watch the shot travel.',
        'Damage a flash to see why a bad shot never counts.',
      ],
    },
    parts: {
      title: 'Parts and cost',
      line: 'What to buy for a number of kits, at your prices.',
      steps: [
        'Say how many kits you want: the quantities follow.',
        'Type the price you found for one piece. It stays on this device.',
        'Copy the list for the shop.',
      ],
    },
    wiring: {
      title: 'Wiring',
      line: 'Which wire goes to which pin of the board.',
      steps: [
        'Choose the device you are building.',
        'Tap a wire to see where it goes and why.',
        'Check with a multimeter before you put the battery in.',
      ],
    },
    shell: {
      title: '3D studio',
      line: 'Shape the printed shell, then take it to Blender with Claude.',
      steps: [
        'Change the sizes: the shell and its checks follow at once.',
        'Save the parts for the printer, or the file for Blender.',
        'Open the model Blender gives back to look at it here.',
      ],
    },
    test: {
      title: 'Gear test',
      line: 'Connect the gateway, see every kit, measure the range.',
      steps: [
        'Plug the gateway into this computer and press Connect.',
        'Every kit that is on appears. Press Test: it lights up and buzzes.',
        'For the range, fire at a vest from a known distance and count.',
      ],
    },
    guides: {
      title: 'Guides',
      line: 'Do any task step by step, even the first time.',
      steps: [
        'Choose what you have to do.',
        'Tick what you need, then follow one step at a time.',
        'You can leave and come back: the guide remembers your step.',
      ],
    },
    words: {
      title: 'Words we use',
      line: 'Every special word of the app, in plain language.',
      steps: [
        'Find the word in its group, or search for it from “All pages”.',
        'Read what it means, in one or two short sentences.',
        'Open the page beside it to see the real thing.',
      ],
    },
    venue: {
      title: 'Venue',
      line: 'Hours, prices, arena, kits and team, in one place.',
      steps: [
        'The opening list says what is left before the first day.',
        'Open a section, change it, save it.',
        'Players see new hours and prices as soon as you save.',
      ],
    },
    events: {
      title: 'Events',
      line: 'Plan an evening, announce it, and tell the people who come.',
      steps: [
        'Write a draft first: only the team sees it.',
        'Announce it: people who follow you hear about it.',
        'On the day, send a message to everyone who is coming.',
      ],
    },
    launch: {
      title: 'What the app shows',
      line: 'Open the players’ app one thing at a time.',
      steps: [
        'Start with two games and their numbers.',
        'When people know what they have, open the next step.',
        'You can close a step again: nothing is lost.',
      ],
    },
    project: {
      title: 'Our project',
      line: 'What it is, how we go about it, and why.',
      steps: [
        'Read “In short” first: it is enough to explain the project.',
        'See where we are, and what nobody has tried yet.',
        'Managers can keep private notes here, like money and agreements.',
      ],
    },
    app: {
      title: 'How the app runs',
      line: 'Where it lives, what it costs, its limits, and why.',
      steps: [
        'Look at the numbers: they say how full the free plans are.',
        'Press a part to read its limit and why it is there.',
        'If something breaks, the last section says what to do.',
      ],
    },
  },
  arena: ARENA_EN,
  way: WAY_EN,
  launch: LAUNCH_EN,
  events: EVENTS_EN,
  gate: {
    signedOut: 'This page needs an account of the venue’s team.',
    steps: [
      'Sign in with your badge. No badge yet? Create one, it takes a minute.',
      'The first manager types the set-up code. Everyone after that is added by a manager.',
    ],
    demo: 'Try it in the demo',
    free: 'The Arena, the Workshop and the Guides are open to everyone:',
  },
  today: {
    now: 'Now',
    playing: (players: string, places: string) =>
      `A session is open: ${players} of ${places} players.`,
    noSession: 'No session is open.',
    toCounter: 'Go to the counter',
    openSession: 'Open a session',
    bookings: 'Bookings today',
    noBookings: 'No booking today.',
    booking: (time: string, people: string) => `${time} · ${people} people`,
    private: 'private',
    gear: 'Gear',
    gearReady: (ready: string, all: string) => `${ready} of ${all} kits ready`,
    noKits: 'No kit is built yet.',
    /** In place of "Open a session". */
    noneReady:
      'No kit is ready, so there is nothing to hand out. Say on the Venue page which kits work.',
    waiting: 'Not ready:',
    toKits: 'See the kits',
    toEvent: 'Open the event',
    guides: 'Guides for today',
  },
  workshop: {
    path: 'The way of a shot',
    pathSteps: [
      'Blaster',
      'Vest',
      'Gateway',
      'Counter’s computer',
      'Phones and TV',
    ],
    pathLinks: ['infrared light', 'radio', 'USB cable', 'internet'],
    pathNote:
      'The light says who fired. The vest hears it and tells the gateway by radio. The app decides if it counts.',
    honest:
      'No real kit has been built yet. The programs compile and the app is tested with pretend gear; range and battery life need a first kit on a table.',
    cards: {
      shot: 'See how a hit reaches the score.',
      parts: 'The shopping list, with your prices.',
      wiring: 'The board, its pins and every wire.',
      shell: 'Shape the shell in 3D, with Blender and Claude.',
      test: 'Connect real or pretend gear.',
    },
    build: 'Build a kit, step by step',
  },
  shot: {
    unit: 'Kit number',
    weapon: 'Weapon',
    fire: 'Fire',
    flashes: 'The flashes',
    flashesNote:
      'One long flash to say “listen”, then 16 flashes: short is 0, long is 1. Tap one to damage it.',
    flash: (n: string, bit: string) => `Flash ${n}: ${bit}`,
    fields: {
      unit: 'Kit',
      weapon: 'Weapon',
      seq: 'Shot number',
      check: 'Check',
    },
    good: (unit: string, weapon: string) =>
      `The vest reads: kit ${unit}, ${weapon}. It counts.`,
    bad: 'The check doesn’t match: the vest ignores this shot.',
    repair: 'Repair the flashes',
    journey: 'The journey',
    stages: [
      {
        name: 'Trigger',
        text: 'The blaster checks with the app’s last order: match on, player in the game, shots left.',
      },
      {
        name: 'Light',
        text: 'The LED sends 17 invisible flashes in about 25 thousandths of a second. The lens keeps them in a narrow beam.',
      },
      {
        name: 'Sensor',
        text: 'A sensor on the vest only hears light blinking 38,000 times a second, so sunlight and lamps don’t score.',
      },
      {
        name: 'Check',
        text: 'The vest checks the four last flashes. One damaged flash and the shot is dropped.',
      },
      {
        name: 'Radio',
        text: 'The vest sends “kit 5 hit by kit 7, in front” three times, in case one is lost.',
      },
      {
        name: 'Gateway',
        text: 'The board at the counter passes it on to the computer as one line of text.',
      },
      {
        name: 'Referee',
        text: 'The app decides: friendly fire is off, one shot counts once, and a player who is out can’t hit.',
      },
      {
        name: 'Answer',
        text: 'If the player is out, the app tells their vest and blaster. The score moves on every screen.',
      },
    ],
    line: 'The line on the USB cable',
  },
  devices: {
    label: 'Device',
    blaster: 'Blaster',
    vest: 'Vest',
    gateway: 'Gateway',
  },
  parts: {
    kits: 'Kits (one blaster and one vest)',
    each: 'Price of one',
    total: 'Total',
    perKit: 'For one kit',
    missing: (n: string) => `${n} without a price: not counted.`,
    qty: (n: string) => `× ${n}`,
    copy: 'Copy the list',
    copied: 'Copied.',
    private: 'Your prices stay on this device.',
    fits: (devices: string) => `Goes in: ${devices}`,
    names: {
      board: ['Board', 'The small computer in each device, with its radio.'],
      'ir-led': ['Infrared LED', 'Makes the invisible light of the shot.'],
      'led-resistor': [
        'LED resistor',
        'Keeps the LED’s current under its limit.',
      ],
      mosfet: ['Transistor', 'Switches what a pin is too weak to feed.'],
      'gate-resistor': [
        'Transistor resistors',
        'Keep it off while the board starts.',
      ],
      lens: ['Lens', 'Turns the light into a narrow beam.'],
      receiver: ['Infrared sensor', 'Hears the shot. Seven on each vest.'],
      'filter-resistor': [
        'Filter resistor',
        'With the capacitor, calms the sensors’ power.',
      ],
      'filter-capacitor': ['Filter capacitor', 'Sits close to the sensors.'],
      trigger: ['Trigger switch', 'The click under the finger.'],
      reload: ['Reload button', 'Fills the shots again.'],
      buzzer: ['Buzzer', 'The sounds.'],
      motor: ['Vibration motor', 'You feel the shot, or the hit.'],
      diode: ['Diode', 'Protects the transistor from the motor and buzzer.'],
      pixels: ['Colour lights', 'Show the team, and who is out.'],
      battery: ['Battery', 'Protected cell only. Buy from a known maker.'],
      charger: [
        'Charger and 5 V board',
        'Charges by USB-C. Choose one that stays on at low current.',
      ],
      divider: ['Battery-reading resistors', 'Halve the voltage for the pin.'],
      switch: ['Power switch', 'Cuts the battery off.'],
      'usb-cable': ['USB cable', 'Must carry data, not only power.'],
      shell: ['Printed shell', 'About a fifth of a 1 kg spool.'],
      'vest-fabric': ['Bib', 'Holds the sensors and the box.'],
    } satisfies Record<PartId, readonly [string, string]>,
  },
  wiring: {
    board: 'Board',
    pin: (pin: string) => `Pin ${pin}`,
    choose: 'Tap a wire to read about it.',
    list: 'All the wires',
    gateway:
      'The gateway is a bare board on a USB cable. Nothing to solder: load its program and plug it in.',
    draft:
      'A first design: nobody has built it yet. Build one kit, measure, then build the others.',
    current: 'The LED’s current',
    currentNote: (ma: string) =>
      `About ${ma} mA at this battery voltage. The LED’s limit is 200 mA in short flashes.`,
    volts: 'Battery voltage',
    uses: {
      power: ['5 V from the charger board', 'Feeds the board and the lights.'],
      ground: [
        'Ground',
        'Every part’s minus meets here. The most common mistake is a part without it.',
      ],
      'sensor-power': [
        'Sensors’ power',
        '3.3 V, never 5 V: the sensors’ outputs go straight into the board. 100 Ω in the wire and 4.7 µF to ground, close to each group.',
      ],
      'ir-led': [
        'Infrared LED',
        'Pin → 100 Ω → transistor’s gate, with 100 kΩ from the gate to ground. Battery plus → 15 Ω → LED → transistor → ground.',
      ],
      trigger: ['Trigger', 'Switch between the pin and ground.'],
      reload: ['Reload button', 'Button between the pin and ground.'],
      buzzer: [
        'Buzzer',
        'Through a transistor, with a diode across the buzzer, stripe towards plus.',
      ],
      motor: [
        'Vibration motor',
        'Through a transistor, fed from the battery, with a diode across the motor, stripe towards plus.',
      ],
      pixels: ['Colour lights', 'To the first light’s DIN. They run on 5 V.'],
      'battery-sense': [
        'Battery reading',
        'Two 100 kΩ resistors in a row from battery plus to ground; the pin goes between them.',
      ],
      'receiver-head': [
        'Head sensor',
        'Its OUT leg. A hit here takes more health.',
      ],
      'receiver-front': [
        'Front sensors',
        'Two sensors, their OUT legs joined.',
      ],
      'receiver-back': ['Back sensors', 'Two sensors, their OUT legs joined.'],
      'receiver-shoulder': [
        'Shoulder sensors',
        'One on each shoulder, their OUT legs joined.',
      ],
    } satisfies Record<WireUse, readonly [string, string]>,
    colors: {
      red: 'red',
      black: 'black',
      yellow: 'yellow',
      green: 'green',
      blue: 'blue',
      orange: 'orange',
      purple: 'purple',
      white: 'white',
    },
  },
  shell: {
    view: 'The shell in 3D. Drag to turn it, pinch or scroll to zoom.',
    picture: (length: string, height: string, thickness: string) =>
      `The shell of the blaster: ${length} mm long, ${height} mm high, ${thickness} mm thick.`,
    pictureModel: 'Your own model, opened from a file.',
    noView:
      'This device can’t show the 3D view. The sizes and files still work.',
    spread: 'Open it up',
    sizes: 'Sizes',
    color: 'Colour',
    colors: {
      yellow: 'Yellow',
      orange: 'Orange',
      pink: 'Pink',
      cyan: 'Cyan',
      lime: 'Lime',
    },
    colorNote:
      'Bright colours only, and a toy’s shape: it must never be taken for a real weapon.',
    fields: {
      lengthMm: 'Length',
      heightMm: 'Height of the case',
      thicknessMm: 'Thickness',
      wallMm: 'Wall',
      cornerMm: 'Corner rounding',
      loopMm: 'Hand loop',
      gripMm: 'Grip',
      fingerMm: 'Room for fingers',
      lensMm: 'Lens width',
      focalMm: 'Lens focal length',
    },
    more: 'More sizes',
    reset: 'Back to the starting sizes',
    checks: 'Checks',
    checksGood: 'All good: it fits, it prints, it looks like a toy.',
    checksBad: (n: string) => `${n} to fix before printing`,
    check: {
      'toy-shape': 'Tall for its length, like a toy',
      'battery-fits': 'The battery fits behind the lens',
      'board-fits': 'The board fits above the battery',
      'lens-fits': 'The lens tube fits',
      'hand-fits': 'A hand goes through the loop',
      wall: 'The wall is thick enough',
      corner: 'The corners are round enough',
      bed: 'It fits on a 220 mm printer',
    },
    is: (is: string, must: string) => `${is} mm, at least ${must}`,
    isMost: (is: string, must: string) => `${is} mm, at most ${must}`,
    weight: (g: string) => `About ${g} g of plastic`,
    beam: (at: string, width: string) =>
      `At ${at} m the light is about ${width} m wide: a first guess, to measure.`,
    print: 'Save for the printer',
    printNote: 'One STL file per part, lying flat, in millimetres.',
    parts: {
      left: 'Left half',
      right: 'Right half',
      'lens-tube': 'Lens tube',
      'led-cap': 'LED cap',
      trigger: 'Trigger',
      'sensor-cup': 'Vest sensor cup (print 7)',
    },
    blender: 'Blender and Claude',
    blenderLead:
      'Take these sizes to Blender, tell Claude in your words what to change, and bring the model back.',
    saveFile: 'Save the shell file',
    saveScript: 'Save the Blender script',
    prompt: 'What to tell Claude',
    promptText: (sizes: string) =>
      `I am designing the plastic shell of a laser tag blaster in Blender. The scene has a collection named "BARQ shell" with the parts left, right, lens-tube, led-cap, trigger and sensor-cup, in millimetres (${sizes}).

Please look at the scene first and tell me what you see. Then help me change it with me, one small step at a time, and show me a picture after each.

Keep these rules:
- It is a toy: round, bright, like a game controller. Never the shape or colour of a real weapon.
- Walls at least 2 mm. Each part stays one closed body that prints flat, without supports.
- Keep free inside: a 78 x 22 x 22 mm battery behind the lens tube and a 72 x 14 x 30 mm board above it.
- Don't move the lens tube, the trigger slot or the four screw posts.

My first idea: `,
    copyPrompt: 'Copy',
    copied: 'Copied.',
    guide: 'Set it up, step by step',
    open: 'Open a model from Blender',
    openNote: 'A .glb file. It is shown here and sent nowhere.',
    openBad: 'This file couldn’t be opened. Export it from Blender as GLB.',
    openChoose: 'Choose a file',
    openLoading: 'Opening…',
    showing: (name: string) => `Showing ${name}`,
    backToShell: 'Show my sizes again',
    saved: 'Saved.',
  },
  test: {
    connect: 'Connect the gateway',
    pretend: 'Use pretend gear',
    disconnect: 'Disconnect',
    noSerial:
      'This browser can’t reach USB. Use Chrome or Edge on a computer, or try the pretend gear.',
    state: {
      off: 'Not connected',
      connecting: 'Connecting…',
      on: 'Connected',
      lost: 'The cable came out, or the gateway stopped.',
    },
    pretendOn: 'Pretend gear: nothing is plugged in.',
    waiting: 'Connected, but the gateway hasn’t said anything yet.',
    failed:
      'The gateway couldn’t be opened. Is it used by another tab or program?',
    units: 'Kits that are on',
    noUnits: 'No kit yet. Switch one on.',
    battery: (percent: string) => `${percent} % battery`,
    quiet: 'silent',
    test: 'Test',
    testOf: (what: string) => `Test ${what}`,
    range: 'Measure the range',
    rangeLead:
      'Hang a vest on a chair, stand at a known distance, fire twenty times. The blaster and the vest need two different numbers: a vest ignores its own blaster.',
    shooter: 'Blaster number',
    target: 'Vest number',
    distance: 'Distance',
    start: 'Start counting',
    stop: 'Stop',
    count: (hits: string, shots: string) => `${hits} hits of ${shots} shots`,
    keep: 'Keep this result',
    kept: 'Results on this device',
    row: (m: string, percent: string, shots: string) =>
      `${m} m: ${percent} % of ${shots} shots`,
    clear: 'Delete the results',
    lines: 'What the gateway says',
  },
  link: {
    source: 'Who plays the shots?',
    simulator: 'Computer',
    gear: 'Real gear',
    pretend: 'Pretend gear',
    simulatorHint: 'The computer plays for everyone, to try the app.',
    gearHint: 'Blasters and vests play. The app referees and keeps the score.',
    pretendHint:
      'Made-up blasters and vests send the same messages as real ones.',
    needGateway: 'The gateway isn’t connected.',
    toTest: 'Connect it on “Gear test”',
    needTwo: 'Real gear needs at least two checked-in players.',
    silent: (kits: string) => `These kits don’t answer: ${kits}`,
    stop: 'End the match now',
    noMap: 'Real gear doesn’t know where players are, so there is no map.',
  },
  guides: {
    kinds: {
      run: 'Run the venue',
      arena: 'Build the arena',
      build: 'Build the gear',
      care: 'Look after the gear',
    },
    steps: (n: string) => `${n} steps`,
    resume: (n: string) => `Go on at step ${n}`,
    draft: 'A draft until you approve it.',
    ready: 'Before you start',
    never: 'Never',
    start: 'Start',
    next: 'Next',
    back: 'Back',
    step: (n: string, all: string) => `Step ${n} of ${all}`,
    check: 'Check before you finish',
    finish: 'All checked',
    done: 'Done',
    doneText: 'Well done. The guide is ready for the next time.',
    again: 'Start again',
    all: 'All the guides',
    page: 'Open the page for it',
    missing: 'This guide doesn’t exist.',
  },
  venue: {
    cards: {
      events: 'Demo evenings, open evenings and tournaments, and their news.',
      launch: 'Choose what players find in the app, one step at a time.',
      project: 'The report: what we do, in which order, and why.',
      app: 'Where the app lives, what it costs and its limits.',
    },
    opening: 'Before opening day',
    openingSum: (done: string, all: string) => `${done} of ${all} done`,
    calendarSum: (days: string, open: string) =>
      `${days} days a week, ${open} TND a person`,
    unsaved: 'Changed, not saved yet',
    unmeasured: 'Not measured yet',
    toArena: 'Draw or change the arena',
    kitsSum: (ready: string, all: string) => `${ready} of ${all} ready`,
    kitsNone: 'None built yet',
    teamSum: (n: string) => (n === '1' ? 'Only you so far' : `${n} people`),
    openingNote:
      'The two law lines come from our own reading. A lawyer must confirm them before you open.',
    seen: 'The app sees this by itself.',
    yes: 'Done.',
    notYet: 'Not yet.',
    doneOn: (day: string) => `Done on ${day}`,
    managersOnly: 'Only a manager can change this page.',
    checks: {
      'minors-law': [
        'Players under 18: consent settled with a lawyer',
        'Law 2004-63 asks for the guardian’s consent, and possibly a judge’s, for minors’ data. The app only covers children under 13 for now.',
      ],
      'toy-law': [
        'Toy blasters: written answer from the authorities',
        'Toy weapons may be banned. Get a written position before you build or import.',
      ],
      insurance: ['Insurance signed', 'For players, staff and gear.'],
      'fire-safety': [
        'Fire safety checked',
        'Exits, lights, extinguishers, number of people.',
      ],
      map: ['Arena measured', 'Its width and length, below.'],
      calendar: ['Hours and prices set', 'They are examples until you save.'],
      kits: ['At least two kits ready', 'A match needs two players.'],
      team: ['At least two people in the team', 'Someone always watches.'],
      'gear-test': [
        'Every kit tested where you play',
        'Lights, sound, range from the far corners.',
      ],
      rehearsal: [
        'A full rehearsal with friends',
        'From the door to the scores, twice.',
      ],
    },
    calendar: 'Hours and prices',
    calendarExample: 'These are examples. Save your own.',
    days: [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ],
    openOn: (day: string) => `${day}: open`,
    closed: 'Closed',
    from: 'From',
    to: 'To',
    fromOf: (day: string) => `${day}, from`,
    toOf: (day: string) => `${day}, to`,
    slot: 'Length of a slot',
    minutes: (n: string) => `${n} min`,
    capacity: 'Places in a slot',
    privateMin: 'People needed for a private slot',
    cancelHours: 'Free to cancel until (hours before)',
    prices: 'Prices per person, in TND',
    priceOpen: 'Open slot',
    pricePrivate: 'Private slot',
    extras: 'Extras per person, on top, in TND',
    outside: (n: string) =>
      `Saved. ${n} bookings are now outside the hours: call these people.`,
    map: 'Arena',
    width: 'Width',
    length: 'Length',
    metres: 'm',
    kits: 'Kits',
    kit: (n: string) => `Kit ${n}`,
    status: {
      planned: 'Not built yet',
      ready: 'Ready',
      charging: 'Charging',
      repair: 'Repair',
    } satisfies Record<GearStatus, string>,
    planned: (n: string) =>
      n === '1'
        ? 'One kit is still to build.'
        : `${n} kits are still to build.`,
    plannedHint: 'When its blaster and its vest both work, say so here.',
    built: (kit: string) => `Kit ${kit} is built`,
    statusOf: (what: string) => `State of ${what}`,
    addKits: 'New kits',
    addKitsDo: (n: string) => `Add ${n}`,
    team: 'Team',
    handle: 'Their username',
    role: 'Role',
    roles: { manager: 'Manager', 'game-master': 'Game master' },
    add: 'Add',
    remove: 'Remove',
    removeOf: (name: string) => `Remove ${name}`,
    removeAsk: (name: string) => `Remove ${name} from the team?`,
    keep: 'Keep',
    you: 'you',
    save: 'Save',
    saved: 'Saved.',
    problems: {
      'SETTINGS_INVALID:hours-order': 'A day closes before it opens.',
      'SETTINGS_INVALID:always-closed':
        'No day is open long enough for one slot.',
      'SETTINGS_INVALID:private-size':
        'A private group can’t be bigger than a slot.',
      'SETTINGS_INVALID:slot-booked':
        'A booked slot has more players than that. Keep more places.',
      'GEAR_REFUSED:limit': 'That is more kits than one venue can have.',
      'GEAR_REFUSED:again': 'Someone just added kits. Look, then try again.',
      'STAFF_REFUSED:minor': 'The team is for adults.',
      'STAFF_REFUSED:already': 'This person is already in the team.',
      'STAFF_REFUSED:last-manager':
        'A venue keeps at least one manager. Add another one first.',
      'SETTINGS_INVALID:pieces-outside': 'Something stands outside the fence.',
      'SETTINGS_INVALID:door-outside': 'A way out goes past the corner.',
      'SETTINGS_INVALID:base-outside': 'A base stands outside the fence.',
      'SETTINGS_INVALID:arenas-full':
        'That is as many drawings as one venue can keep. Delete one first.',
      'NAME_INVALID:reserved': 'Choose another name.',
      'SETTINGS_INVALID:event-past': 'This day is over. Choose a later one.',
      'SETTINGS_INVALID:event-far':
        'That is more than a year away. Choose a closer day.',
      'SETTINGS_INVALID:events-full':
        'That is as many events ahead as one venue can have.',
      'SETTINGS_INVALID:event-over': 'This event is over or cancelled.',
      'SETTINGS_INVALID:places-taken':
        'More people are coming than that. Keep more places.',
      'SETTINGS_INVALID:announced':
        'People already know about this event. You can cancel it.',
      'SETTINGS_INVALID:news-full':
        'That is as much news as one event can have.',
      'SETTINGS_INVALID:stale':
        'Someone saved a score first. Here is the newest: try again.',
      'SETTINGS_INVALID:team-twice': 'Two teams have the same name.',
      'SETTINGS_INVALID:too-few-teams':
        'Groups need six teams or more. Play a league.',
      'SETTINGS_INVALID:games-wrong':
        'These games don’t fit the teams. Draw them again.',
      'SETTINGS_INVALID:cup-draw':
        'This game needs a winner. Play one more minute.',
    },
  },
};

export type TeamCopy = typeof TEAM_EN;
