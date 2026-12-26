import type { IsActiveMatchOptions } from '@angular/router';
import type { AppPermission } from '@ah/products/gabes/domain';
import type { BuildIconName } from './shared/build-icon';

/**
 * The app's map (ADR-0039, reordered by ADR-0052): every page belongs to one
 * area, and the menus, the area pages, the overview, the tour, the page help
 * and the checks in `build-sync.spec` are all made from this list. A new page
 * is one entry here, its route in `build.routes.ts`, its name in the copy, its
 * help and its tour step; nothing else in the frame changes.
 *
 * An area is who or what its pages are for. Today: what needs someone now.
 * Visitors: the people who come. Site: the building work. Guides: how to do
 * things, and the tools that help. The Menu holds the team and the settings.
 */
export type AreaKey = MenuArea | 'account';

/** The areas in the menus, each with a name and a page of its own. */
export type MenuArea = 'today' | 'visitors' | 'site' | 'guides';

/** Pages that go together inside an area, under a small heading. */
export type PageGroup =
  'see' | 'build' | 'design' | 'learn' | 'tools' | 'every-day' | 'online';

export type NavKey =
  | 'home'
  | 'tasks'
  | 'teammates'
  | 'diary'
  | 'plan'
  | 'park-3d'
  | 'elements'
  | 'palms'
  | 'tests'
  | 'walls'
  | 'paintball'
  | 'houses'
  | 'signs'
  | 'guide'
  | 'howto'
  | 'safety'
  | 'knots'
  | 'library'
  | 'calc'
  | 'measure'
  | 'stock'
  | 'weather'
  | 'team'
  | 'log'
  | 'resources'
  | 'calendar'
  | 'website'
  | 'requests'
  | 'screenings'
  | 'gate'
  | 'camps'
  | 'courses'
  | 'notifications';

export interface Area {
  readonly key: MenuArea;
  /** The area's own page: what is in it. Today's is the overview. */
  readonly path: string;
  readonly icon: BuildIconName;
}

export interface NavItem {
  readonly key: NavKey;
  readonly area: AreaKey;
  /** Its address, from the root. It outlives a move to another area. */
  readonly path: string;
  readonly icon: BuildIconName;
  readonly group?: PageGroup;
  /** Left out of every menu for whoever lacks it (the route refuses too). */
  readonly needs?: AppPermission;
}

/** The four areas, in the bottom bar and the side menu, in this order. */
export const AREAS: readonly Area[] = [
  { key: 'today', path: '/today', icon: 'home' },
  { key: 'visitors', path: '/visitors', icon: 'visitors' },
  { key: 'site', path: '/site', icon: 'plan' },
  { key: 'guides', path: '/guides', icon: 'guide' },
];

/** The areas with a page of their own besides Today. */
export type HubArea = 'visitors' | 'site' | 'guides';

export const HUBS = AREAS.filter(
  (a): a is Area & { key: HubArea } => a.key !== 'today',
);

/** The address part of a page inside its area (`guide` is the build walk). */
const SEGMENT: Partial<Record<NavKey, string>> = {
  guide: 'build',
  log: 'team/log',
  resources: 'team/resources',
};

/**
 * `at` is the first part of the address, the area's by default. Pages that
 * moved area keep the address they had: links, printed codes and the
 * notifications people already have on their phones go on working.
 */
function page(
  area: AreaKey,
  key: NavKey,
  extra: {
    at?: string;
    icon?: BuildIconName;
    group?: PageGroup;
    needs?: AppPermission;
  } = {},
): NavItem {
  const segment = SEGMENT[key] ?? key;
  const at = extra.at ?? (area === 'account' ? '' : area);
  return {
    key,
    area,
    path: key === 'home' ? '/today' : at ? `/${at}/${segment}` : `/${segment}`,
    icon: extra.icon ?? (key as BuildIconName),
    group: extra.group,
    needs: extra.needs,
  };
}

/** Every page, by area: the most used first, then by what goes together. */
export const PAGES: readonly NavItem[] = [
  page('today', 'home'),
  page('today', 'tasks'),
  page('today', 'teammates'),

  page('visitors', 'calendar', {
    at: '',
    group: 'every-day',
    needs: 'bookings.manage',
  }),
  page('visitors', 'requests', {
    at: '',
    group: 'every-day',
    needs: 'bookings.manage',
  }),
  page('visitors', 'screenings', {
    at: '',
    group: 'every-day',
    needs: 'screenings.manage',
  }),
  page('visitors', 'gate', {
    at: '',
    group: 'every-day',
    needs: 'tickets.scan',
  }),
  page('visitors', 'camps', {
    at: '',
    group: 'every-day',
    needs: 'camps.manage',
  }),
  page('visitors', 'courses', {
    at: '',
    group: 'every-day',
    needs: 'courses.manage',
  }),
  page('visitors', 'website', {
    at: '',
    group: 'online',
    needs: 'site.manage',
  }),

  page('site', 'plan', { group: 'see' }),
  page('site', 'park-3d', { group: 'see' }),
  page('site', 'elements', { group: 'build' }),
  page('site', 'palms', { group: 'build' }),
  page('site', 'tests', { group: 'build' }),
  page('site', 'diary', { at: 'today', group: 'build' }),
  page('site', 'stock', { at: 'tools', group: 'build' }),
  page('site', 'walls', { group: 'design' }),
  page('site', 'paintball', { group: 'design' }),
  page('site', 'houses', { group: 'design' }),
  page('site', 'signs', { group: 'design' }),

  page('guides', 'guide', { group: 'learn' }),
  page('guides', 'howto', { group: 'learn' }),
  page('guides', 'safety', { group: 'learn' }),
  page('guides', 'knots', { group: 'learn' }),
  page('guides', 'library', { group: 'learn' }),
  page('guides', 'calc', { at: 'tools', group: 'tools' }),
  page('guides', 'measure', { at: 'tools', group: 'tools' }),
  page('guides', 'weather', { at: 'tools', group: 'tools' }),

  // For everyone: a teammate's nudge needs no right (ADR-0066).
  page('account', 'notifications'),
  page('account', 'team', { needs: 'staff.manage' }),
  page('account', 'log', { needs: 'staff.manage' }),
  page('account', 'resources', { needs: 'staff.manage' }),
];

export function pageOf(key: NavKey): NavItem {
  const found = PAGES.find((p) => p.key === key);
  if (!found) throw new Error(`No page ${key}`);
  return found;
}

export function pagesIn(area: AreaKey): readonly NavItem[] {
  return PAGES.filter((p) => p.area === area && p.key !== 'home');
}

const AND_UNDER: IsActiveMatchOptions = {
  paths: 'subset',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
};
const ONLY_IT: IsActiveMatchOptions = { ...AND_UNDER, paths: 'exact' };

/**
 * What lights a page's link: it, or a page of one of its things
 * (`/camps/:id`). Not when another link of the menus is for a page under it:
 * on `/team/log`, the Action log is lit and the Team isn't.
 */
export function litBy(page: NavItem): IsActiveMatchOptions {
  return PAGES.some((p) => p.path.startsWith(`${page.path}/`))
    ? ONLY_IT
    : AND_UNDER;
}

/** An area's pages, each group's together, in the order of the map. */
export function groupsIn(
  pages: readonly NavItem[],
): readonly { readonly group: PageGroup | null; readonly pages: NavItem[] }[] {
  const out: { group: PageGroup | null; pages: NavItem[] }[] = [];
  for (const p of pages) {
    const group = p.group ?? null;
    const same = out.find((g) => g.group === group);
    if (same) same.pages.push(p);
    else out.push({ group, pages: [p] });
  }
  return out;
}

/** The page an address is in: its own, or one under it (`/camps/:id`). */
export function pageAt(url: string): NavItem | null {
  const path = url.split(/[?#]/)[0] ?? '';
  return (
    PAGES.find((p) => path === p.path) ??
    PAGES.find((p) => p.key !== 'home' && path.startsWith(`${p.path}/`)) ??
    null
  );
}

/** The area a path is in, for the bottom bar's lit tab. */
export function areaOf(url: string): AreaKey | null {
  const hit = pageAt(url);
  if (hit) return hit.area;
  const path = url.split(/[?#]/)[0] ?? '';
  return (
    AREAS.find((a) => path === a.path || path.startsWith(`${a.path}/`))?.key ??
    null
  );
}

/**
 * Where an address from before the areas now lives (`/build/palms/P-01` →
 * `/site/palms/P-01`): old links, bookmarks, tour videos and printed codes
 * keep working.
 */
export function movedFrom(segments: readonly string[]): string {
  const [first, ...rest] = segments;
  if (!first) return '/today';
  const target =
    PAGES.find(
      (p) => (SEGMENT[p.key] ?? p.key) === first && p.key !== 'home',
    ) ?? PAGES.find((p) => p.key === first);
  if (!target) return '/today';
  return [target.path, ...rest].join('/');
}
