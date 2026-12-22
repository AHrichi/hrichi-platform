import type { ElementKind } from '../build/models';
import {
  sceneDrawing,
  STATION_SCENES,
  type StationScene,
} from './station-scenes';

/**
 * The round badges at each station of the course (signs addendum to
 * ADR-0035, 2026-12-22), one for each crossing. A badge carries no words,
 * so it reads in every language:
 *
 * - the station's number, on a yellow disc ringed in green;
 * - how many people may be on it at once: green rings with a tick for each
 *   number allowed, then the next number crossed out in red;
 * - "both carabiners on the line", on a yellow disc ringed in red;
 * - the crossing itself, in a green ring: one of the drawings in
 *   `station-scenes.ts`, or the owner's own picture.
 *
 * A badge without a number (a climbing wall, a slide on its own) shows its
 * picture large, with the people limit beside it.
 */

export type BadgeLayout = 'numbered' | 'feature';

export interface StationBadge {
  readonly id: string;
  /** Shown on the badge in `numbered`; null for a `feature` badge. */
  readonly number: number | null;
  readonly scene: StationScene;
  /** People allowed at once on the crossing: 1 to 3. */
  readonly maxPeople: number;
  /** The "two carabiners clipped" disc. */
  readonly clipRule: boolean;
}

/** A course's set of badges, printed together at one size. */
export interface StationBadgeSet {
  readonly v: 1;
  readonly id: string;
  readonly name: string;
  readonly diameterMm: number;
  readonly badges: readonly StationBadge[];
  /**
   * The owner's own pictures, one per scene, used on every badge of that
   * scene (image ids in the phone's sign database).
   */
  readonly pictures: Readonly<Partial<Record<StationScene, string>>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const BADGE_MIN_MM = 150;
export const BADGE_MAX_MM = 1200;
export const BADGE_DEFAULT_MM = 400;
export const MAX_PEOPLE = 3;
export const MAX_BADGES = 60;

export const BADGE_COLOURS = {
  outline: '#111111',
  numberDisc: '#ffdf5e',
  numberRing: '#4ca52b',
  ok: '#37a845',
  no: '#e1262e',
  clipDisc: '#fff200',
  clipRing: '#e30613',
  pictureRing: '#16a34a',
  panelRing: '#d9d2d9',
} as const;

/** The crossing each scene shows, so a plan's elements pick their badge. */
export const SCENE_FOR_KIND: Readonly<
  Partial<Record<ElementKind, StationScene>>
> = {
  bridge: 'plank-bridge',
  'plank-steps': 'plank-steps',
  net: 'net',
  barrel: 'barrel',
  'hanging-beams': 'swing-steps',
  'hanging-logs': 'hanging-logs',
  zipline: 'zipline',
  'climbing-wall': 'climbing-wall',
  'cable-span': 'sky-bike',
};

/** How many may cross at once, by scene, unless the owner says otherwise. */
export const SCENE_PEOPLE: Readonly<Record<StationScene, number>> = {
  'plank-bridge': 2,
  'plank-steps': 2,
  net: 2,
  barrel: 1,
  'hanging-discs': 2,
  'hanging-logs': 2,
  'swing-steps': 2,
  'sky-bike': 1,
  'tube-slide': 1,
  zipline: 1,
  'climbing-wall': 1,
};

export function layoutOf(b: Pick<StationBadge, 'number'>): BadgeLayout {
  return b.number === null ? 'feature' : 'numbered';
}

export function clampPeople(n: number): number {
  return Math.min(MAX_PEOPLE, Math.max(1, Math.round(n) || 1));
}

export function clampDiameter(mm: number): number {
  if (!Number.isFinite(mm)) return BADGE_DEFAULT_MM;
  return Math.min(BADGE_MAX_MM, Math.max(BADGE_MIN_MM, Math.round(mm)));
}

/** A badge for a station: its number, scene and the scene's usual limit. */
export function newBadge(
  id: string,
  number: number | null,
  scene: StationScene,
): StationBadge {
  return {
    id,
    number,
    scene,
    maxPeople: SCENE_PEOPLE[scene],
    clipRule: number !== null,
  };
}

/**
 * The park's usual course, station by station, as the owner's printed set
 * has it: ten numbered crossings, then the climbing wall on its own.
 */
export const COURSE_SCENES: readonly StationScene[] = [
  'plank-bridge',
  'plank-steps',
  'net',
  'barrel',
  'hanging-discs',
  'hanging-logs',
  'swing-steps',
  'sky-bike',
  'tube-slide',
  'zipline',
];

export function defaultBadgeSet(
  id: string,
  name: string,
  now: string,
  makeId: (i: number) => string,
): StationBadgeSet {
  return {
    v: 1,
    id,
    name,
    diameterMm: BADGE_DEFAULT_MM,
    badges: [
      ...COURSE_SCENES.map((scene, i) => newBadge(makeId(i), i + 1, scene)),
      newBadge(makeId(COURSE_SCENES.length), null, 'climbing-wall'),
    ],
    pictures: {},
    createdAt: now,
    updatedAt: now,
  };
}

/** The next free number in a set: one past the highest. */
export function nextNumber(set: Pick<StationBadgeSet, 'badges'>): number {
  return set.badges.reduce((max, b) => Math.max(max, b.number ?? 0), 0) + 1;
}

/** A set made safe to draw, as read back from storage or a file. */
export function normalizeBadgeSet(s: StationBadgeSet): StationBadgeSet {
  const known = new Set<string>(STATION_SCENES);
  return {
    ...s,
    v: 1,
    diameterMm: clampDiameter(s.diameterMm),
    badges: (s.badges ?? [])
      .filter((b) => known.has(b.scene))
      .slice(0, MAX_BADGES)
      .map((b) => ({
        ...b,
        number:
          b.number === null || !Number.isFinite(b.number)
            ? null
            : Math.min(999, Math.max(0, Math.round(b.number))),
        maxPeople: clampPeople(b.maxPeople),
        clipRule: b.clipRule !== false,
      })),
    pictures: Object.fromEntries(
      Object.entries(s.pictures ?? {}).filter(
        ([scene, id]) => known.has(scene) && typeof id === 'string' && id,
      ),
    ),
  };
}

/** Two badges with the same number in one set: the owner is told. */
export function duplicateNumbers(
  set: Pick<StationBadgeSet, 'badges'>,
): readonly number[] {
  const seen = new Map<number, number>();
  for (const b of set.badges) {
    if (b.number !== null) seen.set(b.number, (seen.get(b.number) ?? 0) + 1);
  }
  return [...seen].filter(([, c]) => c > 1).map(([num]) => num);
}

// ——— Drawing ———————————————————————————————————————————————————————————

const n = (v: number) => Math.round(v * 10) / 10;

interface Disc {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

/** Where each part sits on the badge, in a 1000 × 1000 box. */
export const BADGE_PLACES: Readonly<
  Record<
    BadgeLayout,
    {
      readonly number: Disc | null;
      readonly people: Disc;
      readonly clip: Disc | null;
      readonly picture: Disc;
    }
  >
> = {
  numbered: {
    number: { cx: 500, cy: 188, r: 166 },
    people: { cx: 213, cy: 494, r: 190 },
    clip: { cx: 767, cy: 476, r: 192 },
    picture: { cx: 500, cy: 786, r: 180 },
  },
  feature: {
    number: null,
    people: { cx: 296, cy: 682, r: 190 },
    clip: { cx: 300, cy: 300, r: 150 },
    picture: { cx: 662, cy: 368, r: 262 },
  },
};

/** One standing person, `h` tall, feet at `y`, centred on `x`. */
function figure(x: number, y: number, h: number): string {
  const u = h / 100;
  const px = (v: number) => n(x + v * u);
  const py = (v: number) => n(y - h + v * u);
  return (
    `<circle cx="${px(0)}" cy="${py(10)}" r="${n(10 * u)}"/>` +
    `<rect x="${px(-15)}" y="${py(23)}" width="${n(30 * u)}" height="${n(38 * u)}" rx="${n(5 * u)}"/>` +
    `<rect x="${px(-22)}" y="${py(24)}" width="${n(6.5 * u)}" height="${n(36 * u)}" rx="${n(3 * u)}"/>` +
    `<rect x="${px(15.5)}" y="${py(24)}" width="${n(6.5 * u)}" height="${n(36 * u)}" rx="${n(3 * u)}"/>` +
    `<rect x="${px(-13.5)}" y="${py(58)}" width="${n(12.5 * u)}" height="${n(42 * u)}" rx="${n(3 * u)}"/>` +
    `<rect x="${px(1)}" y="${py(58)}" width="${n(12.5 * u)}" height="${n(42 * u)}" rx="${n(3 * u)}"/>`
  );
}

/** A ring holding `count` people: allowed (tick) or not (crossed out). */
function peopleRing(d: Disc, count: number, allowed: boolean): string {
  const c = BADGE_COLOURS;
  const ring = allowed ? c.ok : c.no;
  const h = count >= 3 ? d.r * 1.08 : d.r * 1.3;
  const step = count >= 3 ? d.r * 0.5 : d.r * 0.62;
  const first = d.cx - (step * (count - 1)) / 2;
  const people = Array.from({ length: count }, (_, i) =>
    figure(first + i * step, d.cy + h / 2, h),
  ).join('');
  const mark = allowed
    ? `<path d="M${n(d.cx + d.r * 0.3)},${n(d.cy + d.r * 0.68)} l${n(d.r * 0.09)},${n(d.r * 0.09)} l${n(d.r * 0.2)},${n(-d.r * 0.18)}" fill="none" stroke="${c.ok}" stroke-width="${n(d.r * 0.07)}" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<line x1="${n(d.cx - d.r * 0.68)}" y1="${n(d.cy - d.r * 0.72)}" x2="${n(d.cx + d.r * 0.68)}" y2="${n(d.cy + d.r * 0.72)}" stroke="${c.no}" stroke-width="${n(d.r * 0.1)}"/>`;
  return (
    `<circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(d.r)}" fill="#ffffff" stroke="${ring}" stroke-width="${n(d.r * 0.09)}"/>` +
    `<g fill="#111111">${people}</g>` +
    mark
  );
}

/**
 * The people panel: a ring for each number allowed (1 … max), then one
 * crossed out for one more. Two rings sit side by side; three make a
 * triangle; four a square.
 */
function peoplePanel(d: Disc, maxPeople: number): string {
  const max = clampPeople(maxPeople);
  const rings = max + 1;
  const r = rings === 2 ? d.r * 0.46 : rings === 3 ? d.r * 0.41 : d.r * 0.37;
  const off = rings === 2 ? d.r * 0.48 : rings === 3 ? d.r * 0.47 : d.r * 0.42;
  const spots: readonly (readonly [number, number])[] =
    rings === 2
      ? [
          [-off, 0],
          [off, 0],
        ]
      : rings === 3
        ? [
            [-off, -off * 0.62],
            [off, -off * 0.62],
            [0, off * 1.1],
          ]
        : [
            [-off, -off],
            [off, -off],
            [-off, off],
            [off, off],
          ];
  const parts = spots
    .map(([dx, dy], i) =>
      peopleRing({ cx: d.cx + dx, cy: d.cy + dy, r }, i + 1, i < max),
    )
    .join('');
  return (
    `<circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(d.r)}" fill="#ffffff" stroke="${BADGE_COLOURS.panelRing}" stroke-width="3"/>` +
    parts
  );
}

/** A carabiner hanging on the line, its top at `x`,`y`, `s` tall. */
function carabiner(x: number, y: number, s: number): string {
  const w = s * 0.42;
  const pts = [
    [x - w * 0.1, y],
    [x + w * 0.55, y + s * 0.08],
    [x + w * 0.7, y + s * 0.62],
    [x + w * 0.35, y + s],
    [x - w * 0.05, y + s * 0.96],
    [x - w * 0.42, y + s * 0.2],
  ]
    .map(([a, b]) => `${n(a as number)},${n(b as number)}`)
    .join(' ');
  return (
    `<polygon points="${pts}" fill="none" stroke="#5f6368" stroke-width="${n(s * 0.11)}" stroke-linejoin="round"/>` +
    `<polygon points="${pts}" fill="none" stroke="#b5b9be" stroke-width="${n(s * 0.05)}" stroke-linejoin="round"/>` +
    // The screw gate.
    `<rect x="${n(x + w * 0.48)}" y="${n(y + s * 0.42)}" width="${n(s * 0.13)}" height="${n(s * 0.2)}" rx="${n(s * 0.03)}" fill="#c7b42c" stroke="#6b6b2a" stroke-width="${n(s * 0.015)}"/>` +
    // The lanyard's rope, tied on and running down out of the disc.
    `<path d="M${n(x + w * 0.3)},${n(y + s * 0.96)} c${n(-s * 0.12)},${n(s * 0.1)} ${n(-s * 0.05)},${n(s * 0.25)} ${n(-s * 0.02)},${n(s * 0.7)}" fill="none" stroke="#8f3b3b" stroke-width="${n(s * 0.13)}" stroke-linecap="round"/>` +
    `<path d="M${n(x + w * 0.3)},${n(y + s * 0.96)} c${n(-s * 0.12)},${n(s * 0.1)} ${n(-s * 0.05)},${n(s * 0.25)} ${n(-s * 0.02)},${n(s * 0.7)}" fill="none" stroke="#d9666a" stroke-width="${n(s * 0.08)}" stroke-linecap="round" stroke-dasharray="${n(s * 0.04)} ${n(s * 0.03)}"/>`
  );
}

/** The "both carabiners on the line" disc. */
function clipDisc(d: Disc, clipId: string): string {
  const c = BADGE_COLOURS;
  const inner = d.r * 0.9;
  const s = d.r * 0.72;
  return (
    `<circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(d.r)}" fill="${c.clipRing}"/>` +
    `<circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(inner)}" fill="${c.clipDisc}"/>` +
    `<clipPath id="${clipId}"><circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(inner)}"/></clipPath>` +
    `<g clip-path="url(#${clipId})">` +
    `<line x1="${n(d.cx - d.r)}" y1="${n(d.cy - d.r * 0.02)}" x2="${n(d.cx + d.r)}" y2="${n(d.cy - d.r * 0.36)}" stroke="#6d7175" stroke-width="${n(d.r * 0.12)}" stroke-linecap="round"/>` +
    `<line x1="${n(d.cx - d.r)}" y1="${n(d.cy - d.r * 0.05)}" x2="${n(d.cx + d.r)}" y2="${n(d.cy - d.r * 0.39)}" stroke="#a9adb1" stroke-width="${n(d.r * 0.04)}" stroke-linecap="round"/>` +
    carabiner(d.cx - d.r * 0.22, d.cy - d.r * 0.2, s) +
    carabiner(d.cx + d.r * 0.14, d.cy - d.r * 0.26, s) +
    `</g>`
  );
}

function numberDisc(d: Disc, num: number): string {
  const c = BADGE_COLOURS;
  const digits = String(num).length;
  const size = d.r * (digits === 1 ? 1.62 : digits === 2 ? 1.34 : 1.0);
  return (
    `<circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(d.r)}" fill="${c.numberDisc}" stroke="${c.numberRing}" stroke-width="${n(d.r * 0.11)}"/>` +
    `<text x="${n(d.cx)}" y="${n(d.cy + size * 0.36)}" text-anchor="middle" font-family="'Arial Black', 'Helvetica Neue', Arial, sans-serif" font-weight="900" font-size="${n(size)}" fill="#000000">${num}</text>`
  );
}

/** The crossing's picture: the owner's image if there is one, else the drawing. */
function pictureDisc(
  d: Disc,
  scene: StationScene,
  imageHref: string | null,
  clipId: string,
): string {
  const c = BADGE_COLOURS;
  const inner = d.r * 0.92;
  const body = imageHref
    ? `<image href="${imageHref}" x="${n(d.cx - inner)}" y="${n(d.cy - inner)}" width="${n(inner * 2)}" height="${n(inner * 2)}" preserveAspectRatio="xMidYMid slice"/>`
    : `<g transform="translate(${n(d.cx)} ${n(d.cy)}) scale(${n(inner / 100) || 1})">${sceneDrawing(scene)}</g>`;
  return (
    `<circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(inner)}" fill="#ffffff"/>` +
    `<clipPath id="${clipId}"><circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(inner)}"/></clipPath>` +
    `<g clip-path="url(#${clipId})">${body}</g>` +
    `<circle cx="${n(d.cx)}" cy="${n(d.cy)}" r="${n(d.r * 0.96)}" fill="none" stroke="${c.pictureRing}" stroke-width="${n(d.r * 0.08)}"/>`
  );
}

export interface BadgeSvgOptions {
  /** The owner's picture for the badge's scene, as a URL the SVG can load. */
  readonly imageHref?: string | null;
  /** Printed size: sets the SVG's width and height in millimetres. */
  readonly diameterMm?: number;
  /** Makes the clip ids unique when several badges share one page. */
  readonly idPrefix?: string;
  /** The text a screen reader says for the badge. */
  readonly label?: string;
}

/** The whole badge as one SVG document. */
export function badgeSvg(b: StationBadge, opts: BadgeSvgOptions = {}): string {
  const places = BADGE_PLACES[layoutOf(b)];
  const prefix = (opts.idPrefix ?? `b-${b.id}`).replace(/[^\w-]/g, '');
  const size = opts.diameterMm
    ? ` width="${opts.diameterMm}mm" height="${opts.diameterMm}mm"`
    : '';
  const label = (opts.label ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;');
  const parts = [
    `<circle cx="500" cy="500" r="490" fill="#ffffff" stroke="${BADGE_COLOURS.outline}" stroke-width="14"/>`,
    places.number && b.number !== null
      ? numberDisc(places.number, b.number)
      : '',
    peoplePanel(places.people, b.maxPeople),
    places.clip && b.clipRule ? clipDisc(places.clip, `${prefix}-clip`) : '',
    pictureDisc(
      places.picture,
      b.scene,
      opts.imageHref ?? null,
      `${prefix}-pic`,
    ),
  ];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"${size}` +
    (label ? ` role="img" aria-label="${label}"` : '') +
    `>${label ? `<title>${label}</title>` : ''}${parts.join('')}</svg>`
  );
}

/** The badge as a data URL, for an `<img>` or a canvas. */
export function badgeDataUrl(
  b: StationBadge,
  opts: BadgeSvgOptions = {},
): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(badgeSvg(b, opts))}`;
}
