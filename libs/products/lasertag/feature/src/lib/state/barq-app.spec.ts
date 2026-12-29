import { PLAYERS_APP } from '../lasertag.routes';
import { TEAM_APP } from '../team-app.routes';
import { nextPage } from './barq-app';

const EVENT = '0b8f6a52-3c1d-4e7f-9a2b-5d6c7e8f9a0b';
/** Never pages of either app. */
const ELSEWHERE = [
  null,
  '',
  'arena',
  '//evil.example',
  '/arena//evil.example',
  '/\\evil.example',
  '/venue/events//evil.example',
  'https://evil.example/arena',
  'javascript:alert(1)',
  '/venue?x=1',
  '/venue/events/',
  '/venue/events/../demo',
  '/guides/#x',
];

describe('nextPage', () => {
  it('goes back to the event that asked a player for a badge', () => {
    expect(nextPage(PLAYERS_APP, '/events')).toBe('/events');
    expect(nextPage(PLAYERS_APP, `/events/${EVENT}`)).toBe(`/events/${EVENT}`);
  });

  it('goes to the badge for anything else', () => {
    for (const wanted of [
      ...ELSEWHERE,
      '/clan',
      '/venue',
      '/events/',
      `/events/${EVENT}/x`,
      '/events//evil.example',
    ]) {
      expect(nextPage(PLAYERS_APP, wanted), `${wanted}`).toBe('/badge');
    }
  });

  it('goes back to the team page that asked for a badge', () => {
    for (const page of [
      '/',
      '/venue',
      '/arena/plan',
      '/guides/build-vest',
      `/venue/events/${EVENT}`,
      `/venue/events/${EVENT}/tournament`,
    ]) {
      expect(nextPage(TEAM_APP, page)).toBe(page);
    }
  });

  it('goes to the day for anything else', () => {
    for (const wanted of [...ELSEWHERE, '/badge', '/venueroom', '/demo']) {
      expect(nextPage(TEAM_APP, wanted), `${wanted}`).toBe('/');
    }
  });
});
