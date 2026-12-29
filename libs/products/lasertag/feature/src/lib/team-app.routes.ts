import { type Provider, provideEnvironmentInitializer } from '@angular/core';
import type { Routes } from '@angular/router';
import { resumeDemo } from './demo/demo-mode';
import { provideBarqWords } from './i18n/barq-i18n';
import { TeamShell } from './shell/team-shell';
import { BARQ_APP, type BarqApp } from './state/barq-app';
import { deviceStorage, unpackKept } from './state/carry';
// In the first download: the TV's page and the counter share it, and as a
// piece of its own it made the TV wait for one more round trip.
import './state/lobby-name';
import { TodayPage } from './team/pages/today-page';
import { ArenaPage } from './team/arena/arena-page';
import { TeamFrame } from './team/team-frame';
import { insideOf, TEAM_PAGES } from './team/team-map';

/** The team's app (ADR-0072). */
export const TEAM_APP: BarqApp = {
  side: 'team',
  demo: 'manager',
  home: '/',
  asks: (path) =>
    TEAM_PAGES.some((page) => page.path === path) ||
    (/^(\/[a-z0-9-]+)+$/.test(path) && insideOf(path) !== null),
  tour: () => import('./tours/team-tour').then((m) => m.TEAM),
};

export const provideTeamApp = () => [
  { provide: BARQ_APP, useValue: TEAM_APP } satisfies Provider,
  provideEnvironmentInitializer(takeKept),
  provideBarqWords(),
];

/** Before any page reads what is kept here: see `state/carry.ts`. */
function takeKept(): void {
  const { location, history } = globalThis;
  const rest = location && unpackKept(location.hash, deviceStorage());
  if (typeof rest !== 'string') return;
  history.replaceState(null, '', location.pathname + location.search + rest);
}

/**
 * The team's screens. Addresses match `TEAM_PAGES`; the lobby TV is here
 * because it listens to the counter, which only works at one address.
 */
export const TEAM_APP_ROUTES: Routes = [
  // The lobby TV: full screen, outside the app's frame, no sign-in.
  {
    path: 'lobby',
    loadComponent: () =>
      import('./screens/lobby/lobby-screen').then((m) => m.LobbyScreen),
  },
  {
    path: '',
    component: TeamShell,
    canActivate: [resumeDemo],
    children: [
      {
        path: 'demo',
        loadComponent: () =>
          import('./demo/demo-screen').then((m) => m.DemoScreen),
      },
      {
        path: 'join',
        loadComponent: () =>
          import('./screens/join/join-screen').then((m) => m.JoinScreen),
      },
      {
        path: 'recover',
        loadComponent: () =>
          import('./screens/recover/recover-screen').then(
            (m) => m.RecoverScreen,
          ),
      },
      {
        path: '',
        component: TeamFrame,
        children: [
          { path: '', component: TodayPage },
          {
            path: 'way',
            loadComponent: () =>
              import('./team/way/way-page').then((m) => m.WayPage),
          },
          {
            path: 'counter',
            loadComponent: () =>
              import('./screens/staff/staff-screen').then((m) => m.StaffScreen),
          },
          // A tab people open first, and what its pages share: no second trip.
          { path: 'arena', component: ArenaPage },
          {
            path: 'arena/plan',
            loadComponent: () =>
              import('./team/arena/plan-page').then((m) => m.ArenaPlanPage),
          },
          {
            path: 'arena/simulator',
            loadComponent: () =>
              import('./team/arena/simulator-page').then(
                (m) => m.SimulatorPage,
              ),
          },
          {
            path: 'arena/light',
            loadComponent: () =>
              import('./team/arena/light-page').then((m) => m.LightPage),
          },
          {
            path: 'arena/materials',
            loadComponent: () =>
              import('./team/arena/materials-page').then(
                (m) => m.MaterialsPage,
              ),
          },
          {
            path: 'arena/themes',
            loadComponent: () =>
              import('./team/arena/themes-page').then((m) => m.ThemesPage),
          },
          {
            path: 'workshop',
            loadComponent: () =>
              import('./team/pages/workshop-page').then((m) => m.WorkshopPage),
          },
          {
            path: 'workshop/shot',
            loadComponent: () =>
              import('./team/pages/shot-page').then((m) => m.ShotPage),
          },
          {
            path: 'workshop/parts',
            loadComponent: () =>
              import('./team/pages/parts-page').then((m) => m.PartsPage),
          },
          {
            path: 'workshop/wiring',
            loadComponent: () =>
              import('./team/pages/wiring-page').then((m) => m.WiringPage),
          },
          {
            path: 'workshop/shell',
            loadComponent: () =>
              import('./team/pages/shell-page').then((m) => m.ShellPage),
          },
          {
            path: 'workshop/test',
            loadComponent: () =>
              import('./team/pages/test-page').then((m) => m.GearTestPage),
          },
          {
            path: 'guides',
            loadComponent: () =>
              import('./team/pages/guides-page').then((m) => m.GuidesPage),
          },
          {
            path: 'guides/words',
            loadComponent: () =>
              import('./team/pages/words-page').then((m) => m.WordsPage),
          },
          {
            path: 'guides/:id',
            loadComponent: () =>
              import('./team/pages/guide-run-page').then((m) => m.GuideRunPage),
          },
          {
            path: 'venue',
            loadComponent: () =>
              import('./team/pages/venue-page').then((m) => m.VenuePage),
          },
          {
            path: 'venue/events',
            loadComponent: () =>
              import('./team/events/events-page').then((m) => m.EventsPage),
          },
          {
            path: 'venue/events/:id',
            loadComponent: () =>
              import('./team/events/event-page').then((m) => m.EventPage),
          },
          {
            path: 'venue/events/:id/tournament',
            loadComponent: () =>
              import('./team/events/tournament-page').then(
                (m) => m.TournamentPage,
              ),
          },
          {
            path: 'venue/launch',
            loadComponent: () =>
              import('./team/events/launch-page').then((m) => m.LaunchPage),
          },
          {
            path: 'venue/project',
            loadComponent: () =>
              import('./team/keeping/project-page').then((m) => m.ProjectPage),
          },
          {
            path: 'venue/app',
            loadComponent: () =>
              import('./team/keeping/app-page').then((m) => m.AppPage),
          },
        ],
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
