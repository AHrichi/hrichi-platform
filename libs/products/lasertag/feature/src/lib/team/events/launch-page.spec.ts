import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import {
  managerElsewhere,
  page,
  press,
  pressable,
  shows,
} from '../../testing/evenings';
import { asManager, setupBarq } from '../../testing/fake-backend';

beforeEach(() => localStorage.clear());

const URL = '/staff/venue/launch';

describe('opening the app one step at a time', () => {
  it('starts with the games, opens the next step, and closes it', async () => {
    const { service } = await asManager();
    const open = async () => (await service.venueNow(FIRST_VENUE_SLUG)).launch;
    const h = await RouterTestingHarness.create(URL);
    await shows(h, 'Everything is open now.');
    expect(await open()).toBeNull();

    await press(h, 'Show only games and numbers');
    await shows(h, 'Players see it the next time they open the app.');
    expect(await open()).toEqual([]);
    expect(page(h)).not.toContain('Everything is open now.');
    // Only the next step can open: people learn one thing at a time.
    const next = pressable(h, 'Open it now');
    expect(next?.getAttribute('aria-label')).toBe(
      'Open it now: Heat map and leaderboard',
    );

    await press(h, 'Open it now');
    await vi.waitFor(async () =>
      expect(await open()).toEqual(['heatmap', 'leaderboard']),
    );
    await vi.waitFor(() => {
      h.detectChanges();
      expect(pressable(h, 'Open it now')?.getAttribute('aria-label')).toBe(
        'Open it now: Friends and clans',
      );
    });
    await press(h, 'Close it again');
    await vi.waitFor(async () => expect(await open()).toEqual([]));
    // The first step never closes: there would be no app left.
    await vi.waitFor(() => {
      h.detectChanges();
      expect(pressable(h, 'Close it again')).toBeUndefined();
    });
  }, 20_000);

  it('is for the team alone', async () => {
    await managerElsewhere(setupBarq());
    const h = await RouterTestingHarness.create(URL);
    await shows(h, 'This page needs an account of the venue’s team.');
    expect(pressable(h, 'Show only games and numbers')).toBeUndefined();
  }, 20_000);
});
