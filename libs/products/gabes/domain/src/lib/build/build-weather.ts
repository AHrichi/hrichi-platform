import { parkDay } from '../status';
import type { ForecastPoint } from '../weather';
import { parkClock } from '../weather';
import type { BuildTask, TaskLimits } from './models';

/**
 * The forecast for construction work (ADR-0037): the ops app's forecast,
 * read against the owner's own limits per task. Planning only: on the day,
 * the wind measured on site decides, as for the activities. MET Norway
 * gives no gusts outside the Nordics, so the mean wind stands in, and gusts
 * are always above it: "near" and "off" are the useful answers.
 */

/**
 * - `ok`: inside every limit set;
 * - `near`: within 80% of a limit (or within 2 °C of a temperature limit);
 * - `off`: past a limit;
 * - `no-limits`: the owner hasn't set any for this task yet.
 */
export type TaskWeather = 'ok' | 'near' | 'off' | 'no-limits';

export const NEAR_SHARE = 0.8;
const NEAR_DEGREES = 2;

export function hasLimits(l: TaskLimits | undefined): l is TaskLimits {
  return (
    !!l &&
    (l.maxWindKmh !== null ||
      l.maxRainMm !== null ||
      l.minTempC !== null ||
      l.maxTempC !== null)
  );
}

/** Which limits a forecast step breaks or nears. */
export interface StepVerdict {
  readonly state: TaskWeather;
  readonly reasons: readonly ('wind' | 'rain' | 'cold' | 'heat')[];
}

export function stepVerdict(
  p: ForecastPoint,
  limits: TaskLimits | undefined,
): StepVerdict {
  if (!hasLimits(limits)) return { state: 'no-limits', reasons: [] };
  const off: StepVerdict['reasons'][number][] = [];
  const near: StepVerdict['reasons'][number][] = [];
  const wind = p.gustKmh ?? p.windKmh;
  if (limits.maxWindKmh !== null && wind !== null) {
    if (wind > limits.maxWindKmh) off.push('wind');
    else if (wind >= NEAR_SHARE * limits.maxWindKmh) near.push('wind');
  }
  if (limits.maxRainMm !== null && p.rainMm !== null) {
    const perHour = p.rainMm / p.hours;
    if (perHour > limits.maxRainMm) off.push('rain');
    else if (limits.maxRainMm > 0 && perHour >= NEAR_SHARE * limits.maxRainMm) {
      near.push('rain');
    }
  }
  if (p.temperatureC !== null) {
    if (limits.minTempC !== null) {
      if (p.temperatureC < limits.minTempC) off.push('cold');
      else if (p.temperatureC < limits.minTempC + NEAR_DEGREES)
        near.push('cold');
    }
    if (limits.maxTempC !== null) {
      if (p.temperatureC > limits.maxTempC) off.push('heat');
      else if (p.temperatureC > limits.maxTempC - NEAR_DEGREES)
        near.push('heat');
    }
  }
  if (off.length > 0) return { state: 'off', reasons: off };
  if (near.length > 0) return { state: 'near', reasons: near };
  return { state: 'ok', reasons: [] };
}

/** A task's day: each step with its verdict, in park time. */
export interface TaskDay {
  readonly day: string;
  readonly steps: readonly {
    readonly at: string;
    readonly clock: string;
    readonly hours: 1 | 6;
    readonly verdict: StepVerdict;
  }[];
  /** The day's worst. */
  readonly worst: TaskWeather;
}

const RANK: Record<TaskWeather, number> = {
  'no-limits': 0,
  ok: 1,
  near: 2,
  off: 3,
};

/** The forecast grouped by park day for one task, today first. */
export function taskDays(
  points: readonly ForecastPoint[],
  limits: TaskLimits | undefined,
  now: Date,
): TaskDay[] {
  const today = parkDay(now);
  const byDay = new Map<string, TaskDay['steps'][number][]>();
  for (const p of points) {
    const at = new Date(p.at);
    // Steps that are over stay out, the current one stays in.
    if (at.getTime() + p.hours * 3_600_000 <= now.getTime()) continue;
    const day = parkDay(at);
    if (day < today) continue;
    const list = byDay.get(day) ?? [];
    list.push({
      at: p.at,
      clock: parkClock(at),
      hours: p.hours,
      verdict: stepVerdict(p, limits),
    });
    byDay.set(day, list);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, steps]) => ({
      day,
      steps,
      worst: steps.reduce<TaskWeather>(
        (w, s) => (RANK[s.verdict.state] > RANK[w] ? s.verdict.state : w),
        hasLimits(limits) ? 'ok' : 'no-limits',
      ),
    }));
}

/** The limits form, as typed. */
export interface LimitsDraft {
  readonly task: BuildTask;
  readonly maxWindKmh: string;
  readonly maxRainMm: string;
  readonly minTempC: string;
  readonly maxTempC: string;
  readonly source: string;
}

export function limitsDraftOf(
  task: BuildTask,
  l: TaskLimits | undefined,
): LimitsDraft {
  const s = (n: number | null | undefined) =>
    n === null || n === undefined ? '' : String(n);
  return {
    task,
    maxWindKmh: s(l?.maxWindKmh),
    maxRainMm: s(l?.maxRainMm),
    minTempC: s(l?.minTempC),
    maxTempC: s(l?.maxTempC),
    source: l?.source ?? '',
  };
}

export type LimitsProblem = 'bad-number' | 'missing-source' | 'min-above-max';

function parse(text: string): number | null | 'bad' {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : 'bad';
}

export function limitsFromDraft(
  d: LimitsDraft,
):
  | { limits: TaskLimits; problems: [] }
  | { limits: null; problems: LimitsProblem[] } {
  const wind = parse(d.maxWindKmh);
  const rain = parse(d.maxRainMm);
  const min = parse(d.minTempC);
  const max = parse(d.maxTempC);
  const problems: LimitsProblem[] = [];
  if ([wind, rain, min, max].includes('bad')) problems.push('bad-number');
  if (
    (typeof wind === 'number' && wind < 0) ||
    (typeof rain === 'number' && rain < 0)
  ) {
    if (!problems.includes('bad-number')) problems.push('bad-number');
  }
  const any = [wind, rain, min, max].some((v) => typeof v === 'number');
  if (any && !d.source.trim()) problems.push('missing-source');
  if (typeof min === 'number' && typeof max === 'number' && min > max) {
    problems.push('min-above-max');
  }
  if (problems.length > 0) return { limits: null, problems };
  const n = (v: number | null | 'bad') => (typeof v === 'number' ? v : null);
  return {
    limits: {
      task: d.task,
      maxWindKmh: n(wind),
      maxRainMm: n(rain),
      minTempC: n(min),
      maxTempC: n(max),
      source: d.source.trim(),
    },
    problems: [],
  };
}

/**
 * Starting limits from published norms (ADR-0037), asked for by the owner
 * on 2026-12-14 so the forecast reads against something until they set
 * their own: used only while a task has no saved limits, shown as "from
 * the norms" and opened in the form to be changed. Only figures a norm
 * gives are filled; where none gives one (a crane's wind limit depends on
 * its load chart) the field stays empty and the source says why. The
 * machine's plate, the maker's datasheet and the course designer win.
 */
export const NORM_LIMITS: Readonly<Record<BuildTask, TaskLimits>> = {
  height: {
    task: 'height',
    // EN 280: work platforms are designed for 12.5 m/s (Beaufort 6).
    maxWindKmh: 45,
    maxRainMm: null,
    minTempC: null,
    maxTempC: null,
    source:
      'EN 280: 12.5 m/s (45 km/h, Beaufort 6) design wind for work platforms; the machine’s plate wins.',
  },
  lifting: {
    task: 'lifting',
    maxWindKmh: null,
    maxRainMm: null,
    minTempC: null,
    maxTempC: null,
    source:
      'EN 13000: no single figure; the crane’s load chart gives the gust limit for each load and wind area.',
  },
  welding: {
    task: 'welding',
    maxWindKmh: null,
    // No welding on wet surfaces or in rain.
    maxRainMm: 0,
    // Air at the weld above 0 °F.
    minTempC: -18,
    maxTempC: null,
    source:
      'AWS D1.1: no welding in rain or on wet surfaces, nor below −18 °C (0 °F) at the weld. Gas-shielded (MIG, flux-core with gas): 8 km/h wind at most; stick (MMA) has no figure.',
  },
  concrete: {
    task: 'concrete',
    maxWindKmh: null,
    maxRainMm: null,
    // Fresh concrete at delivery: the air stands in for it here.
    minTempC: 5,
    maxTempC: 35,
    source:
      'EN 206 / ACI 305.1: fresh concrete between 5 °C and 35 °C at delivery (the air temperature stands in for it).',
  },
  painting: {
    task: 'painting',
    maxWindKmh: null,
    // No painting on wet surfaces.
    maxRainMm: 0,
    minTempC: null,
    maxTempC: null,
    source:
      'ISO 8502-4: surface dry and at least 3 °C above the dew point; critical above 85 % humidity. Temperatures: the paint’s datasheet.',
  },
};

/** The limits to read the forecast against: the owner's, or the norms'. */
export function limitsFor(
  task: BuildTask,
  saved: TaskLimits | undefined,
): { limits: TaskLimits; fromNorms: boolean } {
  return saved
    ? { limits: saved, fromNorms: false }
    : { limits: NORM_LIMITS[task], fromNorms: true };
}
