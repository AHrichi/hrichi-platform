import { nextPage } from './next-page';

describe('nextPage', () => {
  it('goes back to the team page that asked for a badge', () => {
    expect(nextPage('/staff')).toBe('/staff');
    expect(nextPage('/staff/venue')).toBe('/staff/venue');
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
    ]) {
      expect(nextPage(wanted)).toBe('/badge');
    }
  });
});
