import type { Activity } from './models';
import { addDays } from './dates';
import { parkDay } from './status';

/**
 * Feature 12's planning half: MET Norway's forecast for the park, a week
 * ahead, for setting the rota and warning visitors. **Planning only**:
 * whether an activity runs is decided on the gust measured at the tower
 * (status.ts), never on a forecast for a grid point.
 */

/** One forecast step, as the weather-forecast function stores it. */
export interface ForecastPoint {
  /** The step's start (ISO instant). */
  readonly at: string;
  /** 1 hour near term, 6 hours further out. */
  readonly hours: 1 | 6;
  readonly temperatureC: number | null;
  /** 10-minute mean wind. */
  readonly windKmh: number | null;
  /** MET Norway gives gusts only in the Nordics, up to 60 hours. */
  readonly gustKmh: number | null;
  /** Where the wind comes from, degrees (0 = north). */
  readonly fromDegrees: number | null;
  readonly rainMm: number | null;
  /** MET Norway's symbol code, e.g. `partlycloudy_day`. */
  readonly symbol: string | null;
}

export interface Forecast {
  /** False until the venue sets the contact MET Norway asks for. */
  readonly configured: boolean;
  /** When MET Norway made it. */
  readonly updatedAt: string | null;
  /** When the server last got it. */
  readonly fetchedAt: string | null;
  readonly points: readonly ForecastPoint[];
}

export const NO_FORECAST: Forecast = {
  configured: false,
  updatedAt: null,
  fetchedAt: null,
  points: [],
};

const instant = (v: unknown): string | null =>
  typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null;

const numberOrNull = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/**
 * The function's answer, checked: a point that isn't one is dropped
 * rather than shown wrong.
 */
export function forecastFromServer(json: unknown): Forecast {
  const o = (json ?? {}) as Record<string, unknown>;
  const raw = Array.isArray(o['points']) ? o['points'] : [];
  const points: ForecastPoint[] = [];
  for (const item of raw) {
    const p = (item ?? {}) as Record<string, unknown>;
    const at = instant(p['at']);
    if (at === null || (p['hours'] !== 1 && p['hours'] !== 6)) continue;
    points.push({
      at,
      hours: p['hours'],
      temperatureC: numberOrNull(p['temperatureC']),
      windKmh: numberOrNull(p['windKmh']),
      gustKmh: numberOrNull(p['gustKmh']),
      fromDegrees: numberOrNull(p['fromDegrees']),
      rainMm: numberOrNull(p['rainMm']),
      symbol: typeof p['symbol'] === 'string' ? p['symbol'] : null,
    });
  }
  points.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return {
    configured: o['configured'] === true,
    updatedAt: instant(o['updatedAt']),
    fetchedAt: instant(o['fetchedAt']),
    points,
  };
}

/** The forecast the server last got is more than half a day old. */
export const FORECAST_OLD_AFTER_HOURS = 12;

export function forecastIsOld(forecast: Forecast, now: Date): boolean {
  if (forecast.fetchedAt === null) return forecast.points.length > 0;
  const hours = (now.getTime() - Date.parse(forecast.fetchedAt)) / 3_600_000;
  return hours > FORECAST_OLD_AFTER_HOURS;
}

export type Sky =
  | 'clear'
  | 'fair'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'showers'
  | 'rain'
  | 'sleet'
  | 'snow'
  | 'thunder'
  | 'unknown';

/** Worst last: a day reads as its worst weather. */
const SKY_ORDER: readonly Sky[] = [
  'unknown',
  'clear',
  'fair',
  'partly-cloudy',
  'cloudy',
  'fog',
  'showers',
  'rain',
  'sleet',
  'snow',
  'thunder',
];

/** MET Norway's symbol codes, reduced to what a planner needs. */
export function skyOf(symbol: string | null): Sky {
  if (!symbol) return 'unknown';
  const s = symbol.replace(/_(day|night|polartwilight)$/, '');
  if (s.includes('thunder')) return 'thunder';
  if (s.includes('sleet')) return 'sleet';
  if (s.includes('snow')) return 'snow';
  if (s.includes('showers')) return 'showers';
  if (s.includes('rain')) return 'rain';
  if (s === 'fog') return 'fog';
  if (s === 'cloudy') return 'cloudy';
  if (s === 'partlycloudy') return 'partly-cloudy';
  if (s === 'fair') return 'fair';
  if (s === 'clearsky') return 'clear';
  return 'unknown';
}

export function worseSky(a: Sky, b: Sky): Sky {
  return SKY_ORDER.indexOf(b) > SKY_ORDER.indexOf(a) ? b : a;
}

export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type Compass = (typeof COMPASS)[number];

/** Where the wind comes from, as one of eight points. */
export function compassOf(degrees: number | null): Compass | null {
  if (degrees === null) return null;
  const i = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return COMPASS[i] as Compass;
}

/** The park's clock (Africa/Tunis), `HH:mm`. */
export function parkClock(at: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Tunis',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}

/** From this share of a limit up, it's worth watching. */
export const NEAR_LIMIT = 0.8;

/**
 * Gusts are never weaker than the mean wind, so where MET Norway gives no
 * gusts (anywhere outside the Nordics, and past 60 hours there) the mean
 * wind still proves an activity will be over or near its limit; it can't
 * prove it will be clear.
 *
 * - `over`: above the limit at some point;
 * - `near`: from 80% of it;
 * - `clear`: below that, by the gust forecast;
 * - `unclear`: only the mean wind is known, and it's below 80%;
 * - `no-limit`: no limit set, so it stays closed whatever the weather.
 */
export type WindOutlook = 'over' | 'near' | 'clear' | 'unclear' | 'no-limit';

/** Part of a park day, `HH:mm`; `to` null runs to the end of the day. */
export interface ClockSpan {
  readonly from: string;
  readonly to: string | null;
}

/** The whole park day. */
export function isAllDay(span: ClockSpan): boolean {
  return span.from === '00:00' && span.to === null;
}

export interface ActivityOutlook {
  readonly activity: Activity;
  readonly outlook: WindOutlook;
  /** What the outlook rests on: forecast gusts, or only the mean wind. */
  readonly basis: 'gust' | 'wind';
  /** The day's highest gust, or mean wind when there are no gusts. */
  readonly peakKmh: number | null;
  /** When it goes over the limit, on the park's clock. */
  readonly over: readonly ClockSpan[];
}

export interface ForecastDay {
  readonly day: string;
  readonly points: readonly ForecastPoint[];
  readonly sky: Sky;
  readonly lowC: number | null;
  readonly highC: number | null;
  readonly rainMm: number;
  readonly peakWindKmh: number | null;
  /** Null when no step of the day has a gust forecast. */
  readonly peakGustKmh: number | null;
  readonly activities: readonly ActivityOutlook[];
}

const peak = (values: readonly (number | null)[]): number | null => {
  const known = values.filter((v): v is number => v !== null);
  return known.length === 0 ? null : Math.max(...known);
};

const endOf = (p: ForecastPoint) => Date.parse(p.at) + p.hours * 3_600_000;

/** Midnight starting the day after (Tunis is UTC+1 all year). */
const endOfParkDay = (day: string) =>
  Date.parse(`${addDays(day, 1)}T00:00:00+01:00`);

/**
 * Contiguous steps over the limit, merged, on the park's clock, cut at
 * the end of the day (a six-hour step can run past midnight).
 */
function overSpans(
  points: readonly ForecastPoint[],
  value: (p: ForecastPoint) => number | null,
  limit: number,
): ClockSpan[] {
  const first = points[0];
  if (!first) return [];
  const dayEnd = endOfParkDay(parkDay(new Date(first.at)));
  const spans: { from: number; to: number }[] = [];
  for (const p of points) {
    const v = value(p);
    if (v === null || v <= limit) continue;
    const start = Date.parse(p.at);
    const last = spans[spans.length - 1];
    if (last && last.to === start) last.to = endOf(p);
    else spans.push({ from: start, to: endOf(p) });
  }
  return spans.map((s) => ({
    from: parkClock(new Date(s.from)),
    to: s.to >= dayEnd ? null : parkClock(new Date(s.to)),
  }));
}

export function activityOutlook(
  activity: Activity,
  points: readonly ForecastPoint[],
): ActivityOutlook {
  const basis = points.some((p) => p.gustKmh !== null) ? 'gust' : 'wind';
  const value = (p: ForecastPoint) =>
    basis === 'gust' ? p.gustKmh : p.windKmh;
  const top = peak(points.map(value));
  const limit = activity.windLimitKmh;
  const base = { activity, basis, peakKmh: top, over: [] } as const;
  if (limit === null) return { ...base, outlook: 'no-limit' };
  if (top === null) return { ...base, outlook: 'unclear' };
  if (top > limit) {
    return { ...base, outlook: 'over', over: overSpans(points, value, limit) };
  }
  if (top >= limit * NEAR_LIMIT) return { ...base, outlook: 'near' };
  return { ...base, outlook: basis === 'gust' ? 'clear' : 'unclear' };
}

/**
 * The forecast by park day, from today, steps already over left out.
 * Each wind-sensitive activity gets its outlook against its own limit.
 */
export function forecastDays(
  forecast: Forecast,
  activities: readonly Activity[],
  now: Date,
  maxDays = 7,
): ForecastDay[] {
  const today = parkDay(now);
  const last = addDays(today, maxDays - 1);
  const byDay = new Map<string, ForecastPoint[]>();
  for (const p of forecast.points) {
    if (endOf(p) <= now.getTime()) continue;
    const day = parkDay(new Date(p.at));
    if (day < today || day > last) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), p]);
  }
  const windy = activities.filter((a) => a.windSensitive);
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, points]) => {
      const temps = points.map((p) => p.temperatureC);
      const known = temps.filter((t): t is number => t !== null);
      return {
        day,
        points,
        sky: points.reduce<Sky>(
          (s, p) => worseSky(s, skyOf(p.symbol)),
          'unknown',
        ),
        lowC: known.length ? Math.min(...known) : null,
        highC: known.length ? Math.max(...known) : null,
        rainMm:
          Math.round(points.reduce((sum, p) => sum + (p.rainMm ?? 0), 0) * 10) /
          10,
        peakWindKmh: peak(points.map((p) => p.windKmh)),
        peakGustKmh: peak(points.map((p) => p.gustKmh)),
        activities: windy.map((a) => activityOutlook(a, points)),
      };
    });
}

/**
 * The demo park's forecast, shaped like MET Norway's for Gabès: mean wind
 * and no gusts, hourly for about 60 hours and six-hourly after. A sea breeze
 * peaks mid-afternoon, strong enough tomorrow to stop the zipline.
 */
export function sampleForecast(now: Date): Forecast {
  const hour = 3_600_000;
  const start = Math.floor(now.getTime() / hour) * hour;
  const peaks = [21, 34, 10, 14, 22, 8, 12, 16];
  const points: ForecastPoint[] = [];
  const day0 = Date.parse(`${parkDay(now)}T00:00:00+01:00`);
  // By the hour for 60 hours and to the end of the rainy day, up to one of
  // MET Norway's six-hour marks: 00, 06, 12 or 18 UTC. No hour is left out.
  const hourly =
    Math.ceil(Math.max(start + 60 * hour, day0 + 3 * 24 * hour) / (6 * hour)) *
    (6 * hour);
  for (let t = start; t < start + 7 * 24 * hour;) {
    const hours: 1 | 6 = t < hourly ? 1 : 6;
    const d = Math.floor((t - day0) / (24 * hour));
    const clock = (t / hour + 1) % 24; // Tunis is UTC+1 all year
    // 0 at night, 1 at 15:00.
    const breeze = Math.max(0, Math.cos(((clock - 15) / 12) * Math.PI));
    const rainy = d === 2 && clock >= 10 && clock < 18;
    points.push({
      at: new Date(t).toISOString(),
      hours,
      temperatureC: Math.round((12 + 9 * breeze) * 10) / 10,
      windKmh: Math.round((4 + (peaks[d] ?? 12) * breeze) * 10) / 10,
      gustKmh: null,
      fromDegrees: breeze > 0.3 ? 90 : 250,
      rainMm: rainy ? 0.6 * hours : 0,
      symbol: rainy
        ? 'lightrain'
        : clock >= 7 && clock < 18
          ? breeze > 0.6
            ? 'fair_day'
            : 'partlycloudy_day'
          : 'clearsky_night',
    });
    t += hours * hour;
  }
  return {
    configured: true,
    updatedAt: new Date(start - 40 * 60_000).toISOString(),
    fetchedAt: new Date(start - 10 * 60_000).toISOString(),
    points,
  };
}
