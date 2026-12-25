import type { Route } from '@angular/router';
import { focusLockGuard } from './library/focus-lock';
import { siteGuard, SiteScreen } from './library/open-site';
import { studyLmGuard, StudyLmScreen } from './library/open-study-lm';
import { JobsScreen } from './screens/jobs';
import { LearnScreen } from './screens/learn';
import { PlanScreen } from './screens/plan';
import { ProgressScreen } from './screens/progress';
import { ReviewScreen } from './screens/review';
import { RoadmapScreen } from './screens/roadmap';
import { TodayScreen } from './screens/today';
import { WeekScreen } from './screens/week';
import { StudyShell } from './shell/study-shell';

/**
 * Study Track's views inside its shell (ADR-0034): six, Review (ADR-0038)
 * and the Roadmap (ADR-0059); and the library's five, where materials are
 * studied (ADR-0036, ADR-0060).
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
      // One application: what it asks for next, and what was sent (ADR-0063).
      // It loads when opened, like the reader below.
      {
        path: 'jobs/:id',
        loadComponent: () =>
          import('./jobs/job-screen').then((m) => m.JobScreen),
        title: 'Application · Study Track',
      },
      // Cards to recall, on a spaced schedule (ADR-0038).
      {
        path: 'review',
        component: ReviewScreen,
        title: 'Review · Study Track',
      },
      // The plan as a map: skills, gates and job titles (ADR-0059).
      {
        path: 'roadmap',
        component: RoadmapScreen,
        title: 'Roadmap · Study Track',
      },
      // A book's PDF and a YouTube course, studied in the app (ADR-0036).
      // A locked session asks before its view is left (ADR-0038). These load
      // when opened: with Explain (ADR-0053) they are the heavy views. The
      // service worker fetches them ahead, so they open offline too.
      {
        path: 'read/:id',
        loadComponent: () =>
          import('./library/read-screen').then((m) => m.ReadScreen),
        title: 'Read · Study Track',
        canDeactivate: [focusLockGuard],
      },
      {
        path: 'watch/:id',
        loadComponent: () =>
          import('./library/watch-screen').then((m) => m.WatchScreen),
        title: 'Watch · Study Track',
        canDeactivate: [focusLockGuard],
      },
      // A website, inside the app (ADR-0060). The shell draws it, so that it
      // stays loaded while other views are open.
      {
        path: 'site/:id',
        component: SiteScreen,
        title: 'Study · Study Track',
        canActivate: [siteGuard],
        canDeactivate: [focusLockGuard],
      },
      // Any other material: its link, the timer and the notes for it.
      {
        path: 'study/:id',
        loadComponent: () =>
          import('./library/study-screen').then((m) => m.StudyScreen),
        title: 'Study · Study Track',
        canDeactivate: [focusLockGuard],
      },
      // StudyLM, handed a skill to study (ADR-0036), drawn by the shell too.
      {
        path: 'studylm/:skill',
        component: StudyLmScreen,
        title: 'StudyLM · Study Track',
        canActivate: [studyLmGuard],
      },
      { path: '**', redirectTo: 'today' },
    ],
  },
];
