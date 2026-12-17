import type {
  CheckId,
  NormId,
  RuleTopic,
  SignalWord,
  SignSizeId,
  SignThemeId,
  SignType,
  SymbolFrame,
  TemplateText,
} from '@ah/products/gabes/domain/signs';

/** Values a check message reads: sizes in mm, ratios, names. */
export type CheckValues = Readonly<Record<string, string | number>>;

/**
 * The sign designer's words in English (ADR-0035, signs addendum). Loaded
 * with the designer's screens, not with the app. Template texts may carry
 * `{name}` (the game's name) and `{code}` (an element's code).
 */
export const SIGN_EN = {
  list: {
    title: 'Signs',
    lead: 'Design the park’s signs: how to use each game, safety signs, the rules board, directions. Pick a ready template, change anything, print it at its real size.',
    mine: 'Your signs',
    none: 'No signs yet. Start from a template below.',
    start: 'Start a sign',
    search: 'Search templates',
    noMatch: 'No template matches. Clear the search.',
    groups: {
      type: 'By kind of sign',
      activity: 'For each activity',
      element: 'For each course element',
    },
    yourActivities: 'Your activities',
    yourElements: 'Your course elements',
    open: 'Open',
    duplicate: 'Copy',
    delete: 'Delete',
    deleteQ: (name: string) => `Delete “${name}”? It can’t be brought back.`,
    deleted: (name: string) => `“${name}” deleted.`,
    edited: (day: string) => `Changed ${day}`,
    copyOf: (name: string) => `${name} (copy)`,
    keptHere:
      'Signs are kept on this phone only. Export a design file to move one to another phone.',
    cancel: 'Keep it',
    importFile: 'Open a design file',
    importFailed: 'That file isn’t a sign design.',
    blank: 'Blank sign',
  },
  types: {
    'how-to': {
      name: 'How to use',
      hint: 'Numbered steps for a game or ride.',
    },
    rules: {
      name: 'Rules board',
      hint: 'The rules at the entrance or a course (EN 15567-2).',
    },
    hazard: {
      name: 'Danger · Warning · Caution',
      hint: 'A signal word panel over a safety sign.',
    },
    prohibition: {
      name: 'Prohibition',
      hint: 'Red circle and bar: what is not allowed.',
    },
    mandatory: {
      name: 'Mandatory',
      hint: 'Blue disc: what must be done or worn.',
    },
    warning: {
      name: 'Warning',
      hint: 'Yellow triangle: a hazard to watch for.',
    },
    emergency: {
      name: 'Emergency and first aid',
      hint: 'Green square: first aid, exits, assembly point.',
    },
    fire: {
      name: 'Fire equipment',
      hint: 'Red square: extinguishers, alarms.',
    },
    wayfinding: {
      name: 'Directions',
      hint: 'Arrows to games, exits and services.',
    },
    notice: { name: 'Information', hint: 'Opening hours, weather, notices.' },
  } satisfies Record<SignType, { name: string; hint: string }>,
  editor: {
    back: 'All signs',
    notFound:
      'This sign isn’t on this phone. It may have been deleted, or made on another phone.',
    name: 'Sign name',
    saved: 'Saved on this phone',
    unsaved: 'Not saved yet: change anything to keep it',
    preview: 'The sign',
    previewHint: 'Tap a part of the sign to change it.',
    zoomFit: 'Fit',
    realSize: (scale: string) => `Shown at ${scale} of real size`,
    tools: 'Change the sign',
    panels: {
      text: 'Text',
      symbols: 'Symbols',
      layout: 'Layout',
      size: 'Size',
      colours: 'Colours',
      logo: 'Logo and photo',
      langs: 'Languages',
      checks: 'Norms',
      export: 'Print and export',
    },
    pick: {
      signal: 'Edit the signal word',
      title: 'Edit the title',
      body: 'Edit the text',
      steps: 'Edit the steps',
      footer: 'Edit the footer',
      symbols: 'Change the symbols',
      logo: 'Change the logo',
      photo: 'Change the photo',
    },
    type: 'Kind of sign',
    undo: 'Undo',
    redo: 'Redo',
  },
  text: {
    editing: 'Writing in',
    title: 'Title',
    body: 'Text',
    steps: 'Steps',
    step: (n: number) => `Step ${n}`,
    addStep: 'Add a step',
    removeStep: 'Remove this step',
    moveUp: 'Move up',
    moveDown: 'Move down',
    numbered: 'Number the steps',
    footer: 'Footer (operator, phone number)',
    topic: 'Covers',
    noTopic: 'Nothing in particular',
    missing: 'Not written yet in this language',
    signalWord: 'Signal word',
    noSignal: 'None',
  },
  topics: {
    activity: 'What the activity is',
    limits: 'Limits: age, height, weight, health',
    'safety-instructions': 'Following the instructions',
    equipment: 'Using the equipment (PPE)',
    trial: 'The trial course first',
    'stay-clipped': 'Always clipped in',
    supervision: 'Supervision of children',
    markings: 'The course and element markings',
    instructors: 'Recognising the instructors',
    emergency: 'What to do in an emergency',
  } satisfies Record<RuleTopic, string>,
  signal: {
    danger: 'DANGER',
    warning: 'WARNING',
    caution: 'CAUTION',
    notice: 'NOTICE',
  } satisfies Record<SignalWord, string>,
  signalHints: {
    danger:
      'Will cause death or serious injury if ignored. Keep it for the worst hazards.',
    warning: 'Could cause death or serious injury.',
    caution: 'Could cause minor or moderate injury.',
    notice: 'Not about injury: property or practice.',
  } satisfies Record<SignalWord, string>,
  frames: {
    prohibition: 'Prohibition',
    mandatory: 'Mandatory',
    warning: 'Warning',
    safe: 'Safe condition',
    fire: 'Fire equipment',
    info: 'Information',
  } satisfies Record<SymbolFrame, string>,
  symbols: {
    title: 'Symbols on the sign',
    hint: 'Drawn for this app in the ISO 7010 style. Up to 6.',
    add: 'Add a symbol',
    remove: 'Remove',
    none: 'No symbols on this sign.',
    iso: (code: string) => `Same meaning as ISO 7010 ${code}`,
    size: 'Symbol size',
    full: 'That’s 6: remove one to add another.',
    names: {
      'p-general': 'Not allowed',
      'p-smoking': 'No smoking',
      'p-flame': 'No open flame',
      'p-entry': 'No entry',
      'p-running': 'No running',
      'p-climbing': 'No climbing',
      'p-jumping': 'No jumping',
      'p-food': 'No eating or drinking',
      'p-alcohol': 'No alcohol',
      'p-phone': 'No phones',
      'p-dog': 'No dogs',
      'p-touch': 'Do not touch',
      'p-unclip': 'Never unclip both',
      'm-general': 'Must do',
      'm-instructions': 'Read the instructions',
      'm-helmet': 'Wear a helmet',
      'm-harness': 'Wear a harness',
      'm-gloves': 'Wear gloves',
      'm-shoes': 'Wear closed shoes',
      'm-clipped': 'Stay clipped in',
      'm-accompany': 'Children with an adult',
      'w-general': 'Warning',
      'w-drop': 'Drop, fall from height',
      'w-slippery': 'Slippery surface',
      'w-trip': 'Trip hazard',
      'w-falling-objects': 'Falling objects',
      'w-projectiles': 'Flying arrows',
      'w-head': 'Mind your head',
      'w-zipline': 'Zip line riders',
      'w-electricity': 'Electricity',
      'e-first-aid': 'First aid',
      'e-exit': 'Emergency exit',
      'e-assembly': 'Assembly point',
      'e-phone': 'Emergency phone',
      'e-aed': 'Defibrillator (AED)',
      'f-extinguisher': 'Fire extinguisher',
      'f-alarm': 'Fire alarm point',
      'f-phone': 'Fire emergency phone',
      'i-info': 'Information',
      'i-zipline': 'Zip line',
      'i-climbing': 'Climbing wall',
      'i-archery': 'Archery',
      'i-golf': 'Mini golf',
      'i-cinema': 'Cinema',
      'i-ropes': 'Ropes course',
      'i-harness': 'Harness',
      'i-carabiner': 'Carabiner',
      'i-height': 'Height limit',
      'i-weight': 'Weight limit',
      'i-clock': 'Opening hours',
      'i-wind': 'Wind',
      'i-storm': 'Storm',
      'i-one-person': 'One person',
      'i-group': 'A few people',
      'i-accompany': 'With an adult',
      'i-toilet': 'Toilets',
      'i-parking': 'Parking',
      'i-ticket': 'Tickets',
    } as Readonly<Record<string, string>>,
    arrows: {
      right: 'right',
      'down-right': 'down right',
      down: 'down',
      'down-left': 'down left',
      left: 'left',
      'up-left': 'up left',
      up: 'up',
      'up-right': 'up right',
    } as Readonly<Record<string, string>>,
    arrow: (frame: string, dir: string) => `Arrow ${dir} (${frame})`,
  },
  layout: {
    langs: 'Languages',
    stacked: 'One under the other',
    columns: 'Side by side',
    align: 'Text',
    start: 'From the edge',
    center: 'Centred',
    symbolPlace: 'Symbols',
    top: 'Above',
    left: 'Left',
    right: 'Right',
  },
  size: {
    preset: 'Size',
    paper: 'Paper',
    panels: 'Panels',
    custom: 'Custom',
    width: 'Width (mm)',
    height: 'Height (mm)',
    portrait: 'Portrait',
    landscape: 'Landscape',
    turn: 'Turn',
    distance: 'Read from (m)',
    distanceHint:
      'The farthest place someone reads it from. The checks size the text and symbols for it.',
    lighting: 'Seen in',
    normal: 'Good light',
    dim: 'Poor light or glare',
    names: {
      a5: 'A5 · 148 × 210',
      a4: 'A4 · 210 × 297',
      a3: 'A3 · 297 × 420',
      a2: 'A2 · 420 × 594',
      a1: 'A1 · 594 × 841',
      p300x200: '300 × 200',
      p400x300: '400 × 300',
      p600x400: '600 × 400',
      p900x600: '900 × 600',
    } satisfies Record<SignSizeId, string>,
  },
  colours: {
    title: 'Colours',
    hint: 'Only the colours its kind of sign allows. Safety colours keep their meaning: red stop, yellow warning, blue must, green safe.',
    custom: 'Your colour',
    customHint:
      'The venue’s own colour, for boards and directions. Keep it away from the safety colours.',
    themes: {
      plain: 'White, black text',
      safety: 'Safety colour panel',
      blue: 'Blue band',
      neutral: 'Black band',
      green: 'Green (safe condition)',
      red: 'Red (fire)',
      custom: 'Your colour',
    } satisfies Record<SignThemeId, string>,
    print: (ral: string) => `Print as ${ral}`,
    screenNote:
      'Screens show colours differently: ask the printer to match the RAL shade.',
  },
  logo: {
    title: 'Logo',
    hint: 'The venue’s logo, from this phone. It stays on this phone and in the files you export, never on the server.',
    choose: 'Choose a logo',
    replace: 'Change',
    remove: 'Remove',
    corner: 'Where',
    corners: {
      'top-start': 'Top, start',
      'top-end': 'Top, end',
      'bottom-start': 'Bottom, start',
      'bottom-end': 'Bottom, end',
    },
    photo: 'Photo',
    photoHint: 'A photo of the game, beside the symbols. Not on safety signs.',
    choosePhoto: 'Choose a photo',
    failed: 'That image couldn’t be read. Try a PNG, JPEG or SVG.',
    alt: 'Logo',
  },
  langs: {
    title: 'Languages on the sign',
    hint: 'Shown in this order. Keep at least one.',
    shown: 'Shown',
    add: 'Add',
    remove: 'Remove',
    names: { ar: 'العربية', fr: 'Français', en: 'English' },
    moved: (name: string, n: number) => `${name} is now number ${n}.`,
  },
  checks: {
    title: 'Norm checks',
    disclaimer:
      'Guidance from the public parts of the standards, not a certification. The standard’s full text, the maker of the course and the inspector have the last word.',
    allGood: 'Nothing to fix.',
    count: (fails: number, warns: number) =>
      [fails ? `${fails} to fix` : '', warns ? `${warns} to look at` : '']
        .filter(Boolean)
        .join(', ') || 'Nothing to fix',
    levels: { pass: 'Fine', warn: 'Look at', fail: 'Fix', info: 'Note' },
    normsTitle: 'The norms for this kind of sign',
    show: 'Show where',
    messages: {
      fits: {
        pass: 'Everything fits on the sign.',
        problem: () =>
          'Too much text for this size: shorten it, or choose a bigger size.',
      },
      langs: {
        pass: 'Every language shown has its words.',
        problem: (v: CheckValues) => `Not written yet in: ${v['langs']}.`,
      },
      'needs-symbol': {
        pass: 'It has a safety symbol.',
        problem: () =>
          'A safety sign needs its symbol: the text only supplements it.',
      },
      'symbol-frame': {
        pass: 'The symbols are the right kind for this sign.',
        problem: () =>
          'A symbol here belongs to another kind of sign: one sign, one meaning (shape and colour).',
      },
      'symbol-size': {
        pass: 'The symbols are big enough to be seen from that distance.',
        problem: (v: CheckValues) =>
          `Symbols are ${v['have']} mm; from ${v['metres']} m they should be at least ${v['need']} mm (distance ÷ ${v['z']}). Make the sign or the symbols bigger.`,
      },
      'message-size': {
        pass: 'The main message can be read from that distance.',
        problem: (v: CheckValues) =>
          `Its capitals are ${v['have']} mm; from ${v['metres']} m they should be at least ${v['need']} mm.`,
      },
      'text-size': {
        pass: 'The text can be read from that distance.',
        problem: (v: CheckValues) =>
          `Capitals are ${v['have']} mm; from ${v['metres']} m aim for ${v['need']} mm. Less text or a bigger sign.`,
      },
      'signal-word': {
        pass: 'It has a signal word in every language.',
        problem: () => 'Choose a signal word: danger, warning or caution.',
      },
      'signal-size': {
        pass: 'The signal word stands out from the message.',
        problem: (v: CheckValues) =>
          `The signal word (${v['have']} mm) should be half as tall again as the message’s capitals (${v['need']} mm).`,
      },
      'signal-symbol': {
        pass: 'A safety sign goes with the signal word.',
        problem: () =>
          'Add the safety sign for the hazard next to the signal word.',
      },
      contrast: {
        pass: (v: CheckValues) => `Text contrast ${v['ratio']}:1.`,
        problem: (v: CheckValues) =>
          `Text contrast is ${v['ratio']}:1; it needs ${v['need']}:1.`,
      },
      'band-contrast': {
        pass: (v: CheckValues) => `Title band contrast ${v['ratio']}:1.`,
        problem: (v: CheckValues) =>
          `The title band is ${v['ratio']}:1 against its text; it needs ${v['need']}:1. Choose a darker or lighter colour.`,
      },
      'colour-meaning': {
        pass: 'Your colour is clear of the safety colours.',
        problem: (v: CheckValues) =>
          `Your colour looks like safety ${v['colour']}, which already means something. Choose another for a board that isn’t a safety sign.`,
      },
      arrow: {
        pass: 'The arrow points the way, on its side of the symbol.',
        problem: () =>
          'Put the arrow on the side it points to (an arrow to the right after the symbol), or add one to show the way.',
      },
      'rules-topics': {
        pass: 'It covers everything EN 15567-2 asks participants be told.',
        problem: (v: CheckValues) => `Not covered yet: ${v['topics']}.`,
      },
      'element-marking': {
        pass: 'EN 15567-1 asks each element to be identified, with the course’s difficulty marked: keep the element’s code on its board.',
        problem: () => '',
      },
      photo: {
        pass: '',
        problem: () =>
          'Keep photos off safety signs: the symbol must stand on its own.',
      },
      numbers: {
        pass: 'Check every phone number with the local authorities before printing.',
        problem: () => '',
      },
    } satisfies Record<
      CheckId,
      {
        pass: string | ((v: CheckValues) => string);
        problem: (v: CheckValues) => string;
      }
    >,
  },
  norms: {
    'iso-7010': {
      name: 'ISO 7010',
      about:
        'Registered safety signs: the meaning each symbol carries. A sign uses one meaning; text only supplements it.',
    },
    'iso-3864-1': {
      name: 'ISO 3864-1',
      about:
        'Shapes and safety colours: red circle and bar to prohibit (band 10 %, bar 8 % of the diameter, at 45°), blue disc for must, yellow triangle for warning, green square for safe, red square for fire. Supplementary text: white with black text, or the sign’s colour.',
    },
    'iso-3864-2': {
      name: 'ISO 3864-2',
      about:
        'Signal word panels for hazards: DANGER on red, WARNING on orange, CAUTION on yellow.',
    },
    'iso-3864-4': {
      name: 'ISO 3864-4',
      about:
        'The safety colours by measurement. Print shops match a RAL shade: red 3001, yellow 1003, green 6032, blue 5005.',
    },
    'ansi-z535-2': {
      name: 'ANSI Z535.2',
      about:
        'Letter height for reading distance (about 1/300 of it in good conditions, 1/145 in poor) and a signal word half as tall again as the message.',
    },
    'en-15567-1': {
      name: 'EN 15567-1',
      about:
        'Ropes courses, construction: each element identified and marked, the course’s difficulty shown, and the instructions for use (Annex B). The clauses’ full text isn’t public: check it.',
    },
    'en-15567-2': {
      name: 'EN 15567-2',
      about:
        'Ropes courses, operation: participants are told what the activity is, its limits, the safety instructions, how to use the equipment, to stay clipped in, about supervision and the markings, and what to do in an emergency, with a trial course first.',
    },
    'en-1176-7': {
      name: 'EN 1176-7',
      about:
        'Playgrounds: a sign with the emergency number, who to call for repairs, the play area’s name and its address.',
    },
    'en-1838': {
      name: 'EN 1838',
      about:
        'Escape signs: seen from up to 100 times their height when lit from outside.',
    },
    'hse-signs': {
      name: 'UK HSE guidance',
      about:
        'Warning sign letters: 5 mm to 0.9 m, 9 mm to 1.8 m, 18 mm to 3.6 m, 30 mm to 6 m, then distance ÷ 200.',
    },
    'wcag-2': {
      name: 'WCAG 2 contrast',
      about:
        'Text at least 4.5:1 against its background, 3:1 when large (18 pt and up).',
    },
  } satisfies Record<NormId, { name: string; about: string }>,
  export: {
    title: 'Print and export',
    lead: 'Files at the sign’s real size, for a print shop or a home printer.',
    pdf: 'PDF for printing',
    pdfHint: (dpi: number) => `One page at the sign’s size, ${dpi} dpi.`,
    png: 'PNG image',
    pngHint: (dpi: number, w: number, h: number) =>
      `${w} × ${h} pixels, ${dpi} dpi.`,
    svg: 'SVG (vector)',
    svgHint: 'Sharp at any size: what sign makers prefer.',
    design: 'Design file',
    designHint: 'To open this sign on another phone.',
    working: 'Making the file…',
    failed: 'The file couldn’t be made. Try again, or a smaller size.',
    fontNote:
      'The text uses this device’s fonts. Open the SVG on a computer with Noto Sans (and Noto Sans Arabic) to keep the same look.',
    failsFirst: 'The norm checks still find something to fix.',
  },
  templates: {
    'rules-board': {
      title: 'Ropes course rules',
      body: 'For your safety, follow these rules and the instructors at all times.',
      steps: [
        'This is a ropes course at height: you move from element to element, secured by your harness and lanyards.',
        'Minimum age, height and weight are shown at the entrance. Not for anyone under the influence of alcohol or drugs, or unwell.',
        'Listen to the briefing and follow every instruction of the staff.',
        'Wear the harness and helmet as adjusted by an instructor. Closed shoes, hair tied back, nothing in your pockets.',
        'Everyone does the trial course with an instructor before going up.',
        'Always stay clipped in to the safety line. Never unclip both connectors.',
        'Children under the age shown must be watched from the ground by an adult.',
        'Follow the course colours and markings: one person per element, at most three on a platform.',
        'The instructors are the staff in the park’s uniform. Call them if you are stuck or unsure.',
        'In an emergency: stay clipped in, stay calm, call an instructor. Do not climb down by yourself.',
      ],
      footer: 'Operator: Gabes Adventure · Emergency: ask any instructor',
    },
    'how-to': {
      title: 'How it works',
      body: '',
      steps: ['First step.', 'Second step.', 'Third step.'],
    },
    'hazard-danger': {
      title: 'Fall from height',
      body: 'Stay clipped in at all times.',
      steps: [
        'Never unclip both connectors.',
        'Only with an instructor’s approval.',
      ],
    },
    'hazard-warning': {
      title: 'Zip line landing zone',
      body: 'Riders arrive fast. Keep clear of the line.',
      steps: ['Wait behind the barrier.'],
    },
    'hazard-caution': {
      title: 'Slippery when wet',
      body: 'Take care on the platforms after rain.',
      steps: [],
    },
    'no-smoking': { title: 'No smoking', body: '', steps: [] },
    'never-unclip': {
      title: 'Never unclip both connectors',
      body: 'One connector stays on the safety line at all times.',
      steps: [],
    },
    'staff-only': {
      title: 'Staff only',
      body: 'No entry beyond this point without an instructor.',
      steps: [],
    },
    'no-food-on-course': {
      title: 'No food, drinks or phones on the course',
      body: 'Leave them at the entrance: dropped things hurt people below.',
      steps: [],
    },
    'wear-equipment': {
      title: 'Harness, helmet and closed shoes',
      body: 'Required on every course.',
      steps: [],
    },
    'stay-clipped': {
      title: 'Stay clipped in',
      body: 'From the first platform to the last.',
      steps: [],
    },
    'children-accompanied': {
      title: 'Children must be with an adult',
      body: '',
      steps: [],
    },
    'fall-hazard': { title: 'Drop', body: 'Danger of falling.', steps: [] },
    'archery-range': {
      title: 'Archery range',
      body: 'Do not cross while archers are shooting.',
      steps: [],
    },
    'first-aid': { title: 'First aid', body: '', steps: [] },
    'assembly-point': { title: 'Assembly point', body: '', steps: [] },
    'emergency-phone': {
      title: 'Emergency',
      body: 'Ambulance (SAMU) 190 · Civil protection 198 · Police 197',
      steps: ['Say where you are: Gabes Adventure.', 'Then tell the staff.'],
    },
    extinguisher: { title: 'Fire extinguisher', body: '', steps: [] },
    'emergency-exit': { title: 'Emergency exit', body: '', steps: [] },
    direction: { title: 'Zip line', body: '', steps: [] },
    'playground-board': {
      title: 'Play area',
      body: 'Gabes Adventure play area.',
      steps: [
        'Emergency: 190',
        'Something broken? Tell the staff at the entrance.',
        'Address: Gabès',
        'Children must be supervised by an adult.',
      ],
    },
    'opening-hours': {
      title: 'Opening hours',
      body: '',
      steps: [
        'Weekdays: 10:00 – 18:00',
        'Weekends: 09:00 – 19:00',
        'Last entry an hour before closing.',
      ],
    },
    'weather-closure': {
      title: 'Weather',
      body: 'For your safety, the courses close in strong wind and storms.',
      steps: [
        'Strong wind: the zip line and the courses close.',
        'Thunder: everyone comes down at once.',
      ],
    },
    'activity-zipline': {
      title: 'How to ride the {name}',
      body: '',
      steps: [
        'Put on your harness and helmet; an instructor checks them.',
        'Climb to the tower with an instructor.',
        'The instructor clips you to the line. Don’t touch the trolley.',
        'Sit back in the harness, hands on the straps, legs forward.',
        'At the end, wait for the staff to unclip you.',
      ],
    },
    'activity-climbing': {
      title: 'How to climb the {name}',
      body: '',
      steps: [
        'Put on your harness and helmet; an instructor checks them.',
        'The instructor ties you in or clips you to the auto-belay.',
        'Climb with your legs, keep your arms straight.',
        'To come down, let go and sit back in the harness.',
        'Never climb above another climber.',
      ],
    },
    'activity-archery': {
      title: 'How to shoot at the {name}',
      body: '',
      steps: [
        'Stay behind the shooting line until the instructor says “shoot”.',
        'Point the bow only at the targets.',
        'Nock the arrow only on the line.',
        'Collect arrows only when the instructor says so, all together.',
        'Never run with arrows in your hand.',
      ],
    },
    'activity-mini-golf': {
      title: 'How to play {name}',
      body: '',
      steps: [
        'Take a club and a ball at the desk.',
        'Play the holes in order.',
        'Check that no one is behind you before you swing.',
        'Count your strokes; at most 6 on each hole.',
        'Bring the club and ball back at the end.',
      ],
    },
    'activity-cinema': {
      title: '{name}',
      body: 'Welcome to the film night.',
      steps: [
        'Keep the aisles and exits clear.',
        'Switch phones to silent.',
        'Children stay with their parents.',
        'In an emergency, follow the staff to the exits.',
        'Please take your rubbish with you.',
      ],
    },
    'element-tower': {
      title: '{code} Tower',
      body: 'Stay clipped in while you climb.',
      steps: [
        'Climb one at a time.',
        'At most three people on the platform.',
        'Move your connectors one at a time.',
      ],
    },
    'element-platform': {
      title: '{code} Platform',
      body: 'Wait here for the next element.',
      steps: [
        'At most three people on the platform.',
        'Stay clipped in to the line.',
        'Wait until the element ahead is free.',
      ],
    },
    'element-cable-span': {
      title: '{code} Cable walk',
      body: 'One person at a time.',
      steps: [
        'Hold the hand line.',
        'Small steps, eyes ahead.',
        'Wait until the next platform is free.',
      ],
    },
    'element-zipline': {
      title: '{code} Zip line',
      body: 'One rider at a time.',
      steps: [
        'Clip the trolley on, then your connectors.',
        'Sit back, legs forward.',
        'Wait for the line to be clear before you go.',
      ],
    },
    'element-bridge': {
      title: '{code} Rope bridge',
      body: 'One person at a time.',
      steps: [
        'Hold the side ropes.',
        'Walk in the middle, don’t bounce.',
        'Wait until the next platform is free.',
      ],
    },
    'element-net': {
      title: '{code} Net',
      body: 'One person at a time.',
      steps: [
        'Hands and feet on the ropes, not in the gaps.',
        'Move slowly.',
        'Stay clipped in.',
      ],
    },
    'element-plank-steps': {
      title: '{code} Hanging steps',
      body: 'One person at a time.',
      steps: [
        'Hold the hand line.',
        'Step from the middle of each plank.',
        'Wait for the steps to stop swinging.',
      ],
    },
    'element-hanging-beams': {
      title: '{code} Hanging beams',
      body: 'One person at a time.',
      steps: [
        'Hug each beam, then reach for the next.',
        'Feet on the line below.',
        'Stay clipped in.',
      ],
    },
    'element-hanging-logs': {
      title: '{code} Swinging logs',
      body: 'One person at a time.',
      steps: [
        'Hold the hand line.',
        'Step on the middle of each log.',
        'Wait for the logs to settle.',
      ],
    },
    'element-barrel': {
      title: '{code} Barrel',
      body: 'One person at a time.',
      steps: [
        'Crawl through on hands and knees.',
        'Keep your connectors in front of you.',
        'Don’t rock the barrel.',
      ],
    },
    'element-ladder': {
      title: '{code} Ladder',
      body: 'One person at a time.',
      steps: [
        'Clip in before you climb.',
        'Three points of contact at all times.',
        'Wait until the platform is free.',
      ],
    },
    'element-paintball-field': {
      title: '{code} Paintball field',
      body: 'Masks on from the gate to the gate.',
      steps: [
        'Keep your mask on inside the net, even when the game stops.',
        'Barrel cover on, safety on, outside the field.',
        'No shots closer than 5 m: call “surrender” instead.',
        'Hit? Hand up, call “hit” and walk out by the side.',
      ],
    },
    'element-climbing-wall': {
      title: '{code} Climbing wall',
      body: 'One climber per rope line.',
      steps: [
        'Clip the auto-belay to your harness’s belay loop and check it before you climb.',
        'Nobody waits or walks under a climber.',
        'At the top, let go and sit back: the rope brings you down.',
      ],
    },
    'element-stairs': {
      title: '{code} Stairs',
      body: 'Hold the handrail.',
      steps: [
        'One way at a time.',
        'No running.',
        'Harness on, connectors hanging.',
      ],
    },
    'element-pole': {
      title: '{code} Do not climb',
      body: 'Structure only.',
      steps: [],
    },
    'element-ground-anchor': {
      title: '{code} Anchor: do not touch',
      body: 'Do not climb, sit on or tie anything to it.',
      steps: [],
    },
    'element-other': {
      title: '{code} {name}',
      body: 'One person at a time.',
      steps: [
        'Stay clipped in.',
        'Follow the colour markings.',
        'Ask an instructor if unsure.',
      ],
    },
  } as Readonly<Record<string, TemplateText>>,
};

export type SignCopy = typeof SIGN_EN;
