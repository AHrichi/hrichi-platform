import { encode } from 'uqr';
import type { Lang } from '../models';
import {
  findSeat,
  rowLetter,
  type SeatingPlan,
  type SeatRef,
  seatsOf,
} from './cinema';

/**
 * A movie night's trailer (ADR-0041, 2026-12-22): a YouTube video, by its
 * id, loaded only when the visitor taps play; or a short MP4 the owner
 * uploaded to the site's storage.
 */
export type ScreeningTrailer =
  | { readonly kind: 'youtube'; readonly id: string }
  | { readonly kind: 'video'; readonly url: string };

/** The largest trailer the free plan takes in one upload: 50 MB. */
export const MAX_TRAILER_BYTES = 50 * 1024 * 1024;

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * The video id in whatever the owner pasted: a watch, share, Shorts or
 * embed link, or the id alone. Null when it isn't a YouTube video.
 */
export function youtubeId(typed: string): string | null {
  const text = typed.trim();
  if (YOUTUBE_ID.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = url.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, first, second] = url.pathname.split('/');
    id =
      first === 'watch'
        ? url.searchParams.get('v')
        : first === 'shorts' || first === 'embed' || first === 'live'
          ? (second ?? null)
          : null;
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** The trailer from the server's two fields; a YouTube one wins. */
export function trailerOf(
  youtube: unknown,
  videoUrl: unknown,
): ScreeningTrailer | null {
  if (typeof youtube === 'string' && YOUTUBE_ID.test(youtube)) {
    return { kind: 'youtube', id: youtube };
  }
  if (typeof videoUrl === 'string' && /^https:\/\//.test(videoUrl)) {
    return { kind: 'video', url: videoUrl };
  }
  return null;
}

/** The privacy-enhanced player, started by the tap that opened it. */
export function youtubeEmbed(id: string, lang: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&hl=${lang}`;
}

/** The video's still, shown until the visitor asks to play. */
export function youtubeStill(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/** The chairs still free on a night, zone by zone, front row first. */
export function freeChairs(
  plan: SeatingPlan,
  taken: ReadonlySet<string>,
): SeatRef[] {
  return plan.zones.flatMap((z) => seatsOf(z)).filter((s) => !taken.has(s.id));
}

/** "A1": a chair's row letter and number, as printed on it. */
export function chairLabel(plan: SeatingPlan, id: string): string {
  const s = findSeat(plan, id);
  return s ? `${rowLetter(s.row)}${s.n + 1}` : id;
}

/**
 * A booking's seats as people read them: "A4, A5, A6, A7", in order. When
 * they are in more than one zone, each group starts with its zone's name
 * (from the plan, when there is one): "Chaises A4, A5 · Transats B1".
 * Never the stored id ("chairs:A4").
 */
export function seatsLabel(
  ids: readonly string[],
  plan: SeatingPlan | null,
  lang: Lang,
): string {
  const parts = ids.map((id) => {
    const [zone = '', rest = id] = id.includes(':') ? id.split(':') : ['', id];
    const row = rest.charCodeAt(0);
    const n = Number(rest.slice(1)) || 0;
    return { zone, label: rest, row, n };
  });
  const zones = [...new Set(parts.map((p) => p.zone))];
  const order = (z: string) => {
    const i = plan?.zones.findIndex((x) => x.id === z) ?? -1;
    return i < 0 ? zones.indexOf(z) + 1000 : i;
  };
  const groups = zones
    .sort((a, b) => order(a) - order(b))
    .map((z) => {
      const seats = parts
        .filter((p) => p.zone === z)
        .sort((a, b) => a.row - b.row || a.n - b.n)
        .map((p) => p.label)
        .join(', ');
      if (zones.length === 1) return seats;
      const zone = plan?.zones.find((x) => x.id === z);
      const name = zone ? zone.name[lang] || zone.name.fr || z : z;
      return `${name} ${seats}`;
    });
  return groups.join(' · ');
}

/** A QR code as one SVG path, medium error correction, 4-module border. */
export function qrPath(text: string): { size: number; d: string } {
  const { data, size } = encode(text, { ecc: 'M', border: 4 });
  const parts: string[] = [];
  data.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) x += 1;
      parts.push(`M${start} ${y}h${x - start}v1h${start - x}z`);
    }
  });
  return { size, d: parts.join('') };
}
