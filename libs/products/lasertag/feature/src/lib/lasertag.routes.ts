import type { Routes } from '@angular/router';
import { resumeDemo } from './demo/demo-mode';
import { ClaimScreen } from './screens/claim/claim-screen';
import { WelcomeScreen } from './screens/welcome/welcome-screen';
import { BarqShell } from './shell/barq-shell';

/**
 * BARQ's screens. The badge opens without a connection, so it isn't lazy;
 * sign-up, recovery and the staff counter load on demand.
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
        loadComponent: () =>
          import('./screens/staff/staff-screen').then((m) => m.StaffScreen),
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
        loadComponent: () =>
          import('./screens/progress/progress-screen').then(
            (m) => m.ProgressScreen,
          ),
      },
      {
        path: 'leaderboard',
        loadComponent: () =>
          import('./screens/board/board-screen').then((m) => m.BoardScreen),
      },
      {
        path: 'friends',
        loadComponent: () =>
          import('./screens/friends/friends-screen').then(
            (m) => m.FriendsScreen,
          ),
      },
      {
        path: 'clan',
        loadComponent: () =>
          import('./screens/clans/clan-home-screen').then(
            (m) => m.ClanHomeScreen,
          ),
      },
      {
        path: 'clans/:tag',
        loadComponent: () =>
          import('./screens/clans/clan-screen').then((m) => m.ClanScreen),
      },
      {
        path: 'meetings/:id',
        loadComponent: () =>
          import('./screens/meeting/meeting-screen').then(
            (m) => m.MeetingScreen,
          ),
      },
      {
        path: 'book',
        loadComponent: () =>
          import('./screens/book/book-screen').then((m) => m.BookScreen),
      },
      {
        path: 'bookings',
        loadComponent: () =>
          import('./screens/bookings/bookings-screen').then(
            (m) => m.BookingsScreen,
          ),
      },
      {
        path: 'bookings/:id',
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
        path: 'family',
        loadComponent: () =>
          import('./screens/family/family-screen').then((m) => m.FamilyScreen),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
