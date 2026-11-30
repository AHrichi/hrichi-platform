import {
  isSignInName,
  isStrongEnough,
  loginOf,
  normalizeSignInName,
} from './access';

describe('sign-in names', () => {
  it('map to a login under a domain that never gets mail', () => {
    expect(loginOf(' Yassine.B ')).toBe('yassine.b@staff.gabes.invalid');
    expect(loginOf('owner@example.test')).toBe('owner@example.test');
  });

  it('are short, plain and lower case', () => {
    expect(normalizeSignInName('  Ines ')).toBe('ines');
    expect(isSignInName('ines')).toBe(true);
    expect(isSignInName('hamza_t-2')).toBe(true);
    expect(isSignInName('a')).toBe(false);
    expect(isSignInName('with space')).toBe(false);
    expect(isSignInName('صالح')).toBe(false);
    expect(isSignInName('x'.repeat(40))).toBe(false);
  });
});

describe('passwords', () => {
  it('need at least ten characters', () => {
    expect(isStrongEnough('short')).toBe(false);
    expect(isStrongEnough('          ')).toBe(false);
    expect(isStrongEnough('palm-tower-42')).toBe(true);
  });
});
