/** Where the phone stands, from several GPS readings. */
export interface GpsFix {
  readonly lat: number;
  readonly lon: number;
  /**
   * How sure the fix is, m (about one standard deviation). Readings taken
   * a few seconds apart share most of their error, so this is never
   * better than the best single reading: a second fix taken later, and
   * averaged in, is what really helps.
   */
  readonly accuracyM: number;
  readonly readings: number;
}

export type GpsFailure = 'unsupported' | 'denied' | 'unavailable';

/** Set once this phone's GPS has given a position (the guide's first step). */
export const LOCATED_KEY = 'gabes.build.located';

/** Good enough to stop early, m. */
const GOOD_M = 3;
/** Readings worse than this are the GPS warming up: ignored, m. */
const WARMING_M = 40;

interface Reading {
  readonly lat: number;
  readonly lon: number;
  readonly acc: number;
}

const M_PER_DEG = 111_320;

/** Metres between two readings (flat earth: they are metres apart). */
function apart(a: Reading, b: { lat: number; lon: number }): number {
  const dy = (a.lat - b.lat) * M_PER_DEG;
  const dx = (a.lon - b.lon) * M_PER_DEG * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

function weightedMean(rs: readonly Reading[]): { lat: number; lon: number } {
  let w = 0;
  let lat = 0;
  let lon = 0;
  for (const r of rs) {
    const k = 1 / (r.acc * r.acc);
    w += k;
    lat += r.lat * k;
    lon += r.lon * k;
  }
  return { lat: lat / w, lon: lon / w };
}

/**
 * The fix from a burst of readings: the warming-up and much worse ones
 * dropped, then any reading far from the rest (a jump off a wall or a
 * palm crown) dropped, then the rest averaged, each weighted by its
 * accuracy (1/σ²). Exported for its tests.
 */
export function combineReadings(all: readonly Reading[]): GpsFix | null {
  const warm = all.filter((r) => r.acc <= WARMING_M);
  const pool = warm.length > 0 ? warm : all;
  if (pool.length === 0) return null;
  const best = Math.min(...pool.map((r) => r.acc));
  let kept = pool.filter((r) => r.acc <= Math.max(best * 2, best + 4));
  let mean = weightedMean(kept);
  const close = kept.filter((r) => apart(r, mean) <= Math.max(2.5 * r.acc, 3));
  // Only when most agree: a wide spread is kept, and said.
  if (close.length >= Math.ceil(kept.length * 0.75)) {
    kept = close;
    mean = weightedMean(kept);
  }
  const scatter = Math.sqrt(
    kept.reduce((s, r) => s + apart(r, mean) ** 2, 0) / kept.length,
  );
  const bestKept = Math.min(...kept.map((r) => r.acc));
  return {
    ...mean,
    accuracyM: Math.max(bestKept, scatter, 1),
    readings: kept.length,
  };
}

/**
 * Listens to the GPS for up to `seconds` and combines what it hears
 * (`combineReadings`). Stops early once five readings agree to a few
 * metres. `progress` hears each reading's accuracy. Rejects with a
 * `GpsFailure`.
 */
export function takeGpsFix(
  seconds = 20,
  progress?: (readings: number, accuracyM: number) => void,
): Promise<GpsFix> {
  return new Promise((resolve, reject) => {
    const geo = globalThis.navigator?.geolocation;
    if (!geo) {
      reject('unsupported' satisfies GpsFailure);
      return;
    }
    const readings: Reading[] = [];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      geo.clearWatch(watch);
      clearTimeout(timer);
      const fix = combineReadings(readings);
      if (!fix) {
        reject('unavailable' satisfies GpsFailure);
        return;
      }
      try {
        globalThis.localStorage?.setItem(LOCATED_KEY, '1');
      } catch {
        // Not remembered: the guide asks again next time.
      }
      resolve(fix);
    };
    const watch = geo.watchPosition(
      (pos) => {
        readings.push({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          acc: Math.max(pos.coords.accuracy, 1),
        });
        progress?.(readings.length, pos.coords.accuracy);
        if (readings.length >= 5) {
          const now = combineReadings(readings);
          if (now && now.readings >= 5 && now.accuracyM <= GOOD_M) finish();
        }
      },
      (err) => {
        if (done) return;
        if (err.code === err.PERMISSION_DENIED) {
          done = true;
          geo.clearWatch(watch);
          clearTimeout(timer);
          reject('denied' satisfies GpsFailure);
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: seconds * 1000 },
    );
    const timer = setTimeout(finish, seconds * 1000);
  });
}
