import type { TourDefinition, TourStep } from '@ah/platform/tour';
import type { AppPermission } from '@ah/products/gabes/domain';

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
  | 'build'
  | 'signs';

export interface WizardStep extends TourStep {
  /** Any one of these permissions shows the step. */
  readonly needs?: readonly AppPermission[];
  /** Hidden in the build-only app: its screen isn't there. */
  readonly parkOnly?: boolean;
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
const build = (key: string, onBar: boolean): string[] => [
  `build-rail-${key}`,
  onBar ? `build-bar-${key}` : 'build-more',
];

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
      { id: 'offline', targets: ['shell-waiting'], placement: 'block-end' },
      { id: 'language', targets: ['shell-lang'] },
      { id: 'look', targets: ['shell-theme'] },
      { id: 'again', targets: ['shell-tour'] },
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
  {
    id: 'build',
    needs: BUILD_ANY,
    steps: [
      {
        id: 'build-home',
        targets: build('home', true),
        route: { path: 'build' },
      },
      {
        id: 'build-guide',
        targets: build('guide', false),
        route: { path: 'build/guide' },
      },
      {
        id: 'build-plan',
        targets: build('plan', true),
        route: { path: 'build/plan' },
      },
      {
        id: 'build-park-3d',
        targets: build('park-3d', false),
        route: { path: 'build/park-3d' },
      },
      {
        id: 'build-palms',
        targets: build('palms', true),
        route: { path: 'build/palms' },
      },
      {
        id: 'build-elements',
        targets: build('elements', false),
        route: { path: 'build/elements' },
      },
      {
        id: 'build-calc',
        targets: build('calc', true),
        route: { path: 'build/calc' },
      },
      {
        id: 'build-measure',
        targets: build('measure', true),
        route: { path: 'build/measure' },
      },
      {
        id: 'build-tests',
        targets: build('tests', false),
        route: { path: 'build/tests' },
      },
      {
        id: 'build-diary',
        targets: build('diary', false),
        route: { path: 'build/diary' },
      },
      {
        id: 'build-stock',
        targets: build('stock', false),
        route: { path: 'build/stock' },
      },
      {
        id: 'build-library',
        targets: build('library', false),
        route: { path: 'build/library' },
      },
      {
        id: 'build-weather',
        targets: build('weather', false),
        route: { path: 'build/weather' },
      },
      {
        id: 'build-safety',
        targets: build('safety', false),
        route: { path: 'build/safety' },
      },
      {
        id: 'build-howto',
        targets: build('howto', false),
        route: { path: 'build/howto' },
      },
      {
        id: 'build-knots',
        targets: build('knots', false),
        route: { path: 'build/knots' },
      },
      {
        id: 'build-walls',
        targets: build('walls', false),
        route: { path: 'build/walls' },
      },
      {
        id: 'build-paintball',
        targets: build('paintball', false),
        route: { path: 'build/paintball' },
      },
      {
        id: 'build-houses',
        targets: build('houses', false),
        route: { path: 'build/houses' },
      },
      {
        id: 'build-team',
        targets: build('team', false),
        route: { path: 'build/team' },
        needs: ['staff.manage'],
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
        targets: build('signs', false),
        route: { path: 'build/signs' },
      },
      {
        id: 'signs-templates',
        targets: ['signs-templates'],
        route: { path: 'build/signs' },
      },
      {
        id: 'signs-canvas',
        targets: ['signs-canvas'],
        route: { path: 'build/signs/new/rules-board' },
      },
      {
        id: 'signs-panels',
        targets: ['signs-panels'],
        route: { path: 'build/signs/new/rules-board' },
      },
      {
        id: 'signs-checks',
        targets: ['signs-checks-badge'],
        route: { path: 'build/signs/new/rules-board' },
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
    (s) => allowed(s.needs, viewer) && !(s.parkOnly && viewer.focused),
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
      c.steps.map(({ needs: _needs, parkOnly: _park, ...step }) => step),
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
