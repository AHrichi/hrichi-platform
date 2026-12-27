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
        path: 'counter',
        loadComponent: () =>
          import('../screens/staff/staff-screen').then((m) => m.StaffScreen),
      },
    ],
  },
];
