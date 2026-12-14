/**
 * A cable's tension from how fast it swings (ADR-0037). A tight cable is a
 * taut string: its slowest swing f, over a span L with a weight per metre
 * μ, gives T = 4 μ L² f². The cable's bending stiffness, a big sag and the
 * fittings move it off by several per cent or more: an ESTIMATE to compare
 * with a dynamometer, never instead of one.
 */

/** Tension, kN, from μ kg/m, span m and the swing's frequency Hz. */
export function stringTension(
  kgPerM: number,
  spanM: number,
  hz: number,
): number | null {
  if (![kgPerM, spanM, hz].every((v) => Number.isFinite(v) && v > 0)) {
    return null;
  }
  return (4 * kgPerM * spanM ** 2 * hz ** 2) / 1000;
}

/**
 * The frequency from taps, one each time the cable comes back to the top:
 * n taps make n − 1 full swings. Needs at least 4 taps.
 */
export function tapFrequency(tapsMs: readonly number[]): number | null {
  if (tapsMs.length < 4) return null;
  const span = (tapsMs[tapsMs.length - 1] - tapsMs[0]) / 1000;
  if (!(span > 0)) return null;
  return (tapsMs.length - 1) / span;
}

/**
 * The strongest steady swing in an even series of samples (the phone held
 * on the cable): the autocorrelation's first clear peak, between `minHz`
 * and `maxHz`. null when nothing repeats clearly enough.
 */
export function dominantFrequency(
  samples: readonly number[],
  rateHz: number,
  minHz = 0.5,
  maxHz = 15,
): number | null {
  const n = samples.length;
  if (n < rateHz * 2 || !(rateHz > 0)) return null;
  const mean = samples.reduce((a, b) => a + b, 0) / n;
  const x = samples.map((v) => v - mean);
  const energy = x.reduce((a, b) => a + b * b, 0);
  if (energy === 0) return null;
  const minLag = Math.max(1, Math.floor(rateHz / maxHz));
  const maxLag = Math.min(n - 1, Math.ceil(rateHz / minHz));
  const r: number[] = [];
  for (let lag = 0; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += x[i] * x[i + lag];
    r.push(s / energy);
  }
  // The first peak after the correlation has dipped below zero.
  let dipped = false;
  for (let lag = minLag; lag < maxLag; lag++) {
    if (r[lag] < 0) dipped = true;
    if (dipped && r[lag] > r[lag - 1] && r[lag] >= r[lag + 1] && r[lag] > 0.3) {
      // Refine between samples with a parabola through the peak.
      const a = r[lag - 1];
      const b = r[lag];
      const c = r[lag + 1];
      const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
      return rateHz / (lag + shift);
    }
  }
  return null;
}
