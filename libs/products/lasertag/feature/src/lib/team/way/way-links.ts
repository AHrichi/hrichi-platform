import type { WayId } from '@ah/products/lasertag/domain/arena';
import type { GuideId } from '@ah/products/lasertag/domain/gear';
import type { PageKey } from '../team-map';

/** Where a step is done: a page, one part of it, or a guide. */
export type WayLink =
  | { readonly page: PageKey; readonly fragment?: string }
  | { readonly guide: GuideId };

const KITS: WayLink = { page: 'venue', fragment: 'kits' };
const MONEY: WayLink = { page: 'events', fragment: 'money' };

export const WAY_LINKS: Readonly<Partial<Record<WayId, readonly WayLink[]>>> = {
  // A picture of the shell answers "what does it look like?".
  'law-asked': [{ page: 'shell' }],
  'parts-bought': [{ page: 'parts' }],
  'first-hit': [
    { guide: 'build-blaster' },
    { guide: 'build-vest' },
    { guide: 'load-firmware' },
    { guide: 'connect-gateway' },
  ],
  'range-night': [{ guide: 'range-test' }, { page: 'test' }],
  'toy-law': [{ page: 'shell' }],
  'shell-printed': [{ page: 'shell' }, { guide: 'print-shell' }],
  'two-kits': [{ guide: 'build-blaster' }, { guide: 'build-vest' }, KITS],
  'stats-tried': [{ guide: 'run-match' }, { page: 'counter' }],
  'six-kits': [{ page: 'parts' }, KITS],
  'launch-chosen': [{ page: 'launch' }],
  'demo-done': [{ page: 'events' }],
  'place-agreed': [MONEY],
  'gear-test': [{ page: 'test' }],
  'phones-on': [{ page: 'events' }],
  'paid-evening': [{ page: 'events' }, { guide: 'run-match' }],
  'board-open': [{ page: 'launch' }],
  'four-events': [{ page: 'events' }],
  'twelve-kits': [{ page: 'parts' }, KITS],
  'gear-care': [{ guide: 'battery-care' }, { guide: 'broken-kit' }],
  'own-company': [MONEY],
  'modes-open': [{ page: 'launch' }],
  'tournament-announced': [{ page: 'events' }],
  rehearsal: [{ guide: 'run-tournament' }],
  'tournament-done': [{ guide: 'run-tournament' }, { page: 'events' }],
  'teams-open': [{ page: 'launch' }],
  'season-open': [{ page: 'launch' }],
  'numbers-read': [MONEY],
  'first-plan': [{ page: 'arena' }, { page: 'arena-simulator' }],
  land: [{ guide: 'measure-light' }],
  'safety-asked': [{ page: 'arena-plan' }, { page: 'arena-materials' }],
  'range-day': [{ guide: 'measure-light' }, { page: 'arena-light' }],
  materials: [{ page: 'arena-materials' }],
  'set-up-timed': [{ guide: 'arena-up' }, { guide: 'arena-down' }],
  'wind-tried': [{ page: 'arena-materials' }],
  'full-arena': [{ guide: 'arena-up' }, { page: 'arena-materials' }],
  'maps-open': [{ page: 'launch' }],
  'theme-tried': [{ page: 'arena-themes' }, { page: 'events' }],
  'second-plan': [{ page: 'arena' }],
  'winter-chosen': [{ page: 'arena-materials' }],
  'booking-open': [{ page: 'launch' }],
  'people-paid': [MONEY],
  'second-place': [{ page: 'guides' }],
};
