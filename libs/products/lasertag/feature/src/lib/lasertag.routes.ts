import type { Routes } from '@angular/router';
import { resumeDemo } from './demo/demo-mode';
import { ClaimScreen } from './screens/claim/claim-screen';
import { WelcomeScreen } from './screens/welcome/welcome-screen';
import { BarqShell } from './shell/barq-shell';
// In the first download: the TV's page and the counter share it, and as a
// piece of its own it made the TV wait for one more round trip.
import './state/lobby-name';
import { opened } from './state/venue-today';

/**
 * BARQ's screens. The badge opens without a connection, so it isn't lazy;
 * sign-up, recovery and the staff counter load on demand. Pages of a
 * feature that the manager hasn't opened yet say so (ADR-0070).
 */
export const LASERTAG_ROUTES: Routes = [
  // The lobby TV: full screen, outside the app's frame, no sign-in.
  {
    path: 'lobby',
    loadComponent: () =>
      import('./screens/lobby/lobby-screen').then((m) => m.LobbyScreen),
  },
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
      {
        path: 'staff',
        loadChildren: () =>
          import('./team/team.routes').then((m) => m.TEAM_ROUTES),
      },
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
