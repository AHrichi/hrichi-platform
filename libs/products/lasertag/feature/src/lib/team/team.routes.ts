import type { Routes } from '@angular/router';
import { TodayPage } from './pages/today-page';
import { TeamFrame } from './team-frame';

/** The team's pages, inside their frame. Addresses match `TEAM_PAGES`. */
export const TEAM_ROUTES: Routes = [
  {
    path: '',
    component: TeamFrame,
    children: [
      { path: '', component: TodayPage },
      {
        path: 'way',
        loadComponent: () => import('./way/way-page').then((m) => m.WayPage),
      },
      {
        path: 'counter',
        loadComponent: () =>
          import('../screens/staff/staff-screen').then((m) => m.StaffScreen),
      },
      {
        path: 'arena',
        loadComponent: () =>
          import('./arena/arena-page').then((m) => m.ArenaPage),
      },
      {
        path: 'arena/plan',
        loadComponent: () =>
          import('./arena/plan-page').then((m) => m.ArenaPlanPage),
      },
      {
        path: 'arena/simulator',
        loadComponent: () =>
          import('./arena/simulator-page').then((m) => m.SimulatorPage),
      },
      {
        path: 'arena/light',
        loadComponent: () =>
          import('./arena/light-page').then((m) => m.LightPage),
      },
      {
        path: 'arena/materials',
        loadComponent: () =>
          import('./arena/materials-page').then((m) => m.MaterialsPage),
      },
      {
        path: 'arena/themes',
        loadComponent: () =>
          import('./arena/themes-page').then((m) => m.ThemesPage),
      },
      {
        path: 'workshop',
        loadComponent: () =>
          import('./pages/workshop-page').then((m) => m.WorkshopPage),
      },
      {
        path: 'workshop/shot',
        loadComponent: () =>
          import('./pages/shot-page').then((m) => m.ShotPage),
      },
      {
        path: 'workshop/parts',
        loadComponent: () =>
          import('./pages/parts-page').then((m) => m.PartsPage),
      },
      {
        path: 'workshop/wiring',
        loadComponent: () =>
          import('./pages/wiring-page').then((m) => m.WiringPage),
      },
      {
        path: 'workshop/shell',
        loadComponent: () =>
          import('./pages/shell-page').then((m) => m.ShellPage),
      },
      {
        path: 'workshop/test',
        loadComponent: () =>
          import('./pages/test-page').then((m) => m.GearTestPage),
      },
      {
        path: 'guides',
        loadComponent: () =>
          import('./pages/guides-page').then((m) => m.GuidesPage),
      },
      {
        path: 'guides/:id',
        loadComponent: () =>
          import('./pages/guide-run-page').then((m) => m.GuideRunPage),
      },
      {
        path: 'venue',
        loadComponent: () =>
          import('./pages/venue-page').then((m) => m.VenuePage),
      },
      {
        path: 'venue/events',
        loadComponent: () =>
          import('./events/events-page').then((m) => m.EventsPage),
      },
      {
        path: 'venue/events/:id',
        loadComponent: () =>
          import('./events/event-page').then((m) => m.EventPage),
      },
      {
        path: 'venue/events/:id/tournament',
        loadComponent: () =>
          import('./events/tournament-page').then((m) => m.TournamentPage),
      },
      {
        path: 'venue/launch',
        loadComponent: () =>
          import('./events/launch-page').then((m) => m.LaunchPage),
      },
    ],
  },
];
