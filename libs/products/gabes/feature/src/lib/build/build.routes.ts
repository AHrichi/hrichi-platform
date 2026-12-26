import { inject } from '@angular/core';
import {
  Router,
  type Routes,
  type UrlMatcher,
  type UrlSegment,
} from '@angular/router';
import { OWN_PAGES } from '../account/own-pages';
import { allowedTo } from '../park/guards';
import { movedFrom } from './app-areas';
import { BuildLayout } from './build-layout';
import { askBeforeLeaving } from './shared/unsaved';

/** `/build` and everything under it: the addresses before the areas. */
const before: UrlMatcher = (segments: UrlSegment[]) =>
  segments[0]?.path === 'build'
    ? {
        consumed: segments,
        posParams: {},
      }
    : null;

/**
 * The app's pages, by area (ADR-0039; the construction module of ADR-0037).
 * Lazy as a whole; the service worker prefetches every chunk, so it opens
 * with no signal once installed. The addresses follow `app-areas.ts`.
 */
export const BUILD_ROUTES: Routes = [
  {
    // An old `/build/...` link goes to where that page now is, with its
    // query and fragment.
    matcher: before,
    redirectTo: ({ url, queryParams, fragment }) =>
      inject(Router).createUrlTree(
        [movedFrom(url.slice(1).map((s) => s.path))],
        { queryParams, fragment: fragment ?? undefined },
      ),
  },
  {
    path: '',
    component: BuildLayout,
    data: { frame: true },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'today' },
      {
        path: 'today',
        loadComponent: () =>
          import('./home/build-home').then((m) => m.BuildHome),
      },
      // Tools are under Guides now (ADR-0052).
      { path: 'tools', pathMatch: 'full', redirectTo: 'guides' },
      ...(['visitors', 'site'] as const).map((area) => ({
        path: area,
        data: { area },
        loadComponent: () =>
          import('./area/area-screen').then((m) => m.AreaScreen),
      })),
      {
        // The guides hub: search, carry on, and the kinds (ADR-0040).
        path: 'guides',
        loadComponent: () =>
          import('./guides-hub/guides-hub').then((m) => m.GuidesHub),
      },
      {
        path: 'guides/do/:id',
        loadComponent: () =>
          import('./guides-hub/guide-runner').then((m) => m.GuideRunner),
      },
      {
        path: 'guides/library',
        loadComponent: () =>
          import('./library/library-screen').then((m) => m.LibraryScreen),
      },
      {
        path: 'guides/library/:id',
        loadComponent: () =>
          import('./library/item-screen').then((m) => m.ItemScreen),
      },
      {
        path: 'tools/stock',
        loadComponent: () =>
          import('./stock/stock-screen').then((m) => m.StockScreen),
      },
      {
        path: 'guides/build',
        loadComponent: () =>
          import('./guide/guide-screen').then((m) => m.GuideScreen),
      },
      {
        path: 'site/plan',
        loadComponent: () =>
          import('./plan/plan-screen').then((m) => m.PlanScreen),
      },
      {
        path: 'site/elements',
        loadComponent: () =>
          import('./elements/elements-screen').then((m) => m.ElementsScreen),
      },
      {
        path: 'site/elements/:id/file',
        loadComponent: () =>
          import('./file/element-file-screen').then((m) => m.ElementFileScreen),
      },
      {
        path: 'today/tasks',
        loadComponent: () =>
          import('./tasks/tasks-screen').then((m) => m.TasksScreen),
      },
      {
        // Who is where, and a nudge to them (ADR-0066). For everyone who
        // works here; who sees the places is the database's to say.
        path: 'today/teammates',
        loadComponent: () =>
          import('./teammates/teammates-screen').then((m) => m.TeammatesScreen),
      },
      {
        path: 'today/diary',
        loadComponent: () =>
          import('./diary/diary-screen').then((m) => m.DiaryScreen),
      },
      {
        path: 'site/palms',
        loadComponent: () =>
          import('./palms/palms-screen').then((m) => m.PalmsScreen),
      },
      {
        path: 'site/palms/:id',
        loadComponent: () =>
          import('./palms/palm-screen').then((m) => m.PalmScreen),
      },
      {
        path: 'tools/calc',
        loadComponent: () =>
          import('./calc/calc-screen').then((m) => m.CalcScreen),
      },
      {
        path: 'tools/measure',
        loadComponent: () =>
          import('./measure/measure-screen').then((m) => m.MeasureScreen),
      },
      {
        path: 'site/tests',
        loadComponent: () =>
          import('./tests/tests-screen').then((m) => m.TestsScreen),
      },
      {
        path: 'tools/weather',
        loadComponent: () =>
          import('./weather/build-weather-screen').then(
            (m) => m.BuildWeatherScreen,
          ),
      },
      {
        // The sign designer (ADR-0035, signs addendum): its words, the
        // pictograms and the PDF library load only here.
        path: 'site/signs',
        loadComponent: () =>
          import('./signs/signs-screen').then((m) => m.SignsScreen),
      },
      {
        path: 'site/signs/new/:templateId',
        loadComponent: () =>
          import('./signs/sign-editor').then((m) => m.SignEditor),
      },
      {
        // A set of the course's round station badges (`course` for now).
        path: 'site/signs/sets/:setId',
        loadComponent: () =>
          import('./signs/station-badges').then((m) => m.StationBadges),
      },
      {
        path: 'site/signs/:id',
        loadComponent: () =>
          import('./signs/sign-editor').then((m) => m.SignEditor),
      },
      {
        path: 'guides/howto',
        loadComponent: () =>
          import('./howto/howto-screen').then((m) => m.HowtoScreen),
      },
      {
        // One video on the app or the visitors' website.
        path: 'guides/howto/:id',
        loadComponent: () =>
          import('./howto/watch-screen').then((m) => m.WatchScreen),
      },
      {
        path: 'guides/knots',
        loadComponent: () =>
          import('./knots/knots-screen').then((m) => m.KnotsScreen),
      },
      {
        path: 'guides/knots/:knotId',
        loadComponent: () =>
          import('./knots/knot-screen').then((m) => m.KnotScreen),
      },
      {
        // The climbing walls (ADR-0037, climbing wall addendum): their
        // designer and the hold library load only here.
        path: 'site/walls',
        loadComponent: () =>
          import('./walls/walls-screen').then((m) => m.WallsScreen),
      },
      {
        path: 'site/walls/:wallId',
        loadComponent: () =>
          import('./walls/wall-editor').then((m) => m.WallEditor),
      },
      {
        // The park in 3D and the paintball fields (ADR-0037, 3D addendum):
        // three.js and their words load only here.
        path: 'site/park-3d',
        loadComponent: () =>
          import('./park3d/park-3d-screen').then((m) => m.Park3dScreen),
      },
      {
        path: 'site/paintball',
        loadComponent: () =>
          import('./paintball/paintball-screen').then((m) => m.PaintballScreen),
      },
      {
        path: 'site/paintball/:fieldId',
        loadComponent: () =>
          import('./paintball/field-editor').then((m) => m.FieldEditor),
      },
      {
        // Houses from the same kit of walls (ADR-0037, house addendum).
        path: 'site/houses',
        data: { use: 'house' },
        loadComponent: () =>
          import('./paintball/paintball-screen').then((m) => m.PaintballScreen),
      },
      {
        path: 'site/houses/:fieldId',
        loadComponent: () =>
          import('./paintball/field-editor').then((m) => m.FieldEditor),
      },
      {
        path: 'guides/safety',
        loadComponent: () =>
          import('./safety/safety-screen').then((m) => m.SafetyScreen),
      },
      {
        // Team and access (team addendum): the owner's, as on the server.
        path: 'team',
        canActivate: [allowedTo('staff.manage')],
        loadComponent: () =>
          import('./team/team-screen').then((m) => m.TeamScreen),
      },
      {
        // Who did what (ADR-0055): the audit log the database writes.
        path: 'team/log',
        canActivate: [allowedTo('staff.manage')],
        loadComponent: () =>
          import('./admin/log-screen').then((m) => m.LogScreen),
      },
      {
        // The server against the free plans, backups, errors, this phone.
        path: 'team/resources',
        canActivate: [allowedTo('staff.manage')],
        loadComponent: () =>
          import('./admin/resources-screen').then((m) => m.ResourcesScreen),
      },
      {
        // Everything planned, by day (ADR-0051): films, camps, bookings, the
        // open day and the team's own events.
        path: 'calendar',
        canActivate: [allowedTo('bookings.manage')],
        loadComponent: () =>
          import('./calendar/calendar-screen').then((m) => m.CalendarScreen),
      },
      {
        // The public website (ADR-0041): its content, then what visitors ask.
        path: 'website',
        canActivate: [allowedTo('site.manage')],
        canDeactivate: [askBeforeLeaving],
        loadComponent: () =>
          import('./website/website-screen').then((m) => m.WebsiteScreen),
      },
      {
        path: 'requests',
        canActivate: [allowedTo('bookings.manage')],
        loadComponent: () =>
          import('./website/requests-screen').then((m) => m.RequestsScreen),
      },
      {
        // Movie nights (ADR-0039, the first park page back): the film, the
        // time, the capacity and the licence; the door count on the night.
        path: 'screenings',
        canActivate: [allowedTo('screenings.manage')],
        loadComponent: () =>
          import('../screenings/screenings-screen').then(
            (m) => m.ScreeningsScreen,
          ),
      },
      {
        // One film: its facts, the website, who booked, its tickets
        // (ADR-0052).
        path: 'screenings/:id',
        canActivate: [allowedTo('screenings.manage')],
        canDeactivate: [askBeforeLeaving],
        loadComponent: () =>
          import('./film/film-screen').then((m) => m.FilmScreen),
      },
      {
        // Movie tickets checked at the gate, offline first (ADR-0045): the
        // nights to get ready, then one night's scanner.
        path: 'gate',
        canActivate: [allowedTo('tickets.scan')],
        loadComponent: () =>
          import('./gate/gate-screen').then((m) => m.GateScreen),
      },
      {
        path: 'gate/:screeningId',
        canActivate: [allowedTo('tickets.scan')],
        loadComponent: () =>
          import('./gate/gate-night-screen').then((m) => m.GateNightScreen),
      },
      {
        // Camping (ADR-0050): the camps and the site's settings, then one
        // camp with its people, tents, plan and roll call.
        path: 'camps',
        canActivate: [allowedTo('camps.manage')],
        canDeactivate: [askBeforeLeaving],
        loadComponent: () =>
          import('./camps/camps-screen').then((m) => m.CampsScreen),
      },
      {
        path: 'camps/:id',
        canActivate: [allowedTo('camps.manage')],
        loadComponent: () =>
          import('./camps/camp-screen').then((m) => m.CampScreen),
      },
      {
        // Courses (ADR-0056): the dates and who asks, what is taught, one
        // course to write, then one date with its people.
        path: 'courses',
        canActivate: [allowedTo('courses.manage')],
        loadComponent: () =>
          import('./courses/courses-screen').then((m) => m.CoursesScreen),
      },
      {
        path: 'courses/course/:id',
        canActivate: [allowedTo('courses.manage')],
        canDeactivate: [askBeforeLeaving],
        loadComponent: () =>
          import('./courses/course-editor').then((m) => m.CourseEditor),
      },
      {
        path: 'courses/:id',
        canActivate: [allowedTo('courses.manage')],
        loadComponent: () =>
          import('./courses/session-screen').then((m) => m.SessionScreen),
      },
      {
        // Told on this phone when someone books (feature 17, ADR-0049) or
        // when a teammate nudges (ADR-0066): so for the whole team.
        path: 'notifications',
        loadComponent: () =>
          import('./notifications/notifications-screen').then(
            (m) => m.NotificationsScreen,
          ),
      },
      {
        path: 'guides/safety/:guideId',
        loadComponent: () =>
          import('./safety/guide-screen').then((m) => m.GuideScreen),
      },
      ...OWN_PAGES,
    ],
  },
];
