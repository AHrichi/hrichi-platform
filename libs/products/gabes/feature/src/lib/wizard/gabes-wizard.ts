import type { TourDefinition, TourStep } from '@ah/platform/tour';
import type { AppPermission } from '@ah/products/gabes/domain';
import { type NavKey, pageOf } from '../build/app-areas';

/**
 * The app's wizard: a guided tour of every page and system, in chapters.
 * Someone takes the whole of it, or only the chapters they choose (the
 * tour screen). Built on `@ah/platform/tour`: steps point at elements
 * marked `data-tour`, and open their screen first.
 *
 * A step or chapter with `needs` is shown only to someone holding one of
 * those permissions, so nobody is sent to a page they can't open. Words
 * live in the copy files (`tour.steps.<id>`, `tour.chapters.<id>`).
 */

export type ChapterId =
  | 'basics'
  | 'daily'
  | 'info'
  | 'safety'
  | 'incidents'
  | 'planning'
  | 'admin'
  | 'today'
  | 'site'
  | 'guides'
  | 'tools'
  | 'team'
  | 'website'
  | 'signs';

export interface WizardStep extends TourStep {
  /** Any one of these permissions shows the step. */
  readonly needs?: readonly AppPermission[];
  /** Hidden in the build-only app: its screen isn't there. */
  readonly parkOnly?: boolean;
  /** Only in the build app: the park's own menu doesn't have it. */
  readonly buildOnly?: boolean;
}

export interface WizardChapter {
  readonly id: ChapterId;
  /** Any one of these permissions shows the chapter. */
  readonly needs?: readonly AppPermission[];
  /** Hidden in the build-only app (`GABES_FOCUS`), which has no park menu. */
  readonly parkOnly?: boolean;
  readonly steps: readonly WizardStep[];
}

/** Each page's menu entry: the park menu, the build rail, its phone bar. */
const nav = (key: string) => [`nav-${key}`];
/**
 * A page's place in the menus (ADR-0039): its line in the side menu, and on
 * a phone its area's tab (the team's: the Menu).
 */
const build = (key: NavKey): string[] => {
  const page = pageOf(key);
  return [
    key === 'home' ? 'build-rail-today' : `build-rail-${key}`,
    page.area === 'account' ? 'build-more' : `build-bar-${page.area}`,
  ];
};

const BUILD_ANY: readonly AppPermission[] = ['build.manage', 'build.record'];

export const CHAPTERS: readonly WizardChapter[] = [
  {
    id: 'basics',
    steps: [
      { id: 'welcome', targets: [] },
      {
        id: 'board',
        targets: ['board-activity'],
        route: { path: '' },
        parkOnly: true,
      },
      { id: 'gust', targets: ['board-gust'], parkOnly: true },
      { id: 'menu', targets: ['shell-nav', 'build-rail', 'build-bar'] },
      { id: 'search', targets: ['shell-search'], buildOnly: true },
      { id: 'offline', targets: ['shell-waiting'], placement: 'block-end' },
      { id: 'language', targets: ['shell-lang', 'build-more'] },
      { id: 'look', targets: ['shell-theme', 'build-more'] },
      { id: 'again', targets: ['shell-help', 'shell-tour'] },
    ],
  },
  {
    id: 'daily',
    parkOnly: true,
    needs: ['checks.record', 'wind.record', 'rota.manage'],
    steps: [
      {
        id: 'checks',
        targets: ['board-actions'],
        route: { path: '' },
        needs: ['checks.record'],
      },
      {
        id: 'fault',
        targets: ['board-actions'],
        needs: ['checks.record'],
      },
      {
        id: 'clear',
        targets: ['board-actions'],
        needs: ['checks.clear'],
      },
      { id: 'rides', targets: ['board-rides'], needs: ['checks.record'] },
      { id: 'wind', targets: ['board-wind'], needs: ['wind.record'] },
      {
        id: 'rota',
        targets: nav('rota'),
        route: { path: 'rota' },
        needs: ['rota.manage'],
      },
    ],
  },
  {
    id: 'info',
    parkOnly: true,
    steps: [
      { id: 'park', targets: nav('park'), route: { path: 'park' } },
      { id: 'forecast', targets: nav('forecast'), route: { path: 'forecast' } },
      { id: 'rides-page', targets: nav('rides'), route: { path: 'rides' } },
      {
        id: 'screenings',
        targets: nav('screenings'),
        route: { path: 'screenings' },
      },
    ],
  },
  {
    id: 'safety',
    parkOnly: true,
    steps: [
      {
        id: 'emergency',
        targets: nav('emergency'),
        route: { path: 'emergency' },
      },
      {
        id: 'equipment',
        targets: nav('equipment'),
        route: { path: 'equipment' },
      },
      {
        id: 'inspections',
        targets: nav('inspections'),
        route: { path: 'inspections' },
      },
      {
        id: 'qualifications',
        targets: nav('qualifications'),
        route: { path: 'qualifications' },
      },
    ],
  },
  {
    id: 'incidents',
    parkOnly: true,
    steps: [
      {
        id: 'incidents',
        targets: nav('incidents'),
        route: { path: 'incidents' },
      },
      {
        id: 'report',
        targets: ['incidents-report'],
        route: { path: 'incidents' },
        needs: ['checks.record'],
      },
    ],
  },
  {
    id: 'planning',
    parkOnly: true,
    needs: ['activities.manage'],
    steps: [
      {
        id: 'activities',
        targets: nav('activities'),
        route: { path: 'admin/activities' },
      },
      {
        id: 'checklists',
        targets: nav('checklists'),
        route: { path: 'admin/checklists' },
      },
      { id: 'park-editor', targets: [], route: { path: 'admin/park' } },
      {
        id: 'emergency-editor',
        targets: [],
        route: { path: 'admin/emergency' },
      },
    ],
  },
  {
    id: 'admin',
    parkOnly: true,
    needs: ['staff.manage'],
    steps: [
      {
        id: 'dashboard',
        targets: nav('dashboard'),
        route: { path: 'admin/dashboard' },
      },
      { id: 'staff', targets: nav('staff'), route: { path: 'admin/staff' } },
      { id: 'health', targets: nav('health'), route: { path: 'admin/health' } },
      { id: 'audit', targets: nav('audit'), route: { path: 'admin/audit' } },
    ],
  },
  // The app's areas (ADR-0039), a chapter each, in the menu's order.
  {
    id: 'today',
    needs: BUILD_ANY,
    steps: [
      {
        id: 'build-home',
        targets: build('home'),
        route: { path: 'today' },
      },
      {
        id: 'build-tasks',
        targets: build('tasks'),
        route: { path: 'today/tasks' },
      },
      {
        id: 'build-teammates',
        targets: build('teammates'),
        route: { path: 'today/teammates' },
      },
    ],
  },
  {
    // The public website and what visitors ask on it (ADR-0041).
    id: 'website',
    needs: ['site.manage', 'bookings.manage', 'screenings.manage'],
    steps: [
      {
        id: 'build-calendar',
        needs: ['bookings.manage'],
        targets: build('calendar'),
        route: { path: 'calendar' },
      },
      {
        id: 'calendar-month',
        needs: ['bookings.manage'],
        targets: ['calendar-month'],
        route: { path: 'calendar', query: { view: 'month' } },
      },
      {
        id: 'build-website',
        needs: ['site.manage'],
        targets: build('website'),
        route: { path: 'website' },
      },
      // Inside the Website page (the site guide's "Show me" starts here).
      {
        id: 'website-publish',
        needs: ['site.manage'],
        targets: ['website-savebar'],
        route: { path: 'website' },
      },
      {
        id: 'website-view',
        needs: ['site.manage'],
        targets: ['website-view'],
        route: { path: 'website' },
      },
      {
        id: 'website-guide',
        needs: ['site.manage'],
        targets: ['website-guide-button'],
        route: { path: 'website' },
      },
      {
        id: 'website-tabs',
        needs: ['site.manage'],
        targets: ['website-tabs'],
        route: { path: 'website' },
      },
      {
        id: 'website-seasons',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'theme' } },
      },
      {
        id: 'website-layout',
        needs: ['site.manage'],
        targets: ['website-builder', 'website-panel'],
        route: { path: 'website', query: { tab: 'layout' } },
      },
      {
        id: 'website-texts',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'texts' } },
      },
      {
        id: 'website-activities',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'activities' } },
      },
      {
        id: 'website-offers',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'offers' } },
      },
      {
        id: 'website-events',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'events' } },
      },
      {
        id: 'website-faq',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'faq' } },
      },
      {
        id: 'website-contact',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'contact' } },
      },
      {
        id: 'website-cinema',
        needs: ['site.manage'],
        targets: ['website-panel'],
        route: { path: 'website', query: { tab: 'cinema' } },
      },
      {
        id: 'build-requests',
        needs: ['bookings.manage'],
        targets: build('requests'),
        route: { path: 'requests' },
      },
      {
        id: 'requests-tabs',
        needs: ['bookings.manage'],
        targets: ['requests-tabs'],
        route: { path: 'requests' },
      },
      {
        id: 'build-screenings',
        needs: ['screenings.manage'],
        targets: build('screenings'),
        route: { path: 'screenings' },
      },
      {
        id: 'build-gate',
        needs: ['tickets.scan'],
        targets: build('gate'),
        route: { path: 'gate' },
      },
      {
        id: 'build-camps',
        needs: ['camps.manage'],
        targets: build('camps'),
        route: { path: 'camps' },
      },
      {
        id: 'camps-site',
        needs: ['camps.manage'],
        targets: ['camps-site'],
        route: { path: 'camps', query: { tab: 'site' } },
      },
      {
        id: 'build-courses',
        needs: ['courses.manage'],
        targets: build('courses'),
        route: { path: 'courses' },
      },
      {
        id: 'courses-taught',
        needs: ['courses.manage'],
        targets: ['courses-add'],
        route: { path: 'courses', query: { tab: 'courses' } },
      },
      {
        id: 'build-notifications',
        needs: ['bookings.manage'],
        targets: build('notifications'),
        route: { path: 'notifications' },
      },
    ],
  },
  {
    id: 'site',
    needs: BUILD_ANY,
    steps: [
      {
        id: 'build-plan',
        targets: build('plan'),
        route: { path: 'site/plan' },
      },
      {
        id: 'build-park-3d',
        targets: build('park-3d'),
        route: { path: 'site/park-3d' },
      },
      {
        id: 'build-elements',
        targets: build('elements'),
        route: { path: 'site/elements' },
      },
      {
        id: 'build-palms',
        targets: build('palms'),
        route: { path: 'site/palms' },
      },
      {
        id: 'build-tests',
        targets: build('tests'),
        route: { path: 'site/tests' },
      },
      {
        id: 'build-diary',
        targets: build('diary'),
        route: { path: 'today/diary' },
      },
      {
        id: 'build-stock',
        targets: build('stock'),
        route: { path: 'tools/stock' },
      },
      {
        id: 'build-walls',
        targets: build('walls'),
        route: { path: 'site/walls' },
      },
      {
        id: 'build-paintball',
        targets: build('paintball'),
        route: { path: 'site/paintball' },
      },
      {
        id: 'build-houses',
        targets: build('houses'),
        route: { path: 'site/houses' },
      },
    ],
  },
  {
    id: 'guides',
    needs: BUILD_ANY,
    steps: [
      {
        id: 'guides-search',
        targets: ['guides-search'],
        route: { path: 'guides' },
      },
      {
        id: 'build-guide',
        targets: build('guide'),
        route: { path: 'guides/build' },
      },
      {
        id: 'build-howto',
        targets: build('howto'),
        route: { path: 'guides/howto' },
      },
      {
        id: 'build-safety',
        targets: build('safety'),
        route: { path: 'guides/safety' },
      },
      {
        id: 'build-knots',
        targets: build('knots'),
        route: { path: 'guides/knots' },
      },
      {
        id: 'build-library',
        targets: build('library'),
        route: { path: 'guides/library' },
      },
    ],
  },
  {
    id: 'tools',
    needs: BUILD_ANY,
    steps: [
      {
        id: 'build-calc',
        targets: build('calc'),
        route: { path: 'tools/calc' },
      },
      {
        id: 'build-measure',
        targets: build('measure'),
        route: { path: 'tools/measure' },
      },
      {
        id: 'build-weather',
        targets: build('weather'),
        route: { path: 'tools/weather' },
      },
    ],
  },
  {
    id: 'team',
    needs: ['staff.manage'],
    steps: [
      {
        id: 'build-team',
        targets: build('team'),
        route: { path: 'team' },
      },
      {
        id: 'build-log',
        targets: build('log'),
        route: { path: 'team/log' },
      },
      {
        id: 'build-resources',
        targets: build('resources'),
        route: { path: 'team/resources' },
      },
    ],
  },
  {
    // The sign designer (ADR-0035, signs addendum). The editor steps open a
    // template's draft, which is stored only once it is changed.
    id: 'signs',
    needs: BUILD_ANY,
    steps: [
      {
        id: 'signs-open',
        targets: build('signs'),
        route: { path: 'site/signs' },
      },
      {
        id: 'signs-templates',
        targets: ['signs-templates'],
        route: { path: 'site/signs' },
      },
      {
        id: 'signs-stations',
        targets: ['signs-stations'],
        route: { path: 'site/signs' },
      },
      {
        id: 'signs-canvas',
        targets: ['signs-canvas'],
        route: { path: 'site/signs/new/rules-board' },
      },
      {
        id: 'signs-panels',
        targets: ['signs-panels'],
        route: { path: 'site/signs/new/rules-board' },
      },
      {
        id: 'signs-checks',
        targets: ['signs-checks-badge'],
        route: { path: 'site/signs/new/rules-board' },
      },
    ],
  },
];

/** Who is taking the tour, and in which app. */
export interface WizardViewer {
  readonly can: (permission: AppPermission) => boolean;
  /** The build-only app: no park chapters. */
  readonly focused: boolean;
}

const allowed = (
  needs: readonly AppPermission[] | undefined,
  viewer: WizardViewer,
) => !needs || needs.some((p) => viewer.can(p));

/** A chapter as this person sees it: only their steps; null if none. */
export function chapterFor(
  chapter: WizardChapter,
  viewer: WizardViewer,
): WizardChapter | null {
  if (chapter.parkOnly && viewer.focused) return null;
  if (!allowed(chapter.needs, viewer)) return null;
  const steps = chapter.steps.filter(
    (s) =>
      allowed(s.needs, viewer) && !(viewer.focused ? s.parkOnly : s.buildOnly),
  );
  return steps.length === 0 ? null : { ...chapter, steps };
}

/** The chapters this person can take, in order. */
export function chaptersFor(viewer: WizardViewer): WizardChapter[] {
  return CHAPTERS.map((c) => chapterFor(c, viewer)).filter(
    (c): c is WizardChapter => c !== null,
  );
}

/** Bump when the steps change for good: the invitation shows again. */
export const WIZARD_VERSION = 1;

/**
 * One tour of the chosen chapters, in the app's order, whatever order they
 * were picked in. The full wizard is every chapter this person can take.
 */
export function wizardTour(
  chosen: readonly ChapterId[],
  viewer: WizardViewer,
): TourDefinition {
  const pick = new Set(chosen);
  const steps = chaptersFor(viewer)
    .filter((c) => pick.has(c.id))
    .flatMap((c) =>
      c.steps.map(
        ({ needs: _needs, parkOnly: _park, buildOnly: _build, ...step }) =>
          step,
      ),
    );
  return { app: 'gabes', id: 'wizard', version: WIZARD_VERSION, steps };
}

/** Which chapter a step belongs to. */
export function chapterOfStep(stepId: string): ChapterId | null {
  return CHAPTERS.find((c) => c.steps.some((s) => s.id === stepId))?.id ?? null;
}

/** About 20 seconds a step, rounded up to whole minutes. */
export function minutesFor(steps: number): number {
  return Math.max(1, Math.ceil((steps * 20) / 60));
}
