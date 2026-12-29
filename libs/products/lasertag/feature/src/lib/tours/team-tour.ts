import type { TourDefinition } from '@ah/platform/tour';
import { TOUR } from '../team/i18n/tour.en';
import { TeamI18n } from '../team/team-i18n';
import { type AppTour, wordsIn } from './app-tour';

/**
 * The team's side, in the order of ADR-0069: the day first, then the arena,
 * how the gear is made and joined up, then the venue. Nothing is pressed for
 * the reader, so it is safe on a real venue too.
 */
export const TEAM_TOUR = {
  app: 'lasertag',
  id: 'team',
  version: 2,
  steps: [
    { id: 'areas', targets: ['team-tabs'], route: { path: '/' } },
    { id: 'find', targets: ['team-find'], route: { path: '/' } },
    { id: 'today', targets: ['today-now'], route: { path: '/' } },
    {
      id: 'counter',
      targets: ['counter-checkin'],
      route: { path: '/counter' },
    },
    {
      id: 'match',
      targets: ['counter-match'],
      route: { path: '/counter' },
    },
    { id: 'arena', targets: ['arena-mine'], route: { path: '/arena' } },
    {
      id: 'plan',
      targets: ['arena-tools'],
      route: { path: '/arena/plan' },
    },
    {
      id: 'simulator',
      targets: ['sim-play'],
      route: { path: '/arena/simulator' },
    },
    {
      id: 'light',
      targets: ['light-answers'],
      route: { path: '/arena/light' },
    },
    {
      id: 'materials',
      targets: ['materials-list'],
      route: { path: '/arena/materials' },
    },
    {
      id: 'themes',
      targets: ['arena-themes'],
      route: { path: '/arena/themes' },
    },
    {
      id: 'workshop',
      targets: ['workshop-cards'],
      route: { path: '/workshop' },
    },
    {
      id: 'shot',
      targets: ['shot-journey'],
      route: { path: '/workshop/shot' },
    },
    {
      id: 'parts',
      targets: ['parts-list'],
      route: { path: '/workshop/parts' },
    },
    {
      id: 'wiring',
      targets: ['wiring-board'],
      route: { path: '/workshop/wiring' },
    },
    {
      id: 'shell',
      targets: ['shell-view'],
      route: { path: '/workshop/shell' },
    },
    {
      id: 'blender',
      targets: ['shell-blender'],
      route: { path: '/workshop/shell' },
    },
    {
      id: 'test',
      targets: ['test-connect'],
      route: { path: '/workshop/test' },
    },
    {
      id: 'guides',
      targets: ['guides-list'],
      route: { path: '/guides' },
    },
    {
      id: 'words',
      targets: ['words-first'],
      route: { path: '/guides/words' },
    },
    { id: 'way', targets: ['way-now'], route: { path: '/way' } },
    {
      id: 'events',
      targets: ['events-ahead'],
      route: { path: '/venue/events' },
    },
    {
      id: 'launch',
      targets: ['launch-steps'],
      route: { path: '/venue/launch' },
    },
    {
      id: 'project',
      targets: ['project-short'],
      route: { path: '/venue/project' },
    },
    {
      id: 'app',
      targets: ['app-short'],
      route: { path: '/venue/app' },
    },
    {
      id: 'opening',
      targets: ['venue-opening'],
      route: { path: '/venue' },
    },
    {
      id: 'hours',
      targets: ['venue-hours'],
      route: { path: '/venue' },
    },
  ],
} as const satisfies TourDefinition;

export const TEAM: AppTour = {
  definition: TEAM_TOUR,
  words: (_, injector) => {
    const team = injector.get(TeamI18n);
    return wordsIn(team.langOf(TOUR), team.pick(TOUR)());
  },
};
