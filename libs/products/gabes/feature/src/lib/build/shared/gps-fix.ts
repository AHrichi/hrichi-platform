/** Where the phone stands, from several GPS readings. */
export interface GpsFix {
  readonly lat: number;
  readonly lon: number;
  /** The readings' combined accuracy, m (about one standard deviation). */
  readonly accuracyM: number;
  readonly readings: number;
}

export type GpsFailure = 'unsupported' | 'denied' | 'unavailable';

/** Set once this phone's GPS has given a position (the guide's first step). */
export const LOCATED_KEY = 'gabes.build.located';

/** Good enough to stop early, m. */
const GOOD_M = 4;

/**
 * Listens to the GPS for up to `seconds` and averages what it hears, each
 * reading weighted by its accuracy (1/σ²), so standing still for a few
 * seconds gives a steadier fix than one reading. Stops early once three
 * readings agree to a few metres. Rejects with a `GpsFailure`.
 */
export function takeGpsFix(seconds = 8): Promise<GpsFix> {
  return new Promise((resolve, reject) => {
    const geo = globalThis.navigator?.geolocation;
    if (!geo) {
      reject('unsupported' satisfies GpsFailure);
      return;
    }
    let sumW = 0;
    let lat = 0;
    let lon = 0;
    let n = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      geo.clearWatch(watch);
      clearTimeout(timer);
      if (n === 0) {
        reject('unavailable' satisfies GpsFailure);
        return;
      }
      try {
        globalThis.localStorage?.setItem(LOCATED_KEY, '1');
      } catch {
        // Not remembered: the guide asks again next time.
      }
      resolve({
        lat: lat / sumW,
        lon: lon / sumW,
        accuracyM: Math.sqrt(1 / sumW),
        readings: n,
      });
    };
    const watch = geo.watchPosition(
      (pos) => {
        const acc = Math.max(pos.coords.accuracy, 1);
        const w = 1 / (acc * acc);
        sumW += w;
        lat += pos.coords.latitude * w;
        lon += pos.coords.longitude * w;
        n++;
        if (n >= 3 && Math.sqrt(1 / sumW) <= GOOD_M) finish();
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
