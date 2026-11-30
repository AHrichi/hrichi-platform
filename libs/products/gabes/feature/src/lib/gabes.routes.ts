import type { Routes } from '@angular/router';
import { StatusBoard } from './board/status-board';
import { ChecklistScreen } from './checklist/checklist-screen';
import { GabesShell } from './shell/gabes-shell';

/**
 * The team app's screens. The board and the checklists are in the first
 * bundle: staff open them most, and they must work with no signal. The
 * admin screens load on demand.
 */
export const GABES_ROUTES: Routes = [
  {
    path: '',
    component: GabesShell,
    children: [
      { path: '', component: StatusBoard },
      {
        path: 'checklist/:activityId/:kind',
        component: ChecklistScreen,
      },
      {
        path: 'admin/checklists',
        loadComponent: () =>
          import('./admin/checklist-editor').then((m) => m.ChecklistEditor),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
