import { nextPage } from './next-page';

describe('nextPage', () => {
  it('goes back to the team page that asked for a badge', () => {
    expect(nextPage('/staff')).toBe('/staff');
    expect(nextPage('/staff/venue')).toBe('/staff/venue');
  });

  it('goes back to the event that asked for one', () => {
    const event = '/events/0b8f6a52-3c1d-4e7f-9a2b-5d6c7e8f9a0b';
    expect(nextPage('/events')).toBe('/events');
    expect(nextPage(event)).toBe(event);
  });

  it('goes to the badge for anything else', () => {
    for (const wanted of [
      null,
      '',
      '/clan',
      '//evil.example',
      '/staff//evil.example',
      'https://evil.example/staff',
      '/staff?x=1',
      '/staffroom',
      '/events/',
      '/events/../staff',
      '/events/0b8f6a52-3c1d-4e7f-9a2b-5d6c7e8f9a0b/x',
      '/events//evil.example',
    ]) {
      expect(nextPage(wanted)).toBe('/badge');
    }
  });
});
