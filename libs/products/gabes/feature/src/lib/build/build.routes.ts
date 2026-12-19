import type { Routes } from '@angular/router';
import { allowedTo } from '../park/guards';
import { BuildLayout } from './build-layout';

/**
 * The construction module (ADR-0037), lazy as a whole. The service worker
 * prefetches every chunk, so it opens with no signal once installed.
 */
export const BUILD_ROUTES: Routes = [
  {
    path: '',
    component: BuildLayout,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./home/build-home').then((m) => m.BuildHome),
      },
      {
        path: 'library',
        loadComponent: () =>
          import('./library/library-screen').then((m) => m.LibraryScreen),
      },
      {
        path: 'library/:id',
        loadComponent: () =>
          import('./library/item-screen').then((m) => m.ItemScreen),
      },
      {
        path: 'stock',
        loadComponent: () =>
          import('./stock/stock-screen').then((m) => m.StockScreen),
      },
      {
        path: 'guide',
        loadComponent: () =>
          import('./guide/guide-screen').then((m) => m.GuideScreen),
      },
      {
        path: 'plan',
        loadComponent: () =>
          import('./plan/plan-screen').then((m) => m.PlanScreen),
      },
      {
        path: 'elements',
        loadComponent: () =>
          import('./elements/elements-screen').then((m) => m.ElementsScreen),
      },
      {
        path: 'elements/:id/file',
        loadComponent: () =>
          import('./file/element-file-screen').then((m) => m.ElementFileScreen),
      },
      {
        path: 'diary',
        loadComponent: () =>
          import('./diary/diary-screen').then((m) => m.DiaryScreen),
      },
      {
        path: 'palms',
        loadComponent: () =>
          import('./palms/palms-screen').then((m) => m.PalmsScreen),
      },
      {
        path: 'palms/:id',
        loadComponent: () =>
          import('./palms/palm-screen').then((m) => m.PalmScreen),
      },
      {
        path: 'calc',
        loadComponent: () =>
          import('./calc/calc-screen').then((m) => m.CalcScreen),
      },
      {
        path: 'measure',
        loadComponent: () =>
          import('./measure/measure-screen').then((m) => m.MeasureScreen),
      },
      {
        path: 'tests',
        loadComponent: () =>
          import('./tests/tests-screen').then((m) => m.TestsScreen),
      },
      {
        path: 'weather',
        loadComponent: () =>
          import('./weather/build-weather-screen').then(
            (m) => m.BuildWeatherScreen,
          ),
      },
      {
        // The sign designer (ADR-0035, signs addendum): its words, the
        // pictograms and the PDF library load only here.
        path: 'signs',
        loadComponent: () =>
          import('./signs/signs-screen').then((m) => m.SignsScreen),
      },
      {
        path: 'signs/new/:templateId',
        loadComponent: () =>
          import('./signs/sign-editor').then((m) => m.SignEditor),
      },
      {
        path: 'signs/:id',
        loadComponent: () =>
          import('./signs/sign-editor').then((m) => m.SignEditor),
      },
      {
        path: 'howto',
        loadComponent: () =>
          import('./howto/howto-screen').then((m) => m.HowtoScreen),
      },
      {
        path: 'knots',
        loadComponent: () =>
          import('./knots/knots-screen').then((m) => m.KnotsScreen),
      },
      {
        path: 'knots/:knotId',
        loadComponent: () =>
          import('./knots/knot-screen').then((m) => m.KnotScreen),
      },
      {
        // The climbing walls (ADR-0037, climbing wall addendum): their
        // designer and the hold library load only here.
        path: 'walls',
        loadComponent: () =>
          import('./walls/walls-screen').then((m) => m.WallsScreen),
      },
      {
        path: 'walls/:wallId',
        loadComponent: () =>
          import('./walls/wall-editor').then((m) => m.WallEditor),
      },
      {
        // The park in 3D and the paintball fields (ADR-0037, 3D addendum):
        // three.js and their words load only here.
        path: 'park-3d',
        loadComponent: () =>
          import('./park3d/park-3d-screen').then((m) => m.Park3dScreen),
      },
      {
        path: 'paintball',
        loadComponent: () =>
          import('./paintball/paintball-screen').then((m) => m.PaintballScreen),
      },
      {
        path: 'paintball/:fieldId',
        loadComponent: () =>
          import('./paintball/field-editor').then((m) => m.FieldEditor),
      },
      {
        // Houses from the same kit of walls (ADR-0037, house addendum).
        path: 'houses',
        data: { use: 'house' },
        loadComponent: () =>
          import('./paintball/paintball-screen').then((m) => m.PaintballScreen),
      },
      {
        path: 'houses/:fieldId',
        loadComponent: () =>
          import('./paintball/field-editor').then((m) => m.FieldEditor),
      },
      {
        path: 'safety',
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
        path: 'safety/:guideId',
        loadComponent: () =>
          import('./safety/guide-screen').then((m) => m.GuideScreen),
      },
    ],
  },
];
