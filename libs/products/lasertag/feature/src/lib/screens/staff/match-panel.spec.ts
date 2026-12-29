import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { VenueToday } from '../../state/venue-today';
import { page, seen, shows } from '../../testing/evenings';
import { asManager } from '../../testing/fake-backend';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

const choices = (h: RouterTestingHarness) =>
  [
    ...(h.routeNativeElement?.querySelectorAll<HTMLElement>(
      'lt-match-panel ah-segmented-control button',
    ) ?? []),
  ].map((b) => seen(b));

describe('the counter’s match', () => {
  it('offers two games and one blaster until the others open', async () => {
    const v = await asManager();
    await v.service.setLaunch(v.token, FIRST_VENUE_SLUG, { features: [] });
    // Infection night: it can't be the first choice before it is open.
    await v.service.setTheme(v.token, FIRST_VENUE_SLUG, { theme: 'jungle' });
    const { maps } = await v.service.venue(v.token, FIRST_VENUE_SLUG);
    await v.service.openSession(v.token, FIRST_VENUE_SLUG, {
      mapId: maps[0].id,
    });
    await TestBed.inject(VenueToday).refresh(true);
    const h = await RouterTestingHarness.create('/counter');
    await shows(h, 'Two games and one blaster for now.');
    expect(choices(h)).toEqual(
      expect.arrayContaining(['Team match', 'Free-for-all']),
    );
    expect(choices(h)).not.toContain('Infection');
    expect(choices(h)).not.toContain('Sniper');
    expect(page(h)).toContain('Red against blue');
    expect(
      h.routeNativeElement?.querySelector('a[href="/venue/launch"]'),
    ).not.toBeNull();

    await v.service.setLaunch(v.token, FIRST_VENUE_SLUG, {
      features: ['leaderboard', 'modes'],
    });
    await TestBed.inject(VenueToday).refresh(true);
    await vi.waitFor(() => {
      h.detectChanges();
      expect(choices(h)).toEqual(
        expect.arrayContaining(['Infection', 'Sniper']),
      );
    });
    expect(page(h)).not.toContain('Two games and one blaster for now.');
    // What was chosen before stays chosen.
    expect(page(h)).toContain('Red against blue');
  }, 20_000);
});
