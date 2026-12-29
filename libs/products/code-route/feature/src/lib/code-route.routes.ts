import type { Routes } from '@angular/router';

/** The app's pages. Relative links only: the portfolio mounts them too. */
export const CODE_ROUTE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./shell/route-shell').then((m) => m.RouteShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./screens/home-screen').then((m) => m.HomeScreen),
      },
      {
        path: 'drive',
        loadComponent: () =>
          import('./screens/drive-screen').then((m) => m.DriveScreen),
      },
      {
        path: 'drive/quick',
        loadComponent: () =>
          import('./screens/quick-screen').then((m) => m.QuickScreen),
      },
      {
        path: 'drive/:id',
        loadComponent: () =>
          import('./screens/lesson-screen').then((m) => m.LessonScreen),
      },
      {
        path: 'garage',
        loadComponent: () =>
          import('./screens/garage-screen').then((m) => m.GarageScreen),
      },
      {
        path: 'progress',
        loadComponent: () =>
          import('./screens/progress-screen').then((m) => m.ProgressScreen),
      },
      {
        path: 'course',
        loadComponent: () =>
          import('./screens/course-screen').then((m) => m.CourseScreen),
      },
      {
        path: 'course/:id',
        loadComponent: () =>
          import('./screens/chapter-screen').then((m) => m.ChapterScreen),
      },
      {
        path: 'tests',
        loadComponent: () =>
          import('./screens/tests-screen').then((m) => m.TestsScreen),
      },
      {
        path: 'tests/crossroads',
        loadComponent: () =>
          import('./screens/crossroads-screen').then((m) => m.CrossroadsScreen),
      },
      {
        path: 'tests/cards',
        loadComponent: () =>
          import('./screens/cards-screen').then((m) => m.CardsScreen),
      },
      {
        path: 'tests/videos',
        loadComponent: () =>
          import('./screens/videos-screen').then((m) => m.VideosScreen),
      },
      {
        path: 'tests/:kind',
        loadComponent: () =>
          import('./screens/exam-screen').then((m) => m.ExamScreen),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
