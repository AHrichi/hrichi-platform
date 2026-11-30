import type { Routes } from '@angular/router';
import { StatusBoard } from './board/status-board';
import { GabesShell } from './shell/gabes-shell';

/**
 * The team app's screens. The status board is in the first bundle: it is
 * the screen staff open most, and it must draw offline.
 */
export const GABES_ROUTES: Routes = [
  {
    path: '',
    component: GabesShell,
    children: [
      { path: '', component: StatusBoard },
      { path: '**', redirectTo: '' },
    ],
  },
];
