import type { TourDefinition } from '@ah/platform/tour';

/** What a tour is for: the team's side or a player's. */
export type TourSide = 'team' | 'player';

/**
 * The team's side, in the order of ADR-0069: the day first, then the arena,
 * how the gear is made and joined up, then the venue. Nothing is pressed for
 * the reader, so it is safe on a real venue too.
 */
export const TEAM_TOUR = {
  app: 'lasertag',
  id: 'team',
  version: 1,
  steps: [
    { id: 'areas', targets: ['team-tabs'], route: { path: '/staff' } },
    { id: 'today', targets: ['today-now'], route: { path: '/staff' } },
    {
      id: 'counter',
      targets: ['counter-checkin'],
      route: { path: '/staff/counter' },
    },
    {
      id: 'match',
      targets: ['counter-match'],
      route: { path: '/staff/counter' },
    },
    { id: 'arena', targets: ['arena-mine'], route: { path: '/staff/arena' } },
    {
      id: 'plan',
      targets: ['arena-tools'],
      route: { path: '/staff/arena/plan' },
    },
    {
      id: 'simulator',
      targets: ['sim-play'],
      route: { path: '/staff/arena/simulator' },
    },
    {
      id: 'light',
      targets: ['light-answers'],
      route: { path: '/staff/arena/light' },
    },
    {
      id: 'materials',
      targets: ['materials-list'],
      route: { path: '/staff/arena/materials' },
    },
    {
      id: 'themes',
      targets: ['arena-themes'],
      route: { path: '/staff/arena/themes' },
    },
    {
      id: 'workshop',
      targets: ['workshop-cards'],
      route: { path: '/staff/workshop' },
    },
    {
      id: 'shot',
      targets: ['shot-journey'],
      route: { path: '/staff/workshop/shot' },
    },
    {
      id: 'parts',
      targets: ['parts-list'],
      route: { path: '/staff/workshop/parts' },
    },
    {
      id: 'wiring',
      targets: ['wiring-board'],
      route: { path: '/staff/workshop/wiring' },
    },
    {
      id: 'shell',
      targets: ['shell-view'],
      route: { path: '/staff/workshop/shell' },
    },
    {
      id: 'blender',
      targets: ['shell-blender'],
      route: { path: '/staff/workshop/shell' },
    },
    {
      id: 'test',
      targets: ['test-connect'],
      route: { path: '/staff/workshop/test' },
    },
    {
      id: 'guides',
      targets: ['guides-list'],
      route: { path: '/staff/guides' },
    },
    { id: 'way', targets: ['way-now'], route: { path: '/staff/way' } },
    {
      id: 'events',
      targets: ['events-ahead'],
      route: { path: '/staff/venue/events' },
    },
    {
      id: 'launch',
      targets: ['launch-steps'],
      route: { path: '/staff/venue/launch' },
    },
    {
      id: 'opening',
      targets: ['venue-opening'],
      route: { path: '/staff/venue' },
    },
    {
      id: 'hours',
      targets: ['venue-hours'],
      route: { path: '/staff/venue' },
    },
  ],
} as const satisfies TourDefinition;

/** A player's side: the badge, a booking, a game and what comes of it. */
export const PLAYER_TOUR = {
  app: 'lasertag',
  id: 'player',
  version: 1,
  steps: [
    { id: 'badge', targets: ['player-badge'], route: { path: '/badge' } },
    { id: 'book', targets: ['player-book'], route: { path: '/book' } },
    { id: 'games', targets: ['player-games'], route: { path: '/games' } },
    {
      id: 'progress',
      targets: ['player-progress'],
      route: { path: '/progress' },
    },
    { id: 'clan', targets: ['player-clan'], route: { path: '/clan' } },
    { id: 'other-side', targets: ['demo-switch'], route: { path: '/' } },
  ],
} as const satisfies TourDefinition;

export const TOURS: Readonly<Record<TourSide, TourDefinition>> = {
  team: TEAM_TOUR,
  player: PLAYER_TOUR,
};

/** The first step on a page, to start the tour there; 0 when it has none. */
export function stepAt(side: TourSide, path: string): number {
  const at = TOURS[side].steps.findIndex((s) => s.route?.path === path);
  return Math.max(at, 0);
}
