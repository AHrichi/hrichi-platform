// MET Norway's Locationforecast 2.0, cut down to what the park plans
// with. Plain TypeScript with no imports, so Deno runs it in the Edge
// Function and Vitest tests it (spec/met.spec.ts).
//
// Terms (docs.api.met.no/doc/TermsOfService, read 2026-12-01):
// - a User-Agent naming the app and a contact (email or website);
// - coordinates with at most 4 decimals;
// - never ask again before the response's Expires, and outside the
//   Nordics not more than once every 3 hours (api.met.no news, 2026-11-05);
// - If-Modified-Since with the Last-Modified it sent;
// - credit: "Data from MET Norway" (CC BY 4.0 / NLOD 2.0).
//
// The `compact` product: outside the Nordics the forecast comes from
// ECMWF's global model, which has no gusts (`wind_speed_of_gust` is
// Nordic-only, datamodel page), so `complete` would add nothing the park
// uses. A gust, if one is ever given, is still read.

/** Gabès; the venue can set its own point with GABES_PARK_LAT/LON. */
export const GABES = { lat: 33.8815, lon: 10.0982 } as const;

/** MET Norway's minimum outside the Nordic region. */
export const MIN_CACHE_MS = 3 * 60 * 60 * 1000;
/** After a failure, wait before asking again (longer if MET said stop). */
export const RETRY_AFTER_ERROR_MS = 30 * 60 * 1000;
export const RETRY_AFTER_REFUSAL_MS = MIN_CACHE_MS;
/** A week ahead: the rota is planned a week at a time. */
export const DAYS_KEPT = 7;

export interface ForecastPoint {
  /** The step's start (ISO instant). */
  readonly at: string;
  /** The step's length: 1 hour near term, 6 hours further out. */
  readonly hours: 1 | 6;
  readonly temperatureC: number | null;
  /** 10-minute mean wind at 10 m. */
  readonly windKmh: number | null;
  /** Gusts: MET Norway gives them only in the Nordics. */
  readonly gustKmh: number | null;
  /** Where the wind comes from, degrees (0 = north, 90 = east). */
  readonly fromDegrees: number | null;
  /** Rain over the step. */
  readonly rainMm: number | null;
  /** MET Norway's weather symbol, e.g. `partlycloudy_day`. */
  readonly symbol: string | null;
}

export function forecastUrl(lat: number, lon: number): string {
  const four = (x: number) => (Math.trunc(x * 10_000) / 10_000).toString();
  return (
    'https://api.met.no/weatherapi/locationforecast/2.0/compact' +
    `?lat=${four(lat)}&lon=${four(lon)}`
  );
}

/** When to ask again: the later of MET's Expires and three hours. */
export function cacheUntil(expires: string | null, now: Date): Date {
  const floor = now.getTime() + MIN_CACHE_MS;
  const stated = expires ? Date.parse(expires) : NaN;
  return new Date(Number.isFinite(stated) ? Math.max(stated, floor) : floor);
}

type Json = Record<string, unknown>;

const obj = (v: unknown): Json | null =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : null;

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

const kmh = (ms: number | null): number | null =>
  ms === null ? null : Math.round(ms * 36) / 10;

const oneDecimal = (v: number | null): number | null =>
  v === null ? null : Math.round(v * 10) / 10;

/** When MET Norway made the forecast, if it says. */
export function updatedAtOf(body: unknown): string | null {
  const at = obj(obj(obj(body)?.['properties'])?.['meta'])?.['updated_at'];
  return typeof at === 'string' && Number.isFinite(Date.parse(at)) ? at : null;
}

/**
 * The forecast's steps from an hour ago to a week ahead. A step without
 * a next-hour or next-six-hours block is dropped: it has no period.
 */
export function pointsFromMet(body: unknown, now: Date): ForecastPoint[] {
  const series = obj(obj(body)?.['properties'])?.['timeseries'];
  if (!Array.isArray(series)) return [];
  const from = now.getTime() - 60 * 60 * 1000;
  const to = now.getTime() + DAYS_KEPT * 24 * 60 * 60 * 1000;
  const out: ForecastPoint[] = [];
  for (const step of series) {
    const time = obj(step)?.['time'];
    if (typeof time !== 'string') continue;
    const at = Date.parse(time);
    if (!Number.isFinite(at) || at < from || at >= to) continue;
    const data = obj(obj(step)?.['data']);
    const now1 = obj(data?.['next_1_hours']);
    const next = now1 ?? obj(data?.['next_6_hours']);
    if (!next) continue;
    // Steps never overlap: a six-hour block starts after the last ends.
    const last = out[out.length - 1];
    if (last && at < Date.parse(last.at) + last.hours * 3_600_000) continue;
    const instant = obj(obj(data?.['instant'])?.['details']);
    const symbol = obj(next['summary'])?.['symbol_code'];
    out.push({
      at: new Date(at).toISOString(),
      hours: now1 ? 1 : 6,
      temperatureC: oneDecimal(num(instant?.['air_temperature'])),
      windKmh: kmh(num(instant?.['wind_speed'])),
      gustKmh: kmh(num(instant?.['wind_speed_of_gust'])),
      fromDegrees: num(instant?.['wind_from_direction']),
      rainMm: oneDecimal(num(obj(next['details'])?.['precipitation_amount'])),
      symbol: typeof symbol === 'string' && symbol.length <= 40 ? symbol : null,
    });
  }
  return out;
}
