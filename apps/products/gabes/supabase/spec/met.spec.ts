import {
  cacheUntil,
  forecastUrl,
  MIN_CACHE_MS,
  pointsFromMet,
  updatedAtOf,
} from '../functions/weather-forecast/met';

/** A cut-down Locationforecast `complete` answer, shaped like MET's. */
function step(
  time: string,
  details: Record<string, number>,
  next: 'next_1_hours' | 'next_6_hours' | null,
  symbol = 'clearsky_day',
  rain = 0,
) {
  return {
    time,
    data: {
      instant: { details },
      ...(next
        ? {
            [next]: {
              summary: { symbol_code: symbol },
              details: { precipitation_amount: rain },
            },
          }
        : {}),
    },
  };
}

const NOW = new Date('2026-12-01T10:20:00Z');

const BODY = {
  type: 'Feature',
  properties: {
    meta: { updated_at: '2026-12-01T09:31:12Z', units: {} },
    timeseries: [
      step('2026-12-01T08:00:00Z', { wind_speed: 3 }, 'next_1_hours'),
      step(
        '2026-12-01T10:00:00Z',
        {
          air_temperature: 18.43,
          wind_speed: 5,
          wind_speed_of_gust: 12.5,
          wind_from_direction: 270.4,
        },
        'next_1_hours',
        'partlycloudy_day',
        0.24,
      ),
      step('2026-12-01T11:00:00Z', { wind_speed: 6 }, 'next_1_hours'),
      // Six-hour steps further out; the first overlaps the hourly ones.
      step('2026-12-01T11:30:00Z', { wind_speed: 6 }, 'next_6_hours'),
      step(
        '2026-12-03T12:00:00Z',
        { wind_speed: 7 },
        'next_6_hours',
        'rain',
        3,
      ),
      step('2026-12-03T18:00:00Z', { wind_speed: 7 }, null),
      step('2026-12-09T00:00:00Z', { wind_speed: 7 }, 'next_6_hours'),
    ],
  },
};

describe('MET Norway forecast', () => {
  it('asks for the complete product at four decimals at most', () => {
    expect(forecastUrl(33.881_567, 10.098_249)).toBe(
      'https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=33.8815&lon=10.0982',
    );
  });

  it('keeps a week of steps, in km/h, with gusts and the step length', () => {
    const points = pointsFromMet(BODY, NOW);
    expect(points.map((p) => [p.at, p.hours])).toEqual([
      ['2026-12-01T10:00:00.000Z', 1],
      ['2026-12-01T11:00:00.000Z', 1],
      ['2026-12-03T12:00:00.000Z', 6],
    ]);
    expect(points[0]).toEqual({
      at: '2026-12-01T10:00:00.000Z',
      hours: 1,
      temperatureC: 18.4,
      windKmh: 18,
      gustKmh: 45,
      fromDegrees: 270.4,
      rainMm: 0.2,
      symbol: 'partlycloudy_day',
    });
    expect(points[1]?.gustKmh).toBeNull();
    expect(points[2]).toMatchObject({ symbol: 'rain', rainMm: 3 });
  });

  it('reads nothing from an answer that isn’t a forecast', () => {
    expect(pointsFromMet(null, NOW)).toEqual([]);
    expect(pointsFromMet({ properties: { timeseries: 'x' } }, NOW)).toEqual([]);
    expect(updatedAtOf({})).toBeNull();
    expect(updatedAtOf(BODY)).toBe('2026-12-01T09:31:12Z');
  });

  it('never asks again within three hours, nor before Expires', () => {
    const floor = NOW.getTime() + MIN_CACHE_MS;
    expect(cacheUntil(null, NOW).getTime()).toBe(floor);
    expect(cacheUntil('Tue, 01 Dec 2026 10:50:00 GMT', NOW).getTime()).toBe(
      floor,
    );
    expect(cacheUntil('Tue, 01 Dec 2026 16:00:00 GMT', NOW).toISOString()).toBe(
      '2026-12-01T16:00:00.000Z',
    );
    expect(cacheUntil('soon', NOW).getTime()).toBe(floor);
  });
});
