import type { TeamCopy } from './i18n/team.en';

/**
 * The team's part of BARQ in one place (as ADR-0039 does for Gabes): six
 * areas by what someone came to do, and the pages under them. The tabs, the
 * titles, the "?" and the way back all come from here.
 */
export type AreaKey =
  'today' | 'counter' | 'arena' | 'workshop' | 'guides' | 'venue';
export type PageKey = keyof TeamCopy['pages'];

export interface TeamPage {
  readonly key: PageKey;
  readonly path: string;
  readonly area: AreaKey;
  /** Readable by anyone: how the gear works is no secret. */
  readonly open: boolean;
}

export const TEAM_PAGES: readonly TeamPage[] = [
  { key: 'today', path: '/staff', area: 'today', open: false },
  { key: 'way', path: '/staff/way', area: 'today', open: false },
  { key: 'counter', path: '/staff/counter', area: 'counter', open: false },
  { key: 'arena', path: '/staff/arena', area: 'arena', open: true },
  { key: 'arena-plan', path: '/staff/arena/plan', area: 'arena', open: true },
  {
    key: 'arena-simulator',
    path: '/staff/arena/simulator',
    area: 'arena',
    open: true,
  },
  { key: 'arena-light', path: '/staff/arena/light', area: 'arena', open: true },
  {
    key: 'arena-materials',
    path: '/staff/arena/materials',
    area: 'arena',
    open: true,
  },
  {
    key: 'arena-themes',
    path: '/staff/arena/themes',
    area: 'arena',
    open: true,
  },
  { key: 'workshop', path: '/staff/workshop', area: 'workshop', open: true },
  { key: 'shot', path: '/staff/workshop/shot', area: 'workshop', open: true },
  { key: 'parts', path: '/staff/workshop/parts', area: 'workshop', open: true },
  {
    key: 'wiring',
    path: '/staff/workshop/wiring',
    area: 'workshop',
    open: true,
  },
  { key: 'shell', path: '/staff/workshop/shell', area: 'workshop', open: true },
  { key: 'test', path: '/staff/workshop/test', area: 'workshop', open: true },
  { key: 'guides', path: '/staff/guides', area: 'guides', open: true },
  { key: 'venue', path: '/staff/venue', area: 'venue', open: false },
  { key: 'events', path: '/staff/venue/events', area: 'venue', open: false },
  { key: 'launch', path: '/staff/venue/launch', area: 'venue', open: false },
];

/** The tabs, in the order of a working day. */
export const AREAS: readonly TeamPage[] = TEAM_PAGES.filter(
  (p) => p.key === p.area,
);

export function pageOf(key: PageKey): TeamPage {
  const page = TEAM_PAGES.find((p) => p.key === key);
  if (!page) throw new Error(`No team page ${key}`);
  return page;
}

/**
 * A guide being followed, one event, its tournament: pages that show their
 * own title. The address above one, or null for a page of the map.
 */
export function insideOf(url: string): string | null {
  const path = url.split(/[?#]/)[0];
  return /^\/staff\/(guides|venue\/events)\/./.test(path)
    ? path.slice(0, path.lastIndexOf('/'))
    : null;
}

/** The page at an address; a guide being followed belongs to Guides. */
export function pageAt(url: string): TeamPage {
  const path = url.split(/[?#]/)[0].replace(/\/$/, '');
  const under = TEAM_PAGES.filter(
    (p) => path === p.path || path.startsWith(`${p.path}/`),
  );
  // The longest address wins: every page is under /staff.
  return under.reduce(
    (best, p) => (p.path.length > best.path.length ? p : best),
    TEAM_PAGES[0],
  );
}
