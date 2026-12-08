import type { Route } from '@angular/router';
import { JobsScreen } from './screens/jobs';
import { LearnScreen } from './screens/learn';
import { PlanScreen } from './screens/plan';
import { ProgressScreen } from './screens/progress';
import { TodayScreen } from './screens/today';
import { WeekScreen } from './screens/week';
import { StudyShell } from './shell/study-shell';

/** Study Track's six views inside its shell (ADR-0034). */
export const STUDYTRACK_ROUTES: Route[] = [
  {
    path: '',
    component: StudyShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'today' },
      { path: 'today', component: TodayScreen, title: 'Today · Study Track' },
      { path: 'week', component: WeekScreen, title: 'Week · Study Track' },
      { path: 'learn', component: LearnScreen, title: 'Learn · Study Track' },
      { path: 'plan', component: PlanScreen, title: 'Plan · Study Track' },
      {
        path: 'progress',
        component: ProgressScreen,
        title: 'Progress · Study Track',
      },
      { path: 'jobs', component: JobsScreen, title: 'Jobs · Study Track' },
      { path: '**', redirectTo: 'today' },
    ],
  },
];
