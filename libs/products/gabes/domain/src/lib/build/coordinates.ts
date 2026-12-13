import type { LatLon } from './measure';

/**
 * Reads a position however it was copied: "33.881234, 10.098765" from a
 * map, "33,881234 10,098765" with French decimal commas, "33,88; 10,09",
 * a Google Maps link, degrees-minutes-seconds with N/S/E/W, Arabic digits
 * and the Arabic comma. Every decimal is kept (ADR-0037: the comma must
 * never cut a coordinate short). Null when it isn't one position.
 */
export function parseCoordinates(text: string): LatLon | null {
  let t = toLatinDigits(text)
    .replace(/[−‒–]/g, '-')
    .replace(/،/g, ',')
    .replace(/٫/g, '.')
    .trim();
  if (!t) return null;
  // A map link: the numbers after "@", "q=", "ll=" or "query=".
  const link =
    /(?:@|[?&](?:q|ll|query|center)=)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(
      t,
    );
  if (link) return check(Number(link[1]), Number(link[2]));
  if (/[°'′"″]|\d\s*[NSEW]\b|^[NSEW]/i.test(t)) return dms(t);
  t = t.replace(/[()[\]]/g, ' ').trim();
  // "a; b", "a b", "a / b": the separator is plain.
  let parts = t.split(/\s*[;/|\t]\s*|\s+/).filter(Boolean);
  if (
    parts.length === 1 ||
    (parts.length === 2 && parts.some((p) => p.endsWith(',')))
  ) {
    // Only commas: one is the separator, the others decimal marks.
    const joined = t.replace(/\s+/g, '');
    const commas = joined.split(',');
    if (commas.length === 2) parts = commas;
    else if (commas.length === 4) {
      parts = [`${commas[0]}.${commas[1]}`, `${commas[2]}.${commas[3]}`];
    } else if (commas.length === 3) {
      // "33.88,10,09" or "33,88,10.09": the dotted half shows which.
      if (commas[0]?.includes('.') || commas[1]?.includes('.')) {
        parts = [commas[0] as string, `${commas[1]}.${commas[2]}`];
      } else if (commas[2]?.includes('.')) {
        parts = [`${commas[0]}.${commas[1]}`, commas[2] as string];
      } else return null;
    } else return null;
  }
  if (parts.length !== 2) return null;
  const [a, b] = parts.map((p) => decimal(p.replace(/,$/, '')));
  return a === null || b === null ? null : check(a as number, b as number);
}

function decimal(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const text = raw.trim().replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  return Number(text);
}

function dms(text: string): LatLon | null {
  const re =
    /([NSEW])?\s*(-?\d+(?:[.,]\d+)?)\s*°?\s*(?:(\d+(?:[.,]\d+)?)\s*['′]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|'')\s*)?([NSEW])?/gi;
  const found: { value: number; hemi: string | null }[] = [];
  for (const m of text.matchAll(re)) {
    if (!m[2]) continue;
    const n = (s?: string) => (s ? Number(s.replace(',', '.')) : 0);
    const deg = n(m[2]);
    const value =
      Math.sign(deg || 1) * (Math.abs(deg) + n(m[3]) / 60 + n(m[4]) / 3600);
    found.push({ value, hemi: (m[1] ?? m[5] ?? null)?.toUpperCase() ?? null });
  }
  if (found.length !== 2) return null;
  let [lat, lon] = found as [(typeof found)[0], (typeof found)[0]];
  if (
    lat.hemi === 'E' ||
    lat.hemi === 'W' ||
    lon.hemi === 'N' ||
    lon.hemi === 'S'
  ) {
    [lat, lon] = [lon, lat];
  }
  const sign = (v: { value: number; hemi: string | null }) =>
    v.hemi === 'S' || v.hemi === 'W' ? -Math.abs(v.value) : v.value;
  return check(sign(lat), sign(lon));
}

function check(lat: number, lon: number): LatLon | null {
  return Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
    ? { lat, lon }
    : null;
}

/** Arabic-Indic and Persian digits as 0–9. */
export function toLatinDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
}
