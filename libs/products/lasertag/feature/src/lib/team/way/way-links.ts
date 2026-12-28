import type { WayId } from '@ah/products/lasertag/domain/arena';
import type { GuideId } from '@ah/products/lasertag/domain/gear';
import type { PageKey } from '../team-map';

/** Where a step is done: a page, one part of it, or a guide. */
export type WayLink =
  | { readonly page: PageKey; readonly fragment?: string }
  | { readonly guide: GuideId };

const KITS: WayLink = { page: 'venue', fragment: 'kits' };

export const WAY_LINKS: Readonly<Partial<Record<WayId, readonly WayLink[]>>> = {
  // A picture of the shell answers "what does it look like?".
  'toy-law': [{ page: 'shell' }],
  land: [{ guide: 'measure-light' }],
  'safety-asked': [{ page: 'arena-plan' }, { page: 'arena-materials' }],
  'first-plan': [{ page: 'arena' }, { page: 'arena-simulator' }],
  'two-kits': [
    { guide: 'build-blaster' },
    { guide: 'build-vest' },
    { guide: 'load-firmware' },
    { guide: 'connect-gateway' },
    KITS,
  ],
  'shell-printed': [{ page: 'shell' }, { guide: 'print-shell' }],
  'range-night': [{ guide: 'range-test' }, { page: 'test' }],
  'range-day': [{ guide: 'measure-light' }, { page: 'arena-light' }],
  'stats-tried': [{ guide: 'run-match' }, { page: 'counter' }],
  'six-kits': [{ page: 'parts' }, KITS],
  materials: [{ page: 'arena-materials' }],
  'set-up-timed': [{ guide: 'arena-up' }, { guide: 'arena-down' }],
  'wind-tried': [{ page: 'arena-materials' }],
  'launch-chosen': [{ page: 'launch' }],
  'demo-done': [{ page: 'events' }],
  'fire-safety': [{ page: 'arena-plan' }],
  'full-arena': [{ guide: 'arena-up' }, { page: 'arena-materials' }],
  'twelve-kits': [{ page: 'parts' }, KITS],
  'gear-test': [{ page: 'test' }],
  'phones-on': [{ page: 'events' }],
  'tournament-announced': [{ page: 'events' }],
  rehearsal: [{ guide: 'run-tournament' }],
  'tournament-done': [{ guide: 'run-tournament' }, { page: 'events' }],
  'maps-open': [{ page: 'launch' }],
  'teams-open': [{ page: 'launch' }],
  'second-plan': [{ page: 'arena' }],
  'theme-tried': [{ page: 'arena-themes' }, { page: 'events' }],
  'gear-care': [{ guide: 'battery-care' }, { guide: 'broken-kit' }],
  'four-events': [{ page: 'events' }],
  'numbers-read': [{ page: 'events', fragment: 'money' }],
  'winter-chosen': [{ page: 'arena-materials' }],
};
