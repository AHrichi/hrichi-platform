import type { ArenaThemeId, Roof } from '@ah/products/lasertag/domain';
import type {
  CheckId,
  Cover,
  DecorId,
  ReadyMadeId,
  SetUpJob,
  Sky,
  SquadTactic,
  SunWay,
  SupplyGroup,
  SupplyId,
  SupplyUnit,
  TrialMap,
  VerdictId,
  WallCloth,
} from '@ah/products/lasertag/domain/arena';

type Pair = readonly [string, string];

/** The Arena pages' words in English: drawing, trying and building it. */
export const ARENA_EN = {
  now: 'The arena in use',
  nowPlan: (name: string) => `Set up as “${name}”.`,
  nowMeasured: 'A measured building, without a drawing.',
  nowNothing: 'No arena yet: draw one, then set it up here.',
  size: (width: string, length: string) => `${width} × ${length} m`,
  drawing: 'Your drawing',
  drawingUnsaved: 'Not saved yet: it is only on this device.',
  draw: 'Draw it',
  saved: 'Saved drawings',
  savedNone: 'Nothing saved yet.',
  savedTeam: 'The venue’s team can save drawings here for everyone.',
  open: 'Open',
  openOf: (name: string) => `Open ${name}`,
  delete: 'Delete',
  deleteOf: (name: string) => `Delete ${name}`,
  deleteAsk: (name: string) => `Delete “${name}” for everyone?`,
  keep: 'Keep',
  inUse: 'In use',
  start: 'Start from a ready-made arena',
  startNote:
    'Each one passed every check, and simulated games found both sides equal.',
  startEmpty: 'Empty floor',
  startEmptyNote: 'Two bases, two ways out, and room for your ideas.',
  forPlayers: (n: string) => `for ${n} players`,
  picture: (name: string, width: string, length: string) =>
    `${name} from above: ${width} by ${length} metres.`,
  cards: {
    'arena-simulator': 'Watch a game in it, or play twenty at once.',
    'arena-light': 'How far a shot counts in the sun, and cheap shade.',
    'arena-materials': 'What to buy, what holds it in the wind.',
    'arena-themes': 'Circus, neon, space or jungle, with cheap things.',
  },
  guides: 'Step by step',
  readyMade: {
    starter: 'The first one: small, up in an evening.',
    zigzag: 'For the tournament: short lanes, quick turns.',
    halls: 'Two long walls make two halls.',
    ring: 'A circus ring with a mast in the middle.',
    'big-top': 'For a festival: big teams, room to run.',
  } satisfies Record<ReadyMadeId, string>,

  plan: {
    tools: 'What a tap on the drawing does',
    tool: {
      move: 'Move',
      wall: 'Wall',
      tower: 'Tower',
      low: 'Low cover',
      door: 'Way out',
      erase: 'Erase',
    },
    toolHint: {
      move: 'Tap a thing to pick it, drag it to move it.',
      wall: 'Tap the floor: a wall of 2 m goes there.',
      tower: 'Tap the floor: a square of 1 m, as high as the walls.',
      low: 'Tap the floor: something to crouch behind and shoot over.',
      door: 'Tap the edge to open a way out, tap it again to close it.',
      erase: 'Tap a thing to take it away.',
    },
    middle: 'Put one near the middle',
    noRoom: 'No room there.',
    undo: 'Undo',
    redo: 'Redo',
    bigger: 'Bigger drawing',
    smaller: 'Smaller drawing',
    scroll: 'The drawing. Scroll to see all of it.',
    picked: (what: string) => `Picked: ${what}`,
    nothing: 'Nothing is picked.',
    things: {
      wall: 'Wall',
      tower: 'Tower',
      low: 'Low cover',
      red: 'Red base',
      blue: 'Blue base',
    },
    at: (what: string, x: string, y: string) =>
      `${what}, ${x} m from the left, ${y} m from the top`,
    turned: { h: 'across', v: 'along' },
    turn: 'Turn',
    copy: 'Copy',
    remove: 'Remove',
    move: {
      up: 'Move up',
      down: 'Move down',
      left: 'Move left',
      right: 'Move right',
    },
    fair: 'Keep both sides equal',
    fairHint: 'What you do for red is done for blue, turned round.',
    uneven: 'The two sides are different now.',
    even: 'Make blue’s side like red’s',
    fill: 'Fill it for me',
    fillAgain: 'Another one',
    fillHint: 'It replaces what is on the floor. Undo brings it back.',
    clear: 'Empty the floor',
    players: 'Players in a game',
    playersHint: (most: string) =>
      `At most ${most} on this floor, by the rules below.`,
    size: 'Size, walls and roof',
    sizeSum: (size: string, wall: string, roof: string) =>
      `${size}, walls of ${wall} m, ${roof}`,
    name: 'Name',
    nameNeeded: 'Give the drawing a name to save it.',
    width: 'Width',
    length: 'Length',
    height: 'Height of the walls',
    roof: 'Above it',
    roofs: {
      open: 'Open sky',
      net: 'Shade net',
      sheet: 'Dark sheet',
      tent: 'Tent',
    } satisfies Record<Roof, string>,
    roofHint: {
      open: 'The cheapest: play after sunset.',
      net: 'Shade that lets the wind and the heat out.',
      sheet: 'Dark by day, but hot, and the wind lifts it.',
      tent: 'Dark and dry. Hire it, with its papers.',
    } satisfies Record<Roof, string>,
    list: 'Everything on the floor',
    listSum: (n: string) => `${n} things`,
    listHint: 'Choose a thing, then move it with the arrow keys.',
    summary: (walls: string, towers: string, lows: string, doors: string) =>
      `Walls: ${walls}. Towers: ${towers}. Low cover: ${lows}. Ways out: ${doors}.`,
    save: 'Save',
    saveNew: 'Save as a new one',
    savedNow: 'Saved.',
    unsaved: 'Changed, not saved yet.',
    onDevice:
      'Your drawing stays on this device. The venue’s team can save it for everyone.',
    use: 'Set the arena up like this',
    useNote:
      'New games, their heat maps and the counter’s map will show this drawing. Old games keep their own.',
    used: 'The arena is set up like this.',
    stopUsing: 'Go back to the measured building',
    next: 'And now',
    tryIt: 'Try it in the simulator',
    buyIt: 'See what to buy',
    three: 'See it in 3D',
    threeHide: 'Back to the drawing',
    threeHint: 'Drag to turn it, pinch or scroll to zoom.',
    threeNone: 'This device can’t show the 3D view. The drawing still works.',
  },

  checks: {
    title: 'Checks',
    good: 'All good for these players.',
    toFix: (n: string) => `${n} to look at`,
    all: 'All the checks',
    allSum: (good: string, all: string) => `${good} of ${all} good`,
    show: 'Show me',
    note: 'They come from our reading of the fire-safety code and, for tents, of the French rules. They help you draw. The paper that lets people in comes from a professional.',
    level: { good: 'Good', look: 'Look again', stop: 'Not like this' },
    label: {
      people: 'People inside at once',
      space: 'Floor for each player',
      exits: 'Ways out',
      'exits-apart': 'Ways out far from each other',
      'exit-way': 'Free floor in front of each way out',
      'exit-near': 'Longest walk to a way out',
      reach: 'Every corner can be reached',
      gaps: 'Two people can pass everywhere',
      bases: 'The bases don’t see each other',
      height: 'Walls higher than a player',
      cover: 'Things to hide behind',
      fair: 'The same arena for both teams',
    } satisfies Record<CheckId, string>,
    says: {
      people: (is: string, must: string) =>
        `${is} with the referees. At most ${must} in the smallest class of the safety code.`,
      space: (is: string, must: string) =>
        `${is} m² each. ${must} m² or more is comfortable.`,
      exits: (is: string, must: string) => `${is}. At least ${must}, always.`,
      'exits-apart': (is: string, must: string) =>
        `${is} m apart. ${must} m or more, so one fire can’t block both.`,
      'exit-way': (is: string) =>
        is === '0'
          ? 'Nothing stands within 2 m of them.'
          : `${is} blocked. Keep 2 m free in front.`,
      'exit-near': (is: string, must: string) => `${is} m. At most ${must} m.`,
      reach: (is: string) =>
        is === '0'
          ? 'Nobody can be shut in.'
          : 'A part of the floor is closed off. Open a way in.',
      gaps: (is: string) =>
        is === '0'
          ? 'Every passage is at least 1.40 m wide.'
          : `Too narrow in ${is} places. Leave 1.40 m, or close them.`,
      bases: (is: string) =>
        is === '0'
          ? 'Nobody is shot at the moment they start.'
          : 'One base can shoot into the other. Put a wall between.',
      height: (is: string, must: string) =>
        `${is} m. ${must} m or more hides a tall player.`,
      cover: (is: string, must: string) =>
        `${is}. ${must} or more for these players.`,
      fair: (is: string) =>
        is === '1'
          ? 'Neither side is better.'
          : 'One side may be better. The simulator will say.',
    } satisfies Record<CheckId, (is: string, must: string) => string>,
  },

  sim: {
    arena: 'Arena',
    mine: (name: string) => `${name} (your drawing)`,
    mode: 'Mode',
    minutes: 'Minutes',
    light: 'Light',
    lightHint: (percent: string) =>
      `A shot counts at ${percent} % of its distance at night.`,
    teams: 'The two teams',
    players: 'Players',
    weapon: 'Weapon',
    tactic: 'How they play',
    tactics: {
      mixed: ['Mixed', 'A bit of everything'],
      attack: ['Attack', 'Straight to the other base'],
      defend: ['Defend', 'Near their own base'],
      flank: ['Flank', 'Round the sides'],
    } satisfies Record<SquadTactic, Pair>,
    solo: 'In this mode everyone plays for themselves, or against the infected.',
    watch: 'Watch a game',
    another: 'Watch another',
    many: (n: string) => `Play ${n} games at once`,
    manyNote:
      'Computer players play fast. It shows what the arena does, whoever wins.',
    manyTeams: 'Twenty games compare two sides: choose the team match.',
    playing: (n: string) => `Playing… ${n} %`,
    stop: 'Stop',
    speed: 'Speed',
    speeds: { '1': 'Normal', '4': '4 times', '16': '16 times' },
    tags: (red: string, blue: string) => `Red ${red}, Blue ${blue}`,
    over: 'The game is over.',
    faded: 'Faded: tagged, and on the way back to their base.',
    live: (n: string) => `${n} players in the arena, seen from above.`,
    result: (n: string) => `What ${n} games say`,
    wins: (red: string, blue: string, draw: string) =>
      `Red won ${red}, blue won ${blue}, ${draw} were draws.`,
    pace: (every: string, from: string) =>
      `A player is tagged every ${every} s, from ${from} m on average.`,
    verdict: {
      balance: {
        label: 'The two sides',
        good: 'Equal: each side makes about half of the tags. The rest is luck.',
        look: 'One side makes a few more tags. Play twenty more to be sure.',
        stop: 'One side makes far more tags. If the teams are the same, the arena is the reason: hide the other base better.',
      },
      base: {
        label: 'Coming back to the game',
        good: 'Players get time to leave their base.',
        look: 'Some are tagged again just after coming back. A house rule helps: no shooting at someone inside their base.',
        stop: 'Many are tagged again just after coming back. Hide the bases better, and make a rule: no shooting at someone inside their base.',
      },
      spot: {
        label: 'The best place to shoot from',
        good: 'Tags come from everywhere.',
        look: 'One place is better than the others. See the ring on the map.',
        stop: 'One place wins the game. Open a way behind it, or block its view.',
      },
      quiet: {
        label: 'Places nobody goes',
        good: 'The whole floor is used.',
        look: 'Some of the floor stays empty.',
        stop: 'Much of the floor stays empty. Make the arena smaller, or open ways to it.',
      },
      pace: {
        label: 'How often something happens',
        good: 'Often enough to be fun, with time to breathe.',
        look: 'Too fast or too slow. Try other numbers, or more walls.',
        stop: 'Too fast or too slow. Try other numbers, or more walls.',
      },
    } satisfies Record<
      VerdictId,
      { label: string; good: string; look: string; stop: string }
    >,
    map: 'Show on the map',
    maps: {
      red: 'Where red goes',
      blue: 'Where blue goes',
      tagged: 'Where players are tagged',
      from: 'Where tags come from',
    } satisfies Record<TrialMap, string>,
    mapAlt: (what: string) =>
      `${what}, from above: the stronger the colour, the more often.`,
    honest:
      'Computer players are not people: they know every wall and never get tired. Use it to compare two drawings, then play for real.',
    toPlan: 'Change the drawing',
  },

  light: {
    why: 'The gear sees invisible light. The sun is full of it too, so by day a shot counts from much closer. After sunset the problem is gone, for free.',
    range: 'How far your gear counts at night',
    rangeMeasured: (m: string) =>
      `You measured ${m} m on “Gear test”: start from that.`,
    rangeGuess:
      'A first guess. Measure it on “Gear test” with your own kits, then type it here.',
    need: (m: string, name: string) =>
      `The longest open line in “${name}” is ${m} m: shots should count that far.`,
    table: 'How far a shot counts, in metres',
    under: 'Under',
    sky: {
      night: 'Night, with lamps',
      sunset: 'Sunset',
      shade: 'Daylight, in the shade',
      sun: 'Full sun',
    } satisfies Record<Sky, string>,
    /** The same, short enough for a table on a phone. */
    skyShort: {
      night: 'Night',
      sunset: 'Sunset',
      shade: 'Shade',
      sun: 'Sun',
    } satisfies Record<Sky, string>,
    key: '✓ far enough for this arena, ✗ too short.',
    cover: {
      none: 'Nothing',
      'net-80': 'Shade net, 80 %',
      'net-95': 'Shade net, 95 %',
      sheet: 'Dark sheet',
      sealed: 'Closed tent, curtains',
    } satisfies Record<Cover, string>,
    enough: 'far enough',
    short: 'too short',
    best: (sky: string, cover: string) => `${sky}: “${cover}” is enough.`,
    bestNone: (sky: string) =>
      `${sky}: nothing here is enough. Play later, or break the long lines.`,
    ways: 'Ways to keep the sun out, the cheapest first',
    way: {
      evening: [
        'Play after sunset',
        'Free. Everything counts further, it is cooler, and lamps look better. Start here.',
      ],
      hoods: [
        'A hood on each sensor',
        'A short tube of black plastic or tape stops light from above. Test that a hit from the side still counts.',
      ],
      doors: [
        'Two curtains at each way out',
        'One behind the other, 1.5 m apart, so the light never comes straight in. They must open with a hand, always.',
      ],
      net: [
        'A shade net above',
        'Sold for greenhouses, cheap, and the wind goes through. Two layers are darker than one.',
      ],
      sheet: [
        'A dark sheet above',
        'Darker than a net, but the heat stays in and the wind lifts it like a sail. Only on calm, cool days.',
      ],
      tent: [
        'A hired tent',
        'The best darkness, dry in winter. It comes with its papers and someone who knows how to put it up.',
      ],
    } satisfies Record<SunWay, Pair>,
    heat: 'Heat',
    wind: 'Wind',
    marks: ['none', 'a little', 'some', 'a lot'],
    walls: 'What cheap walls are made of',
    cloth: {
      tarp: [
        'Woven tarpaulin',
        'The cheapest that stops both looks and light. Black or dark green. It tears at the holes: fold the edge first.',
      ],
      banner: [
        'Old advertising banners',
        'Strong, dark at the back, often free from a print shop. You can paint them.',
      ],
      net: [
        'Shade net, two layers',
        'Hides people a little, lets the wind through. Shots can pass: not for inner walls.',
      ],
      board: [
        'Thin wooden boards',
        'For towers and corners that people lean on. Heavy to carry.',
      ],
    } satisfies Record<WallCloth, Pair>,
    clothFacts: (kg: string, wind: string) =>
      `${kg} kg a square metre, ${wind}`,
    catches: 'catches the wind',
    lets: 'lets the wind through',
    safe: 'Ask for cloth that doesn’t spread fire (written M1, M2 or B1 on its paper), and keep the paper: the fire officer will ask. Never a flame, a gas heater or a smoke machine inside.',
    hot: 'Under a closed sheet it gets dangerously hot. Keep a thermometer inside, water at the door, and stop when it feels too warm.',
  },

  materials: {
    of: (name: string, size: string) => `For “${name}”, ${size}`,
    wind: 'The strongest wind it stays up in',
    brace: 'How far the braces reach back',
    hold: (kg: string, bags: string) =>
      `Each post then needs ${kg} kg on its brace: ${bags} bags of 20 kg.`,
    holdNote:
      'A rough sum: the wind on one stretch of cloth, and half as much again. A professional must check it before anyone goes in. When the wind passes your number, everybody out and the cloth comes down.',
    list: 'What to buy or borrow',
    group: {
      fence: 'The fence around',
      inside: 'The walls inside',
      roof: 'Above',
      light: 'Light and power',
      safety: 'Safety',
    } satisfies Record<SupplyGroup, string>,
    unit: { piece: '', m: 'm', m2: 'm²' } satisfies Record<SupplyUnit, string>,
    price: (what: string) => `Price: ${what}`,
    each: { piece: 'TND each', m: 'TND a metre', m2: 'TND a m²' },
    names: {
      post: [
        'Posts',
        'Steel or thick wood, as high as the walls, one every 2.50 m at most.',
      ],
      brace: ['Braces', 'A leg behind each post, down to its weights.'],
      weight: ['Weights of 20 kg', 'Sand bags or full water cans.'],
      rail: ['Rails or strong rope', 'Along the top and the bottom.'],
      'fence-cloth': ['Dark cloth for the fence', 'With the folds counted.'],
      tie: ['Elastic ties', 'They let go before the cloth tears.'],
      'wall-frame': [
        'Frames for the walls',
        '2 m wide, on two feet, light enough for two people.',
      ],
      'tower-frame': ['Frames for the towers', 'A square of 1 m.'],
      'inner-cloth': [
        'Cloth for walls and towers',
        'Dark, and shots must not pass.',
      ],
      drum: ['Barrels', 'Two by two make the low cover. Often free.'],
      'floor-tape': [
        'Tape for the floor',
        'To mark the edge and the bases. Bright.',
      ],
      'roof-net': ['Shade net above', '80 % or more.'],
      'roof-sheet': ['Dark sheet above', 'Never when wind or heat is coming.'],
      'roof-rope': ['Rope that carries it', 'Every 2.50 m, both ways.'],
      'tent-hire': ['Tent, hired', 'Ask for its papers with the price.'],
      lamp: ['Small lamps', 'LED, away from the vests. Dim is enough.'],
      cable: ['Cable', 'For outdoors, high up or covered: nobody trips.'],
      breaker: [
        '30 mA breaker',
        'It cuts the power at once when current leaks. Never without it.',
      ],
      curtain: ['Door curtains', 'Dark, and they open with one hand.'],
      'exit-sign': ['Exit signs that light up', 'One above each way out.'],
      'safety-lamp': [
        'Lamps that stay on in a power cut',
        'At the ways out and along the walk to them.',
      ],
      extinguisher: ['Fire extinguishers', '6 litres, one at each way out.'],
      'first-aid': ['First-aid box', 'At the table, and everyone knows where.'],
      'rules-board': ['Board with the rules', 'At the entrance and inside.'],
    } satisfies Record<SupplyId, Pair>,
    total: 'All of it',
    noPrices: 'Type the prices you find: they add up here.',
    missing: (n: string) => `${n} lines have no price yet: not counted.`,
    private: 'Prices stay on this device.',
    copy: 'Copy the list',
    copied: 'Copied.',
    people: 'People who set it up',
    time: (hours: string, minutes: string) =>
      hours === '0' ? `About ${minutes} min` : `About ${hours} h ${minutes}`,
    timeTitle: 'How long it takes',
    jobsTitle: 'The jobs, for one person',
    timeNote:
      'A first guess. Time your first set-up and trust that instead. Taking it down takes about half.',
    jobs: {
      mark: 'Measure and mark the floor',
      posts: 'Stand the posts and braces',
      weights: 'Carry the weights',
      cloth: 'Hang the cloth',
      inside: 'Walls, towers and barrels',
      roof: 'Cover the top',
      lights: 'Lamps, signs and curtains',
      check: 'Walk round and check',
    } satisfies Record<SetUpJob, string>,
    job: (what: string, minutes: string) => `${what}: ${minutes} min`,
  },

  themes: {
    lead: 'One arena, a new evening each month: a theme costs little and gives people a reason to come back.',
    names: {
      circus: 'Circus',
      neon: 'Neon',
      space: 'Space',
      jungle: 'Jungle',
    } satisfies Record<ArenaThemeId, string>,
    lines: {
      circus: 'Red and white stripes, light bulbs, a ringmaster.',
      neon: 'Everything dark, tape and shirts that glow.',
      space: 'Silver, blue light and a countdown.',
      jungle: 'Leaves, green light and strange noises.',
    } satisfies Record<ArenaThemeId, string>,
    decor: 'Cheap ways to dress it',
    decorOf: {
      stripes: 'Paint red stripes on the light side of old banners.',
      bunting: 'Strings of small flags, cut from leftover cloth.',
      bulbs: 'Warm light bulbs on a cable along the top.',
      'drum-paint': 'Barrels painted like drums, with stars.',
      ringmaster: 'The game master wears a red jacket and a top hat.',
      tape: 'Glowing tape on the edges of walls and towers.',
      'black-light': 'Two or three UV lamps, high and turned to the walls.',
      'dark-cloth': 'Black cloth everywhere else.',
      'edge-tape': 'Tape on the floor along the ways out: safer too.',
      music: 'Loud between games, softer while they play.',
      stars: 'Small holes in a dark sheet with a lamp behind.',
      foil: 'Kitchen foil or rescue blankets on the towers.',
      'blue-light': 'Blue film over the lamps.',
      'silver-drums': 'Barrels sprayed silver.',
      countdown: 'A voice counts from ten to zero before each game.',
      camouflage: 'Camouflage net over the walls.',
      leaves: 'Palm leaves tied to the posts, fresh for the evening.',
      'green-light': 'Green film over the lamps.',
      crates: 'Old fruit crates as low cover, sanded smooth.',
      sounds: 'Birds and drums from a phone and a loudspeaker.',
    } satisfies Record<DecorId, string>,
    fire: 'Hang nothing near a lamp or a way out, and keep dry leaves out: they burn.',
    layout: (name: string) => `Its arena: ${name}`,
    openLayout: 'Open its drawing',
    wear: 'Put it on the app',
    wearing: 'On the app now',
    wearingNow: (name: string) => `The app wears “${name}” now.`,
    takeOff: 'Take it off',
    wearNote:
      'Players see its colours and its name until you take it off. An event with its own theme changes the app for that day only.',
    onDays:
      'Halloween, Ramadan, the new year and the other days of the calendar still come by themselves when you wear nothing.',
    managers: 'A manager can put a theme on the app.',
  },
};
