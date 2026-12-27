import type { Activity } from './models';
import { SAMPLE_ACTIVITIES, SAMPLE_IDS } from './sample';
import {
  activityOutlook,
  type ClockSpan,
  isAllDay,
  compassOf,
  type Forecast,
  forecastDays,
  forecastFromServer,
  forecastIsOld,
  type ForecastPoint,
  parkClock,
  sampleForecast,
  skyOf,
} from './weather';

const zipline = SAMPLE_ACTIVITIES.find(
  (a) => a.id === SAMPLE_IDS.zipline,
) as Activity;

/** An hourly step at a UTC hour on 2 December 2026. */
const at = (utcHour: number, gustKmh: number | null, more = {}) =>
  ({
    at: `2026-12-02T${String(utcHour).padStart(2, '0')}:00:00.000Z`,
    hours: 1,
    temperatureC: 15,
    windKmh: 10,
    gustKmh,
    fromDegrees: 90,
    rainMm: 0,
    symbol: 'clearsky_day',
    ...more,
  }) as ForecastPoint;

describe('the forecast from the server', () => {
  it('keeps well-formed points in order and drops the rest', () => {
    const f = forecastFromServer({
      configured: true,
      updatedAt: '2026-12-01T09:00:00Z',
      fetchedAt: 'yesterday',
      points: [at(14, 20), { at: 'x', hours: 1 }, at(12, '9' as never), null],
    });
    expect(f.configured).toBe(true);
    expect(f.fetchedAt).toBeNull();
    expect(f.points.map((p) => [p.at.slice(11, 13), p.gustKmh])).toEqual([
      ['12', null],
      ['14', 20],
    ]);
    expect(forecastFromServer(null)).toEqual({
      configured: false,
      updatedAt: null,
      fetchedAt: null,
      points: [],
    });
  });

  it('is old after half a day', () => {
    const f = {
      ...sampleForecast(new Date()),
      fetchedAt: '2026-12-01T08:00:00Z',
    };
    expect(forecastIsOld(f, new Date('2026-12-01T19:59:00Z'))).toBe(false);
    expect(forecastIsOld(f, new Date('2026-12-01T20:01:00Z'))).toBe(true);
  });
});

describe('reading the weather', () => {
  it('reduces MET Norway’s symbols to a sky', () => {
    expect(skyOf('clearsky_day')).toBe('clear');
    expect(skyOf('partlycloudy_night')).toBe('partly-cloudy');
    expect(skyOf('lightrainshowers_day')).toBe('showers');
    expect(skyOf('heavyrainandthunder')).toBe('thunder');
    expect(skyOf('fog')).toBe('fog');
    expect(skyOf(null)).toBe('unknown');
  });

  it('names where the wind comes from', () => {
    expect(compassOf(0)).toBe('N');
    expect(compassOf(359)).toBe('N');
    expect(compassOf(90)).toBe('E');
    expect(compassOf(250)).toBe('W');
    expect(compassOf(-45)).toBe('NW');
    expect(compassOf(null)).toBeNull();
  });

  it('tells the park’s time, an hour ahead of UTC', () => {
    expect(parkClock(new Date('2026-12-02T13:00:00Z'))).toBe('14:00');
    expect(parkClock(new Date('2026-07-02T23:30:00Z'))).toBe('00:30');
  });
});

describe('the wind outlook for an activity', () => {
  it('says when gusts go over its limit, on the park’s clock', () => {
    const o = activityOutlook(zipline, [
      at(11, 25),
      at(12, 31),
      at(13, 35),
      at(14, 29),
      at(15, 32),
    ]);
    expect(o).toMatchObject({ outlook: 'over', basis: 'gust', peakKmh: 35 });
    expect(o.over).toEqual([
      { from: '13:00', to: '15:00' },
      { from: '16:00', to: '17:00' },
    ]);
  });

  it('cuts a span at the end of the day, and knows a whole day', () => {
    const windy = (utc: string, hours: 1 | 6) =>
      ({ ...at(0, 40), at: utc, hours }) as ForecastPoint;
    // 18:00 to 01:00 in Gabès: the six-hour step runs past midnight.
    const evening = activityOutlook(zipline, [
      at(12, 10),
      windy('2026-12-02T17:00:00.000Z', 1),
      windy('2026-12-02T18:00:00.000Z', 6),
    ]);
    expect(evening.over).toEqual([{ from: '18:00', to: null }]);
    expect(isAllDay(evening.over[0] as ClockSpan)).toBe(false);
    const allDay = activityOutlook(zipline, [
      windy('2026-12-01T23:00:00.000Z', 6),
      windy('2026-12-02T05:00:00.000Z', 6),
      windy('2026-12-02T11:00:00.000Z', 6),
      windy('2026-12-02T17:00:00.000Z', 6),
    ]);
    expect(allDay.over).toEqual([{ from: '00:00', to: null }]);
    expect(isAllDay(allDay.over[0] as ClockSpan)).toBe(true);
  });

  it('is near from 80% of the limit, clear below', () => {
    expect(activityOutlook(zipline, [at(12, 24)]).outlook).toBe('near');
    expect(activityOutlook(zipline, [at(12, 30)]).outlook).toBe('near');
    expect(activityOutlook(zipline, [at(12, 23.9)]).outlook).toBe('clear');
  });

  it('without gusts, rests on the mean wind, which gusts never fall below', () => {
    const calm = (wind: number) => at(12, null, { windKmh: wind });
    expect(activityOutlook(zipline, [calm(31)])).toMatchObject({
      outlook: 'over',
      basis: 'wind',
      peakKmh: 31,
      over: [{ from: '13:00', to: '14:00' }],
    });
    expect(activityOutlook(zipline, [calm(24)]).outlook).toBe('near');
    // A light mean wind can still hide strong gusts: not "clear".
    expect(activityOutlook(zipline, [calm(10)]).outlook).toBe('unclear');
    expect(
      activityOutlook(zipline, [at(12, null, { windKmh: null })]).outlook,
    ).toBe('unclear');
  });

  it('has nothing to say without a limit', () => {
    expect(
      activityOutlook({ ...zipline, windLimitKmh: null }, [at(12, 50)]).outlook,
    ).toBe('no-limit');
  });
});

describe('the forecast by day', () => {
  const now = new Date('2026-12-02T10:30:00Z');
  const forecast: Forecast = {
    configured: true,
    updatedAt: null,
    fetchedAt: now.toISOString(),
    points: [
      at(9, 50), // already over
      at(10, 20, { temperatureC: 14, rainMm: 0.4, symbol: 'lightrain' }),
      at(22, 10, { temperatureC: 9 }),
      // 23:00 UTC is midnight in Gabès: the next day.
      at(23, 12),
      {
        ...at(0, null),
        at: '2026-12-09T00:00:00.000Z',
        hours: 6,
      },
    ],
  };

  it('groups steps by park day from today, leaving the past out', () => {
    const days = forecastDays(forecast, SAMPLE_ACTIVITIES, now);
    expect(days.map((d) => [d.day, d.points.length])).toEqual([
      ['2026-12-02', 2],
      ['2026-12-03', 1],
    ]);
    const [today] = days;
    expect(today).toMatchObject({
      sky: 'rain',
      lowC: 9,
      highC: 14,
      rainMm: 0.4,
      peakGustKmh: 20,
    });
    expect(today?.activities.map((a) => a.activity.kind)).toEqual([
      'zipline',
      'archery',
    ]);
  });

  it('leaves no hour out of the demo forecast, whenever it is opened', () => {
    for (let hour = 0; hour < 24; hour++) {
      const now = new Date(Date.UTC(2026, 11, 26, 23 + hour, 40));
      const { points } = sampleForecast(now);
      const start = (p: ForecastPoint | undefined) => Date.parse(p?.at ?? '');
      points.slice(1).forEach((p, i) => {
        const before = points[i] as ForecastPoint;
        expect(start(p) - start(before), `${hour}:40, ${p.at}`).toBe(
          before.hours * 3_600_000,
        );
      });
      // The rainy day is told by the hour: 10:00 to 18:00 at the park.
      const rain = points.filter((p) => (p.rainMm ?? 0) > 0);
      expect(rain.map((p) => p.hours)).toEqual(Array(8).fill(1));
      expect(rain[0]?.at).toBe('2026-12-29T09:00:00.000Z');
    }
  });

  it('makes a week of demo forecast like Gabès’s: no gusts, a windy day tomorrow', () => {
    const demoNow = new Date('2026-12-02T07:00:00Z');
    const days = forecastDays(
      sampleForecast(demoNow),
      SAMPLE_ACTIVITIES,
      demoNow,
    );
    expect(days).toHaveLength(7);
    const zip = (i: number) =>
      days[i]?.activities.find((a) => a.activity.kind === 'zipline');
    expect(zip(0)?.outlook).toBe('near');
    expect(zip(1)).toMatchObject({ outlook: 'over', basis: 'wind' });
    expect(zip(1)?.over[0]?.from).toMatch(/^1[0-3]:00$/);
    expect(zip(2)?.outlook).toBe('unclear');
    expect(days[2]?.sky).toBe('rain');
  });
});
