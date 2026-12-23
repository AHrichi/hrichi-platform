import type { Routes } from '@angular/router';
import { ChecklistScreen } from '../checklist/checklist-screen';
import { EmergencyScreen } from '../emergency/emergency-screen';
import { StatusBoard } from '../board/status-board';
import { allowedTo } from './guards';
import { askBeforeLeaving } from '../build/shared/unsaved';

/**
 * Running the park: the status board, checklists, wind, rota, registers,
 * incidents, movie nights and the owner's park screens (ADR-0035). Switched
 * off in this version (ADR-0039): they load only while the app's focus is
 * `park` (the demo park the tour videos are recorded from), and come back
 * one at a time, each as a page in `build/app-areas.ts`. Every screen needs
 * its permission; the database checks it again.
 */
export const PARK_SCREENS: Routes = [
  { path: '', component: StatusBoard },
  { path: 'emergency', component: EmergencyScreen },
  {
    path: 'checklist/:activityId/:kind',
    component: ChecklistScreen,
    canActivate: [allowedTo('checks.record')],
  },
  {
    path: 'wind',
    canActivate: [allowedTo('wind.record')],
    loadComponent: () =>
      import('../inputs/wind-screen').then((m) => m.WindScreen),
  },
  {
    path: 'clear/:activityId',
    canActivate: [allowedTo('checks.clear')],
    loadComponent: () =>
      import('../inputs/clearance-screen').then((m) => m.ClearanceScreen),
  },
  {
    path: 'rota',
    canActivate: [allowedTo('rota.manage')],
    loadComponent: () =>
      import('../inputs/rota-screen').then((m) => m.RotaScreen),
  },
  {
    path: 'equipment',
    loadComponent: () =>
      import('../register/equipment-screen').then((m) => m.EquipmentScreen),
  },
  {
    path: 'inspections',
    loadComponent: () =>
      import('../register/inspections-screen').then((m) => m.InspectionsScreen),
  },
  {
    path: 'qualifications',
    loadComponent: () =>
      import('../qualifications/qualifications-screen').then(
        (m) => m.QualificationsScreen,
      ),
  },
  {
    path: 'rides',
    loadComponent: () =>
      import('../rides/rides-screen').then((m) => m.RidesScreen),
  },
  {
    path: 'park',
    loadComponent: () =>
      import('../park-info/park-info-screen').then((m) => m.ParkInfoScreen),
  },
  {
    path: 'forecast',
    loadComponent: () =>
      import('../weather/forecast-screen').then((m) => m.ForecastScreen),
  },
  {
    path: 'screenings',
    loadComponent: () =>
      import('../screenings/screenings-screen').then((m) => m.ScreeningsScreen),
  },
  {
    path: 'screenings/:id',
    canDeactivate: [askBeforeLeaving],
    loadComponent: () =>
      import('../build/film/film-screen').then((m) => m.FilmScreen),
  },
  {
    path: 'incidents',
    loadComponent: () =>
      import('../incidents/incidents-screen').then((m) => m.IncidentsScreen),
  },
  {
    path: 'incidents/new',
    canActivate: [allowedTo('checks.record')],
    loadComponent: () =>
      import('../incidents/report-screen').then((m) => m.ReportScreen),
  },
  {
    path: 'incidents/:id',
    loadComponent: () =>
      import('../incidents/incident-screen').then((m) => m.IncidentScreen),
  },
  {
    path: 'admin/activities',
    canActivate: [allowedTo('activities.manage')],
    loadComponent: () =>
      import('../admin/activity-editor').then((m) => m.ActivityEditor),
  },
  {
    path: 'admin/dashboard',
    canActivate: [allowedTo('staff.manage')],
    loadComponent: () =>
      import('../admin/dashboard-screen').then((m) => m.DashboardScreen),
  },
  {
    path: 'admin/park',
    canActivate: [allowedTo('activities.manage')],
    loadComponent: () =>
      import('../admin/park-editor').then((m) => m.ParkEditor),
  },
  {
    path: 'admin/emergency',
    canActivate: [allowedTo('activities.manage')],
    loadComponent: () =>
      import('../admin/emergency-editor').then((m) => m.EmergencyEditor),
  },
  {
    path: 'admin/checklists',
    canActivate: [allowedTo('activities.manage')],
    loadComponent: () =>
      import('../admin/checklist-editor').then((m) => m.ChecklistEditor),
  },
  {
    // Everyone sees their own phone's queue; the server part is
    // the owner's (staff.manage), and the database checks it.
    path: 'admin/health',
    loadComponent: () =>
      import('../admin/health-screen').then((m) => m.HealthScreen),
  },
  {
    path: 'admin/audit',
    canActivate: [allowedTo('staff.manage')],
    loadComponent: () =>
      import('../admin/audit-screen').then((m) => m.AuditScreen),
  },
  {
    path: 'admin/staff',
    canActivate: [allowedTo('staff.manage')],
    loadComponent: () =>
      import('../account/staff-screen').then((m) => m.StaffScreen),
  },
];
