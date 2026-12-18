import type { Route } from '@angular/router';
import { focusLockGuard } from './library/focus-lock';
import { ReadScreen } from './library/read-screen';
import { StudyScreen } from './library/study-screen';
import { WatchScreen } from './library/watch-screen';
import { JobsScreen } from './screens/jobs';
import { LearnScreen } from './screens/learn';
import { PlanScreen } from './screens/plan';
import { ProgressScreen } from './screens/progress';
import { ReviewScreen } from './screens/review';
import { TodayScreen } from './screens/today';
import { WeekScreen } from './screens/week';
import { StudyShell } from './shell/study-shell';

/**
 * Study Track's views inside its shell (ADR-0034): six, and Review
 * (ADR-0038); and the library's three.
 */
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
      // Cards to recall, on a spaced schedule (ADR-0038).
      {
        path: 'review',
        component: ReviewScreen,
        title: 'Review · Study Track',
      },
      // A book's PDF and a YouTube course, studied in the app (ADR-0036).
      // A locked session asks before its view is left (ADR-0038).
      {
        path: 'read/:id',
        component: ReadScreen,
        title: 'Read · Study Track',
        canDeactivate: [focusLockGuard],
      },
      {
        path: 'watch/:id',
        component: WatchScreen,
        title: 'Watch · Study Track',
        canDeactivate: [focusLockGuard],
      },
      // Any other material: its link, the timer and the notes for it.
      {
        path: 'study/:id',
        component: StudyScreen,
        title: 'Study · Study Track',
        canDeactivate: [focusLockGuard],
      },
      { path: '**', redirectTo: 'today' },
    ],
  },
];
