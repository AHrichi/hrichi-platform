import { describe, expect, it } from 'vitest';
import { parseCoordinates } from './coordinates';

const GABES = { lat: 33.881234, lon: 10.098765 };

describe('reading coordinates', () => {
  it.each([
    '33.881234, 10.098765',
    '33.881234 10.098765',
    '33,881234 10,098765',
    '33,881234; 10,098765',
    '33,881234, 10,098765',
    '33,881234,10,098765',
    '(33.881234, 10.098765)',
    '٣٣٫٨٨١٢٣٤، ١٠٫٠٩٨٧٦٥',
    'https://www.google.com/maps/@33.881234,10.098765,17z',
    'https://maps.google.com/?q=33.881234,10.098765',
  ])('keeps every decimal of %s', (text) => {
    expect(parseCoordinates(text)).toEqual(GABES);
  });

  it('reads degrees, minutes and seconds, either way round', () => {
    const r = parseCoordinates('33°52\'52.4"N 10°05\'55.6"E');
    expect(r?.lat).toBeCloseTo(33.88122, 4);
    expect(r?.lon).toBeCloseTo(10.09878, 4);
    const w = parseCoordinates('10°05\'55.6"W 33°52\'52.4"S');
    expect(w?.lat).toBeCloseTo(-33.88122, 4);
    expect(w?.lon).toBeCloseTo(-10.09878, 4);
  });

  it('keeps negative values and refuses what is not a position', () => {
    expect(parseCoordinates('-33.5, -70.25')).toEqual({
      lat: -33.5,
      lon: -70.25,
    });
    expect(parseCoordinates('−33,5 −70,25')).toEqual({
      lat: -33.5,
      lon: -70.25,
    });
    expect(parseCoordinates('95, 10')).toBeNull();
    expect(parseCoordinates('33.88')).toBeNull();
    expect(parseCoordinates('palm by the gate')).toBeNull();
  });
});
