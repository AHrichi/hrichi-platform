import type { AppPermission } from '@ah/products/gabes/domain';
import type { BuildIconName } from './shared/build-icon';

/**
 * The app's map (ADR-0039): every page belongs to one area, and the menus,
 * the area pages, the overview, the tour and the checks in `build-sync.spec`
 * are all made from this list. A new page is one entry here, its route in
 * `build.routes.ts`, its name in the copy and its tour step; nothing else in
 * the frame changes.
 *
 * Today: what to do now. Site: what is being built. Guides: how to do it.
 * Tools: help to calculate, measure and keep stock. The account menu holds
 * what is about the people (the team).
 */
export type AreaKey = MenuArea | 'account';

/** The areas in the menus, each with a name and a page of its own. */
export type MenuArea = 'today' | 'site' | 'guides' | 'tools';

export type NavKey =
  | 'home'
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
  | 'calendar'
  | 'website'
  | 'requests'
  | 'screenings'
  | 'gate'
  | 'camps'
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
  /** Its address, from the root: `/<area>/<page>`. */
  readonly path: string;
  readonly icon: BuildIconName;
  /** Left out of every menu for whoever lacks it (the route refuses too). */
  readonly needs?: AppPermission;
}

/** The four areas, in the bottom bar and the side menu, in this order. */
export const AREAS: readonly Area[] = [
  { key: 'today', path: '/today', icon: 'home' },
  { key: 'site', path: '/site', icon: 'plan' },
  { key: 'guides', path: '/guides', icon: 'guide' },
  { key: 'tools', path: '/tools', icon: 'calc' },
];

/** The areas with a page of their own besides Today. */
export type HubArea = 'site' | 'guides' | 'tools';

export const HUBS = AREAS.filter(
  (a): a is Area & { key: HubArea } => a.key !== 'today',
);

/** The address part of a page inside its area (`guide` is the build walk). */
const SEGMENT: Partial<Record<NavKey, string>> = { guide: 'build' };

function page(
  area: AreaKey,
  key: NavKey,
  extra: { icon?: BuildIconName; needs?: AppPermission } = {},
): NavItem {
  const segment = SEGMENT[key] ?? key;
  return {
    key,
    area,
    path:
      key === 'home'
        ? '/today'
        : area === 'account'
          ? `/${segment}`
          : `/${area}/${segment}`,
    icon: extra.icon ?? (key as BuildIconName),
    needs: extra.needs,
  };
}

/** Every page, by area, in the order of the work. */
export const PAGES: readonly NavItem[] = [
  page('today', 'home'),
  page('today', 'diary'),

  page('site', 'plan'),
  page('site', 'park-3d'),
  page('site', 'elements'),
  page('site', 'palms'),
  page('site', 'tests'),
  page('site', 'walls'),
  page('site', 'paintball'),
  page('site', 'houses'),
  page('site', 'signs'),

  page('guides', 'guide'),
  page('guides', 'howto'),
  page('guides', 'safety'),
  page('guides', 'knots'),
  page('guides', 'library'),

  page('tools', 'calc'),
  page('tools', 'measure'),
  page('tools', 'stock'),
  page('tools', 'weather'),

  page('account', 'calendar', { needs: 'bookings.manage' }),
  page('account', 'website', { needs: 'site.manage' }),
  page('account', 'requests', { needs: 'bookings.manage' }),
  page('account', 'screenings', { needs: 'screenings.manage' }),
  page('account', 'gate', { needs: 'tickets.scan' }),
  page('account', 'camps', { needs: 'camps.manage' }),
  page('account', 'notifications', { needs: 'bookings.manage' }),
  page('account', 'team', { needs: 'staff.manage' }),
];

export function pageOf(key: NavKey): NavItem {
  const found = PAGES.find((p) => p.key === key);
  if (!found) throw new Error(`No page ${key}`);
  return found;
}

export function pagesIn(area: AreaKey): readonly NavItem[] {
  return PAGES.filter((p) => p.area === area && p.key !== 'home');
}

/** The area a path is in, for the bottom bar's lit tab. */
export function areaOf(url: string): AreaKey | null {
  const path = url.split(/[?#]/)[0] ?? '';
  const hit = PAGES.find(
    (p) =>
      p.key !== 'home' && (path === p.path || path.startsWith(`${p.path}/`)),
  );
  if (hit) return hit.area;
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
