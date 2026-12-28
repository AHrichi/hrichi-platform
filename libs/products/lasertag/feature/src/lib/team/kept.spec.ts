import { keptPrices } from './prices';
import { goodRange, keptRange } from './range-results';

const FULL = (key: string) => `barq.team.${key}.v1`;

describe('what stays on this device', () => {
  beforeEach(() => localStorage.clear());

  it('remembers the prices someone typed, and forgets an empty one', () => {
    const ids = ['post', 'lamp'] as const;
    const list = keptPrices('spec', ids);
    list.set('post', ' 12,5 ');
    list.set('lamp', '30');
    list.set('lamp', 'about ten');
    expect(list.prices()).toEqual({ post: 12.5 });
    expect(keptPrices('spec', ids).prices()).toEqual({ post: 12.5 });
    list.set('post', '');
    expect(keptPrices('spec', ids).prices()).toEqual({});
  });

  it('drops prices that make no sense', () => {
    localStorage.setItem(
      FULL('spec'),
      JSON.stringify({ post: -4, lamp: '7', other: 9 }),
    );
    expect(keptPrices('spec', ['post', 'lamp']).prices()).toEqual({});
    localStorage.setItem(FULL('spec'), 'not json');
    expect(keptPrices('spec', ['post', 'lamp']).prices()).toEqual({});
  });

  it('trusts the furthest distance where nearly every shot counted', () => {
    expect(goodRange([])).toBeNull();
    expect(
      goodRange([
        { metres: 10, shots: 20, hits: 20 },
        { metres: 20, shots: 20, hits: 18 },
        { metres: 30, shots: 20, hits: 12 },
      ]),
    ).toBe(20);
    localStorage.setItem(
      FULL('range'),
      JSON.stringify([
        { metres: 10, shots: 20, hits: 19 },
        { metres: 15, shots: 0, hits: 0 },
        { metres: 'far', shots: 1, hits: 1 },
        null,
      ]),
    );
    expect(keptRange().value()).toEqual([{ metres: 10, shots: 20, hits: 19 }]);
  });
});
