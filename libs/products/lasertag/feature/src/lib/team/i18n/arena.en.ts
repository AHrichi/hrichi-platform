import type { ReadyMadeId } from '@ah/products/lasertag/domain/arena';

/** The Arena's own page, in English; its tools' words are `arena-tools`. */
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
};
