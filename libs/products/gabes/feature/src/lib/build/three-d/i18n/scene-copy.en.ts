import type {
  ExtendTurn,
  FieldCheckId,
  FieldStyle,
  FieldTemplateId,
  HouseTemplateId,
  PieceKind,
  RoofKind,
  StructureTemplateId,
  WallEndName,
  WallMaterial,
} from '@ah/products/gabes/domain/scene';

/** The 3D park and paintball pages' words (ADR-0037, 3D addendum). */
export const SCENE_EN = {
  view: {
    label: '3D view',
    help: 'Drag an empty spot to turn the view, drag a piece to move it, pinch or scroll to zoom, two fingers or the right button to slide.',
    loading: 'Opening the 3D view…',
    off: 'This device can’t show 3D (WebGL 2 is off or missing). Everything can still be done from the lists on this page.',
    failed:
      'The 3D view didn’t open on this device. Everything can still be done from the lists on this page.',
    orbit: '3D',
    top: 'From above',
    low: 'Eye level',
    fit: 'Fit all',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    turnLeft: 'Turn the view left',
    turnRight: 'Turn the view right',
    views: 'View',
    keys: 'Keys on the 3D view: arrows turn it (with a piece selected, they move the piece), + and − zoom, R turns the piece, Delete removes it.',
    tray: 'Drag onto the 3D view, or tap to add it in the middle of the view.',
    dragging: (name: string) => `Drop ${name} on the ground`,
  },
  park: {
    title: 'The park in 3D',
    lead: 'Everything on the site plan, standing up: palms, towers, lines, buildings, fences, climbing walls, paintball fields and houses. Drag new things onto the ground and move what stands on its own.',
    note: 'A picture to plan with, not a survey. Heights not measured yet use plain defaults: palms 9 m, tower decks 4 m.',
    groups: {
      palm: 'Palms',
      games: 'Games',
      site: 'Site',
      fields: 'Paintball',
      houses: 'Houses',
    },
    newPalm: 'Palm',
    added: (code: string) => `${code} added.`,
    shifted: 'Set beside what was there.',
    moved: (code: string) => `${code} moved.`,
    connectHint: (code: string) =>
      `Now tap the palm or tower where ${code} ends.`,
    connected: (a: string, b: string) => `${a} now goes to ${b}.`,
    notEnd: 'Tap a palm, a tower or a platform.',
    stopConnecting: 'Done',
    connect: 'Run it to another palm or tower',
    open: {
      palm: 'Palm page',
      wall: 'Design this wall',
      field: 'Design this field',
      house: 'Design this house',
      element: 'Element file',
    },
    remove: 'Delete',
    removed: (code: string) => `${code} deleted.`,
    handedOver: 'Handed over: it can’t be deleted here.',
    undo: 'Undo',
    turnField: 'Turn it 15°',
    fixed: 'It moves with what it hangs on: move that instead.',
    empty:
      'Nothing on the plan yet. Drag a palm, a tower or a paintball field onto the ground to start.',
    list: 'What is in the park',
    plan: 'Flat plan',
    counts: (palms: number, things: number) =>
      `${palms} ${palms === 1 ? 'palm' : 'palms'} · ${things} ${things === 1 ? 'thing' : 'things'} on the plan`,
    readOnly: 'You can look round; only the owner changes the plan.',
    selected: 'Selected',
    nothing: 'Tap something in the 3D view to see what it is.',
    palm: 'Palm',
    deck: (m: string) => `Deck at ${m} m`,
    high: (m: string) => `${m} m high`,
    length: (m: string) => `${m} m long`,
    notPlaced: (n: number) =>
      n === 1
        ? '1 palm isn’t on the plan yet: drag it in from the tray.'
        : `${n} palms aren’t on the plan yet: drag them in from the tray.`,
  },
  pb: {
    title: 'Paintball fields',
    lead: 'Lay out a paintball field in 3D: walls with doors, windows and shooting slots, joined into rooms and corridors, then bunkers, towers, flags and each team’s start. Drag pieces in from the tray; wall ends that meet join, and joined walls move together.',
    note: 'A sketch for building and setting up games, not an engineering drawing. The netting, the wall frames and the rules of play are for the netting supplier, the builder and your insurer.',
    newField: 'New field',
    start: 'Start from',
    templates: {
      empty: {
        name: 'Empty field',
        lead: '40 × 60 m with its netting, nothing on it yet.',
      },
      village: {
        name: 'Village',
        lead: 'Rooms, a corridor, corners and cover, a start box and flag for each team.',
      },
      speedball: {
        name: 'Speedball',
        lead: 'Inflatables, mirrored so both teams have the same.',
      },
    } satisfies Record<FieldTemplateId, { name: string; lead: string }>,
    none: 'No paintball field yet.',
    noneLead: 'Start one from a template above, or drop one on the 3D park.',
    back: 'All paintball fields',
    park3d: 'See it in the park (3D)',
    notFound: 'This paintball field isn’t on this phone.',
    untitled: 'Paintball field',
    name: 'Name',
    saved: 'Saved',
    readOnly: 'You can look round; only the owner changes the field.',
    size: (w: string, l: string) => `${w} × ${l} m`,
    pieces: (n: number) => (n === 1 ? '1 piece' : `${n} pieces`),
    walls: (m: string) => `${m} m of walls`,
    tray: 'Add',
    groups: {
      walls: 'Walls',
      cover: 'Bunkers and cover',
      teams: 'Teams',
      build: 'Ready-made',
    },
    kinds: {
      solid: 'Solid wall',
      door: 'Wall with a door',
      window: 'Wall with a window',
      'door-window': 'Door and window',
      slot: 'Shooting slot',
      half: 'Half wall',
      mesh: 'Mesh wall',
      barrels: 'Barrels',
      tyres: 'Tyre stack',
      pallets: 'Pallet stack',
      spool: 'Cable reel',
      can: 'Can (inflatable)',
      dorito: 'Dorito (inflatable)',
      snake: 'Snake (inflatable)',
      tower: 'Lookout tower',
      flag: 'Flag',
      'start-box': 'Start box',
    } satisfies Record<PieceKind, string>,
    structures: {
      room: 'Room: door and two windows',
      corner: 'Corner',
      corridor: 'Corridor',
      'bunker-line': 'Line of cover',
      fort: 'Fort: two doors, two slots',
      'house-room': 'Room: a door and two windows',
      partition: 'Inner wall with a door',
    } satisfies Record<StructureTemplateId, string>,
    materials: {
      plywood: 'Plywood',
      osb: 'OSB',
      pallet: 'Pallets',
      mesh: 'Mesh',
    } satisfies Record<WallMaterial, string>,
    styles: {
      woodsball: 'Woodsball',
      speedball: 'Speedball',
      scenario: 'Scenario',
    } satisfies Record<FieldStyle, string>,
    teams: { a: 'Red team', b: 'Blue team' },
    team: 'Team',
    tabs: {
      piece: 'Piece',
      field: 'Field',
      checks: 'Checks',
      materials: 'Materials',
    },
    selected: 'Selected',
    nothing:
      'Tap a piece in the 3D view to change it, or drag one in from the tray.',
    length: 'Length',
    height: 'Height',
    depth: 'Thickness',
    across: 'Width',
    width: 'Width',
    sill: 'From the ground',
    offset: 'From the middle',
    material: 'Face',
    m: 'm',
    deg: '°',
    openings: 'Openings',
    opening: (n: number) => `Opening ${n}`,
    addOpening: 'Add an opening',
    removeOpening: 'Remove this opening',
    turn: 'Turn',
    turnLeft: 'Turn 15° left',
    turnRight: 'Turn 15° right',
    quarter: 'Quarter turn',
    move: 'Move 10 cm',
    moves: {
      left: 'Move left',
      right: 'Move right',
      up: 'Move away',
      down: 'Move nearer',
    },
    joinedTo: (n: number) =>
      n === 1
        ? 'Joined to 1 other wall: they move and turn together.'
        : `Joined to ${n} other walls: they move and turn together.`,
    alone: 'Stands on its own.',
    unlink: 'Unjoin',
    unlinked: 'Unjoined: it now moves on its own.',
    extend: 'Add a wall from an end',
    extendKind: 'Wall to add',
    ends: { start: 'Near end', end: 'Far end' } satisfies Record<
      WallEndName,
      string
    >,
    turns: {
      straight: 'Straight on',
      left: 'Turn left',
      right: 'Turn right',
    } satisfies Record<ExtendTurn, string>,
    endsTaken: 'Both ends are joined.',
    extended: (name: string) => `${name} added and joined.`,
    butted: 'Set against the wall it meets.',
    joined: 'Joined to the wall it touches.',
    snapping: 'Let go to join it.',
    duplicate: 'Duplicate',
    duplicated: 'Copied beside it.',
    remove: 'Remove',
    removed: (name: string) => `${name} removed.`,
    undo: 'Undo',
    added: (name: string) => `${name} added.`,
    tooMany: (n: number) => `A field holds at most ${n} pieces.`,
    field: {
      size: 'Playing area',
      width: 'Width',
      length: 'Length',
      buffer: 'Gap to the netting',
      net: 'Netting height',
      style: 'Kind of game',
      turn: 'Turn on the site',
    },
    checks: {
      outside: {
        title: 'Off the playing area',
        body: (n: number) =>
          `${n === 1 ? '1 piece is' : `${n} pieces are`} past the field’s lines. Move ${n === 1 ? 'it' : 'them'} in, or make the field bigger.`,
      },
      overlap: {
        title: 'On top of each other',
        body: (n: number) =>
          `${n} pieces overlap. Leave room to move round them.`,
      },
      'door-narrow': {
        title: 'Tight doors',
        body: (m: number) =>
          `A doorway under ${m} m wide is tight for a player in a vest and mask.`,
      },
      'door-low': {
        title: 'Low doors',
        body: (m: number) =>
          `Doorways under ${m} m make players duck; fine if it’s on purpose.`,
      },
      freestanding: {
        title: 'Tall walls standing alone',
        body: (m: number) =>
          `A wall over ${m} m standing on its own needs bracing or footings, or join it to another wall.`,
      },
      'net-low': {
        title: 'Netting height',
        body: (m: number) =>
          `Many fields use netting ${m} m high or more round the play. Check the height and the mesh with the netting supplier and your insurer.`,
      },
      'buffer-small': {
        title: 'Little room to the netting',
        body: (m: number) =>
          `Under ${m} m between play and the netting leaves little room to walk round, and paint carries.`,
      },
      'start-boxes': {
        title: 'Start boxes',
        body: () => 'Give each team a start box at its end of the field.',
      },
      'no-door': {
        title: 'No way in',
        body: () => 'None of the walls has a door yet.',
      },
      empty: {
        title: 'Nothing on the field yet',
        body: () => 'Drag walls and bunkers in from the tray.',
      },
    } satisfies Record<
      FieldCheckId,
      { title: string; body: (v: number) => string }
    >,
    levels: {
      bad: 'Fix',
      warn: 'Look at',
      info: 'Note',
      ok: 'Fine',
    },
    checksNote: 'Guidance only, to look at before building or playing.',
    netOk: (m: string) => `Netting ${m} m high.`,
    list: {
      boards: 'Boards (1220 × 2440 mm), plywood or OSB',
      pallets: 'Pallets',
      mesh: 'Mesh for mesh walls',
      posts: 'Frame posts',
      rails: 'Rails',
      openings: 'Openings to frame',
      drums: 'Drums',
      tyres: 'Tyres',
      net: 'Netting round the field',
      netPosts: 'Net posts (one every 4 m)',
      wall: 'Walls in all',
      props: 'Bunkers and props',
      roof: 'Roof to cover',
      floor: 'Floor inside the walls',
      doors: 'Doors',
      windows: 'Windows',
    },
    listNote:
      'An estimate to order from, 10 % added to the boards for cuts. The builder’s own take-off is what counts.',
    m2: (v: string) => `${v} m²`,
    metres: (v: string) => `${v} m`,
    each: (n: number) => `× ${n}`,
    remove2: 'Delete this field',
    confirmDelete: 'Delete this field and everything on it?',
    deleted: 'Field deleted.',
    cancel: 'Cancel',
    list3d: 'Pieces on the field',
  },
  house: {
    title: 'Houses',
    lead: 'Lay out a house with the same kit of walls: walls with doors and windows, joined into rooms, inner walls set against the outer ones, and a roof over it all. Drag walls in from the tray; ends that meet join, and an inner wall let go near another wall stands against it.',
    note: 'A sketch to plan a cabin or a park building with, not a building permit drawing. Structure, footings, roof framing and services are for the builder, the engineer and the town hall.',
    newField: 'New house',
    start: 'Start from',
    templates: {
      'house-empty': {
        name: 'Empty plot',
        lead: '12 × 10 m, nothing built yet.',
      },
      'house-cabin': {
        name: 'Cabin',
        lead: 'One room, 4.8 × 3.6 m: a door and three windows, a pitched roof.',
      },
      'house-two-rooms': {
        name: 'Two rooms',
        lead: '7.2 × 4.8 m with an inner wall and a door between the rooms.',
      },
    } satisfies Record<HouseTemplateId, { name: string; lead: string }>,
    none: 'No house yet.',
    noneLead: 'Start one from a template above, or place one on the flat plan.',
    back: 'All houses',
    notFound: 'This house isn’t on this phone.',
    untitled: 'House',
    readOnly: 'You can look round; only the owner changes the house.',
    size: (w: string, l: string) => `Plot ${w} × ${l} m`,
    kinds: {
      slot: 'High window',
    },
    tabs: {
      piece: 'Wall',
      field: 'House',
      checks: 'Checks',
      materials: 'Materials',
    },
    field: {
      size: 'The plot',
      width: 'Plot width',
      length: 'Plot depth',
      roof: 'Roof',
    },
    roofs: {
      pitched: 'Pitched',
      flat: 'Flat',
      none: 'No roof',
    } satisfies Record<RoofKind, string>,
    checks: {
      outside: {
        title: 'Off the plot',
        body: (n: number) =>
          `${n === 1 ? '1 wall is' : `${n} walls are`} past the plot’s edge. Move ${n === 1 ? 'it' : 'them'} in, or make the plot bigger.`,
      },
      'door-narrow': {
        title: 'Narrow doors',
        body: (m: number) =>
          `A doorway under ${m} m wide is tight to walk and carry things through.`,
      },
      'door-low': {
        title: 'Low doors',
        body: (m: number) =>
          `A doorway under ${m} m high is low to walk through; door frames are usually about 2.04 m.`,
      },
      freestanding: {
        title: 'Walls standing alone',
        body: (m: number) =>
          `A wall over ${m} m high that joins nothing needs bracing: join it to another wall or set its end against one.`,
      },
      empty: {
        title: 'No walls yet',
        body: () => 'Drag walls or a ready-made room in from the tray.',
      },
    },
    nothing:
      'Tap a wall in the 3D view to change it, or drag one in from the tray.',
    tooMany: (n: number) => `A house holds at most ${n} pieces.`,
    allClear:
      'Nothing to look at: every tall wall is braced, and there is a way in.',
    checksNote: 'Guidance only, to look at with the builder before building.',
    listNote:
      'An estimate to order from: boards on both faces of each wall, 10 % added for cuts. Roof covering, insulation, footings and services are the builder’s to take off.',
    remove2: 'Delete this house',
    confirmDelete: 'Delete this house and its walls?',
    list3d: 'Walls in the house',
  },
};

export type SceneCopy = typeof SCENE_EN;
