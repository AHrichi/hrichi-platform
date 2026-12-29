import type { Routes } from '@angular/router';
import { resumeDemo } from './demo/demo-mode';
import { provideBarqWords } from './i18n/barq-i18n';
import { ClaimScreen } from './screens/claim/claim-screen';
import { WelcomeScreen } from './screens/welcome/welcome-screen';
import { BarqShell } from './shell/barq-shell';
import { BARQ_APP, type BarqApp } from './state/barq-app';
import { opened } from './state/venue-today';

/** The players' app (ADR-0072). */
export const PLAYERS_APP: BarqApp = {
  side: 'players',
  demo: 'player',
  home: '/badge',
  asks: (path) => /^\/events(\/[0-9a-f-]{36})?$/.test(path),
  tour: () => import('./tours/player-tour').then((m) => m.PLAYER),
};

export const providePlayersApp = () => [
  { provide: BARQ_APP, useValue: PLAYERS_APP },
  provideBarqWords(),
];

/** The team's pages were here once: their links go on to the team's app. */
const moved = () =>
  import('./screens/moved/moved-screen').then((m) => m.MovedScreen);

/**
 * The players' screens. The badge opens without a connection; sign-up and
 * recovery load on demand. Pages of a feature that the manager hasn't
 * opened yet say so (ADR-0070).
 */
export const LASERTAG_ROUTES: Routes = [
  {
    path: '',
    component: BarqShell,
    canActivate: [resumeDemo],
    children: [
      { path: '', component: WelcomeScreen },
      {
        path: 'demo',
        loadComponent: () =>
          import('./demo/demo-screen').then((m) => m.DemoScreen),
      },
      // The service worker keeps every screen on the phone, so the badge
      // still opens offline though it loads on demand.
      {
        path: 'badge',
        loadComponent: () =>
          import('./screens/badge/badge-screen').then((m) => m.BadgeScreen),
      },
      // A guest's QR opens here: in the first bundle, it draws at once.
      { path: 'claim', component: ClaimScreen },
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
      { path: 'staff', children: [{ path: '**', loadComponent: moved }] },
      { path: 'lobby', loadComponent: moved },
      {
        path: 'games',
        loadComponent: () =>
          import('./screens/games/games-screen').then((m) => m.GamesScreen),
      },
      {
        path: 'games/:id',
        loadComponent: () =>
          import('./screens/games/game-screen').then((m) => m.GameScreen),
      },
      {
        path: 'progress',
        canActivate: [opened('progress')],
        loadComponent: () =>
          import('./screens/progress/progress-screen').then(
            (m) => m.ProgressScreen,
          ),
      },
      {
        path: 'leaderboard',
        canActivate: [opened('leaderboard')],
        loadComponent: () =>
          import('./screens/board/board-screen').then((m) => m.BoardScreen),
      },
      {
        path: 'friends',
        canActivate: [opened('friends')],
        loadComponent: () =>
          import('./screens/friends/friends-screen').then(
            (m) => m.FriendsScreen,
          ),
      },
      {
        path: 'clan',
        canActivate: [opened('clans')],
        loadComponent: () =>
          import('./screens/clans/clan-home-screen').then(
            (m) => m.ClanHomeScreen,
          ),
      },
      {
        path: 'clans/:tag',
        canActivate: [opened('clans')],
        loadComponent: () =>
          import('./screens/clans/clan-screen').then((m) => m.ClanScreen),
      },
      {
        path: 'meetings/:id',
        canActivate: [opened('clans')],
        loadComponent: () =>
          import('./screens/meeting/meeting-screen').then(
            (m) => m.MeetingScreen,
          ),
      },
      {
        path: 'book',
        canActivate: [opened('booking')],
        loadComponent: () =>
          import('./screens/book/book-screen').then((m) => m.BookScreen),
      },
      {
        path: 'bookings',
        canActivate: [opened('booking')],
        loadComponent: () =>
          import('./screens/bookings/bookings-screen').then(
            (m) => m.BookingsScreen,
          ),
      },
      {
        path: 'bookings/:id',
        canActivate: [opened('booking')],
        loadComponent: () =>
          import('./screens/bookings/bookings-screen').then(
            (m) => m.BookingsScreen,
          ),
      },
      {
        path: 'inbox',
        loadComponent: () =>
          import('./screens/inbox/inbox-screen').then((m) => m.InboxScreen),
      },
      {
        path: 'events',
        loadComponent: () =>
          import('./screens/events/events-screen').then((m) => m.EventsScreen),
      },
      {
        path: 'events/:id',
        loadComponent: () =>
          import('./screens/events/event-screen').then((m) => m.EventScreen),
      },
      {
        path: 'family',
        loadComponent: () =>
          import('./screens/family/family-screen').then((m) => m.FamilyScreen),
      },
      {
        path: 'soon/:feature',
        loadComponent: () =>
          import('./screens/soon/soon-screen').then((m) => m.SoonScreen),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
