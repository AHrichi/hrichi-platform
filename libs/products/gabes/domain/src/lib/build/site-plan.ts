import { localXY } from './measure';
import {
  type CourseElement,
  type ElementKind,
  type Palm,
  type PlanPoint,
  SITE_KINDS,
} from './models';

/**
 * The park's site plan (ADR-0037): palms and course elements placed in
 * metres, x to the east and y to the north. Places come from a drag on the
 * plan, from a camera sighting off a palm already placed, or from GPS. It
 * is a sketch to plan and build by, not a survey.
 */

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/**
 * The compass direction the back camera looks, degrees clockwise from
 * north, from an absolute orientation (alpha measured from north). The
 * camera looks down the phone's −z axis; with the W3C Z-X'-Y'' angles its
 * east and north parts are:
 *   east  = −cos α sin γ − sin α sin β cos γ
 *   north = −sin α sin γ + cos α sin β cos γ
 * Null when the camera points straight up or down.
 */
export function cameraHeading(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number,
): number | null {
  const a = alphaDeg * RAD;
  const b = betaDeg * RAD;
  const g = gammaDeg * RAD;
  const east =
    -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const north =
    -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  if (Math.hypot(east, north) < 1e-3) return null;
  // Upright, facing north: α 0 gives (0, 1). Turned to face east, α is 270
  // (it grows counter-clockwise) and this gives (1, 0): a heading of 90.
  return (((Math.atan2(east, north) * DEG) % 360) + 360) % 360;
}

/** The point a distance away along a compass bearing. */
export function fromSighting(
  from: PlanPoint,
  distanceM: number,
  bearingDeg: number,
): PlanPoint {
  const b = bearingDeg * RAD;
  return {
    x: from.x + distanceM * Math.sin(b),
    y: from.y + distanceM * Math.cos(b),
  };
}

export function distanceBetween(a: PlanPoint, b: PlanPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Compass bearing from one point to another, degrees from north. */
export function bearingBetween(a: PlanPoint, b: PlanPoint): number {
  return (((Math.atan2(b.x - a.x, b.y - a.y) * DEG) % 360) + 360) % 360;
}

export interface Sighted {
  readonly distanceM: number;
  /** How far off the distance may be, m. */
  readonly errorM: number;
  readonly headingDeg: number;
}

/**
 * The distance between two things sighted from one spot, by the law of
 * cosines, with its ±: each distance's own error, and a compass error on
 * the angle between them (a phone compass is good to a few degrees).
 */
export function spanFromSightings(
  a: Sighted,
  b: Sighted,
  headingErrorDeg: number,
): { spanM: number; errorM: number } {
  const theta = (b.headingDeg - a.headingDeg) * RAD;
  const span = Math.sqrt(
    Math.max(
      0,
      a.distanceM ** 2 +
        b.distanceM ** 2 -
        2 * a.distanceM * b.distanceM * Math.cos(theta),
    ),
  );
  if (span < 1e-6) {
    return { spanM: 0, errorM: a.errorM + b.errorM };
  }
  const dA = Math.abs(a.distanceM - b.distanceM * Math.cos(theta)) / span;
  const dB = Math.abs(b.distanceM - a.distanceM * Math.cos(theta)) / span;
  const dTheta = Math.abs(a.distanceM * b.distanceM * Math.sin(theta)) / span;
  return {
    spanM: span,
    errorM: dA * a.errorM + dB * b.errorM + dTheta * headingErrorDeg * RAD * 2,
  };
}

/**
 * An element's line on the plan: where it starts (the tower or platform
 * it starts at, or its own point), each palm it hangs on in order, then
 * the tower or platform it ends at. `complete` is false while any of them
 * isn't placed yet. `spots` gives where towers and platforms stand
 * (`spotPlaces`); without it, a line drawn to one is incomplete.
 */
export function elementPath(
  element: CourseElement,
  palms: ReadonlyMap<string, Palm>,
  spots: ReadonlyMap<string, PlanPoint> = new Map(),
): { points: PlanPoint[]; complete: boolean } {
  const points: PlanPoint[] = [];
  let complete = true;
  const start = element.fromId ? spots.get(element.fromId) : element.at;
  if (start) points.push(start);
  else if (element.fromId) complete = false;
  if (element.kind === 'fence') {
    if (start) points.push(...(element.corners ?? []));
    // A closed fence comes back to where it started.
    if (element.closed && points.length > 2) points.push(points[0]);
    return { points, complete: points.length > 1 };
  }
  for (const id of element.palmIds) {
    const at = palms.get(id)?.at;
    if (at) points.push(at);
    else complete = false;
  }
  if (element.toId) {
    const end = spots.get(element.toId);
    if (end) points.push(end);
    else complete = false;
  }
  return { points, complete: complete && points.length > 0 };
}

/** Games that run from one point to another. */
export const LINE_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'zipline',
  'cable-span',
  'bridge',
  'net',
  'plank-steps',
  'hanging-beams',
  'hanging-logs',
  'barrel',
]);

/**
 * Where each tower, platform and other spot stands: its own point, or the
 * palm it is built round.
 */
export function spotPlaces(
  elements: Iterable<CourseElement>,
  palms: ReadonlyMap<string, Palm>,
): Map<string, PlanPoint> {
  const out = new Map<string, PlanPoint>();
  for (const e of elements) {
    // Lines start and end at towers and platforms, not at the toilets.
    if (LINE_KINDS.has(e.kind) || SITE_KINDS.has(e.kind)) continue;
    const at = e.at ?? (e.palmIds[0] ? palms.get(e.palmIds[0])?.at : null);
    if (at) out.set(e.id, at);
  }
  return out;
}

/** Something a line can run to: a palm, or a tower or platform. */
export interface LineEnd {
  readonly type: 'palm' | 'element';
  readonly id: string;
  readonly at: PlanPoint;
  readonly distanceM: number;
  readonly bearingDeg: number;
}

/**
 * Where a line could go next, nearest first: palms it doesn't already
 * hang on, and towers and platforms other than its start, measured from
 * its last point. A platform built round a palm stands for that palm.
 */
export function lineEnds(
  line: CourseElement,
  palms: ReadonlyMap<string, Palm>,
  spots: ReadonlyMap<string, PlanPoint>,
  elements: ReadonlyMap<string, CourseElement>,
  limit = 4,
): LineEnd[] {
  const path = elementPath(line, palms, spots);
  const from = path.points.at(-1);
  if (!from || line.toId) return [];
  const used = new Set(line.palmIds);
  const out: LineEnd[] = [];
  for (const p of palms.values()) {
    if (!p.at || used.has(p.id)) continue;
    out.push(end('palm', p.id, from, p.at));
  }
  for (const [id, at] of spots) {
    const e = elements.get(id);
    if (!e || id === line.fromId || id === line.id) continue;
    // A platform round a palm: the palm is the end.
    if (!e.at && e.palmIds.length > 0) continue;
    out.push(end('element', id, from, at));
  }
  return out
    .filter((x) => x.distanceM > 0.5)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
}

function end(
  type: 'palm' | 'element',
  id: string,
  from: PlanPoint,
  at: PlanPoint,
): LineEnd {
  return {
    type,
    id,
    at,
    distanceM: distanceBetween(from, at),
    bearingDeg: bearingBetween(from, at),
  };
}

/**
 * A line run on to an end: a palm is added after its palms (a line that
 * ended at a tower then goes on from it, so the tower end is dropped); a
 * tower or platform becomes its end. Its own start is refused (null).
 */
export function connectLine(
  line: CourseElement,
  to: { readonly type: 'palm' | 'element'; readonly id: string },
): CourseElement | null {
  if (to.type === 'element') {
    if (to.id === line.fromId || to.id === line.id) return null;
    return { ...line, toId: to.id };
  }
  if (line.palmIds.at(-1) === to.id) return null;
  return {
    ...line,
    palmIds: [...line.palmIds.filter((id) => id !== to.id), to.id],
    toId: null,
  };
}

/** The line without its last end: the tower it ends at, or its last palm. */
export function dropLastEnd(line: CourseElement): CourseElement {
  return line.toId
    ? { ...line, toId: null }
    : { ...line, palmIds: line.palmIds.slice(0, -1) };
}

/** The length along a line of points, m. */
export function pathLength(points: readonly PlanPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceBetween(points[i - 1], points[i]);
  }
  return total;
}

/** The box around some points, or null for none. */
export function planBounds(
  points: readonly PlanPoint[],
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (points.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

/** The nearest of some points within a distance, for snapping. */
export function nearest<T extends { readonly at: PlanPoint }>(
  p: PlanPoint,
  candidates: readonly T[],
  withinM: number,
): T | null {
  let best: T | null = null;
  let bestD = withinM;
  for (const c of candidates) {
    const d = distanceBetween(p, c.at);
    if (d <= bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

/**
 * Places for the palms that have a GPS fix but no place on the plan. A palm
 * with both a place and a fix ties GPS to the plan; with none, the first
 * palm with a fix goes at the origin (only while the plan is empty, so a
 * hand-drawn plan is never shifted). GPS is good to a few metres.
 */
export function gpsLayout(palms: readonly Palm[]): Map<string, PlanPoint> {
  const out = new Map<string, PlanPoint>();
  const fixed = palms.filter((p) => p.lat !== null && p.lon !== null);
  const anchor = fixed.find((p) => p.at);
  let origin: { lat: number; lon: number };
  let shift: PlanPoint;
  if (anchor?.at) {
    origin = { lat: anchor.lat as number, lon: anchor.lon as number };
    shift = anchor.at;
  } else {
    if (palms.some((p) => p.at)) return out;
    const first = fixed[0];
    if (!first) return out;
    origin = { lat: first.lat as number, lon: first.lon as number };
    shift = { x: 0, y: 0 };
  }
  for (const p of fixed) {
    if (p.at) continue;
    const xy = localXY(origin, { lat: p.lat as number, lon: p.lon as number });
    out.set(p.id, { x: shift.x + xy.x, y: shift.y + xy.y });
  }
  return out;
}

/** Rounds a plan point to the nearest 10 cm. */
export function roundPoint(p: PlanPoint): PlanPoint {
  return { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
}

/** The letters a new element's code starts with, by kind. */
const PREFIX: Record<ElementKind, string> = {
  tower: 'T',
  platform: 'PF',
  'cable-span': 'C',
  zipline: 'Z',
  bridge: 'B',
  net: 'N',
  'plank-steps': 'PS',
  'hanging-beams': 'HB',
  'hanging-logs': 'HL',
  barrel: 'BA',
  ladder: 'L',
  stairs: 'ST',
  pole: 'PO',
  'ground-anchor': 'GA',
  other: 'X',
  fence: 'F',
  'trunk-guard': 'TG',
  'main-gate': 'G',
  'side-gate': 'D',
  toilet: 'WC',
  kitchen: 'K',
  'meeting-room': 'M',
  cinema: 'CI',
  'climbing-wall': 'CW',
  'paintball-field': 'PB',
  house: 'H',
};

/** The next free code for a kind, e.g. "Z-03". */
export function nextCode(
  kind: ElementKind,
  elements: readonly CourseElement[],
): string {
  const prefix = PREFIX[kind];
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let top = 0;
  for (const e of elements) {
    const n = pattern.exec(e.code)?.[1];
    if (n) top = Math.max(top, Number(n));
  }
  return `${prefix}-${String(top + 1).padStart(2, '0')}`;
}

/** The next free palm code, e.g. "P-04". */
export function nextPalmCode(palms: readonly Palm[]): string {
  let top = 0;
  for (const p of palms) {
    const n = /^P-?(\d+)$/i.exec(p.code.trim())?.[1];
    if (n) top = Math.max(top, Number(n));
  }
  return `P-${String(top + 1).padStart(2, '0')}`;
}

/** A palm with nothing measured yet: what the plan and the guide add. */
export function blankPalm(
  id: string,
  code: string,
  place: {
    readonly at?: PlanPoint | null;
    readonly lat?: number | null;
    readonly lon?: number | null;
  } = {},
): Palm {
  return {
    id,
    code,
    species: '',
    heightM: null,
    circumferenceBaseCm: null,
    circumferenceAttachCm: null,
    attachHeightM: null,
    leanDeg: null,
    leanTowardDeg: null,
    crown: 'unknown',
    defects: [],
    irrigationNear: false,
    diggingNear: false,
    soil: '',
    lat: place.lat ?? null,
    lon: place.lon ?? null,
    at: place.at ?? null,
    note: '',
    photoIds: [],
  };
}

// ------------------------------------------------------------ the map --

const EARTH_M = 6_371_000;

interface LatLonPoint {
  readonly lat: number;
  readonly lon: number;
}

/**
 * How the plan sits on the earth, from the palms that have both a place on
 * the plan and a GPS fix: the plan is shifted to sit best on all of them,
 * so one palm's GPS error counts less the more palms there are. With none,
 * the plan has no map under it. The plan is never turned: north is up on
 * both.
 */
export interface PlanGeo {
  /** A reference point on the earth... */
  readonly anchor: LatLonPoint;
  /** ...and where it is on the plan. */
  readonly at: PlanPoint;
  /** How many palms and elements tie the plan to the map. */
  readonly palms: number;
}

export function planGeo(
  palms: readonly Palm[],
  elements: readonly CourseElement[] = [],
): PlanGeo | null {
  const tied: {
    at?: PlanPoint | null;
    lat?: number | null;
    lon?: number | null;
  }[] = [...palms, ...elements].filter(
    (x) => x.at && x.lat != null && x.lon != null,
  );
  const first = tied[0];
  if (!first) return null;
  const anchor = { lat: first.lat as number, lon: first.lon as number };
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of tied) {
    const xy = localXY(anchor, { lat: p.lat as number, lon: p.lon as number });
    xs.push((p.at as PlanPoint).x - xy.x);
    ys.push((p.at as PlanPoint).y - xy.y);
  }
  // The median, not the mean: one palm with a bad fix, or dragged far by
  // eye, doesn't drag the map under all the others.
  return { anchor, at: { x: median(xs), y: median(ys) }, palms: tied.length };
}

function median(values: readonly number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/**
 * Palms and elements whose GPS fix and place on the plan disagree by more
 * than `limitM` once the plan sits on the map: a rough fix to take again,
 * or a drop by eye to check. Worst first.
 */
export function offFromGps(
  palms: readonly Palm[],
  elements: readonly CourseElement[],
  limitM = 8,
): { id: string; type: 'palm' | 'element'; offM: number }[] {
  const geo = planGeo(palms, elements);
  if (!geo || geo.palms < 3) return [];
  const out: { id: string; type: 'palm' | 'element'; offM: number }[] = [];
  const check = (
    type: 'palm' | 'element',
    x: {
      id: string;
      at?: PlanPoint | null;
      lat?: number | null;
      lon?: number | null;
    },
  ) => {
    if (!x.at || x.lat == null || x.lon == null) return;
    const gps = toPlan(geo, { lat: x.lat, lon: x.lon });
    const offM = Math.hypot(gps.x - x.at.x, gps.y - x.at.y);
    if (offM > limitM) out.push({ id: x.id, type, offM });
  };
  for (const p of palms) check('palm', p);
  for (const e of elements) check('element', e);
  return out.sort((a, b) => b.offM - a.offM);
}

/** A GPS position on the plan. */
export function toPlan(geo: PlanGeo, p: LatLonPoint): PlanPoint {
  const xy = localXY(geo.anchor, p);
  return { x: geo.at.x + xy.x, y: geo.at.y + xy.y };
}

/** A plan point as latitude and longitude. */
export function toLatLon(geo: PlanGeo, p: PlanPoint): LatLonPoint {
  const dx = p.x - geo.at.x;
  const dy = p.y - geo.at.y;
  return {
    lat: geo.anchor.lat + (dy / EARTH_M) * DEG,
    lon:
      geo.anchor.lon + (dx / (EARTH_M * Math.cos(geo.anchor.lat * RAD))) * DEG,
  };
}

/** One map tile (Web Mercator, as OpenStreetMap serves them) on the plan. */
export interface MapTile {
  readonly z: number;
  readonly x: number;
  readonly y: number;
  /** Its north-west corner on the plan. */
  readonly nw: PlanPoint;
  /** Its south-east corner on the plan. */
  readonly se: PlanPoint;
}

/** OpenStreetMap's standard tiles go up to this zoom. */
export const MAX_TILE_ZOOM = 19;

function lonToTile(lon: number, z: number): number {
  return ((lon + 180) / 360) * 2 ** z;
}

function latToTile(lat: number, z: number): number {
  const r = lat * RAD;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
}

function tileToLon(x: number, z: number): number {
  return (x / 2 ** z) * 360 - 180;
}

function tileToLat(y: number, z: number): number {
  return Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * DEG;
}

/** The tile zoom whose pixels are about `metresPerPixel` at this latitude. */
export function tileZoom(metresPerPixel: number, lat: number): number {
  const equator = 156_543.034 * Math.cos(lat * RAD);
  const z = Math.round(Math.log2(equator / Math.max(metresPerPixel, 0.01)));
  return Math.min(Math.max(z, 2), MAX_TILE_ZOOM);
}

/**
 * The tiles that cover a part of the plan, at zoom `z`; at most `max`
 * (none when more would be needed, so a zoomed-out view never floods the
 * tile server).
 */
export function mapTiles(
  geo: PlanGeo,
  box: {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
  },
  z: number,
  max = 64,
): MapTile[] {
  const sw = toLatLon(geo, { x: box.minX, y: box.minY });
  const ne = toLatLon(geo, { x: box.maxX, y: box.maxY });
  const x0 = Math.floor(lonToTile(sw.lon, z));
  const x1 = Math.floor(lonToTile(ne.lon, z));
  const y0 = Math.floor(latToTile(ne.lat, z));
  const y1 = Math.floor(latToTile(sw.lat, z));
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > max) return [];
  const out: MapTile[] = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      out.push({
        z,
        x,
        y,
        nw: toPlan(geo, { lat: tileToLat(y, z), lon: tileToLon(x, z) }),
        se: toPlan(geo, { lat: tileToLat(y + 1, z), lon: tileToLon(x + 1, z) }),
      });
    }
  }
  return out;
}

/**
 * Where a palm found by GPS goes on the plan: through the map when the
 * plan has one; at the origin when nothing is placed yet (it then ties the
 * plan to the map); otherwise nowhere until the plan is tied.
 */
export function placeFromFix(
  palms: readonly Palm[],
  fix: { readonly lat: number; readonly lon: number },
): PlanPoint | null {
  const geo = planGeo(palms);
  if (geo) return roundPoint(toPlan(geo, fix));
  return palms.some((p) => p.at) ? null : { x: 0, y: 0 };
}

/**
 * What deleting an element saves: the element marked deleted, and every
 * line that started or ended at it let go of it. A line that started at
 * it keeps starting where it stood, so nothing jumps on the plan.
 */
export function deleteElement(
  target: CourseElement,
  elements: readonly CourseElement[],
  at: string,
): CourseElement[] {
  const changed: CourseElement[] = [{ ...target, deletedAt: at }];
  for (const e of elements) {
    if (e.id === target.id) continue;
    const from = e.fromId === target.id;
    const to = e.toId === target.id;
    if (!from && !to) continue;
    changed.push({
      ...e,
      ...(from ? { fromId: null, at: e.at ?? target.at ?? null } : {}),
      ...(to ? { toId: null } : {}),
    });
  }
  return changed;
}

/**
 * The nearest point to `want` that is at least `gap` metres from every
 * point in `taken`: so a drop on top of a palm or a tower lands beside it,
 * not on it. Rings out in steps of half the gap, twelve directions each;
 * gives `want` itself when it is already clear.
 */
export function freeSpot(
  want: PlanPoint,
  taken: readonly PlanPoint[],
  gap: number,
): PlanPoint {
  const clear = (p: PlanPoint) =>
    taken.every((t) => distanceBetween(p, t) >= gap);
  if (clear(want)) return want;
  for (let ring = 1; ring <= 20; ring++) {
    const r = (ring * gap) / 2;
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      const p = { x: want.x + r * Math.cos(a), y: want.y + r * Math.sin(a) };
      if (clear(p)) return roundPoint(p);
    }
  }
  return want;
}

/** A point moved by a step east and north, m. */
export function nudge(p: PlanPoint, dx: number, dy: number): PlanPoint {
  return roundPoint({ x: p.x + dx, y: p.y + dy });
}

/** A fence with one more corner. */
export function addCorner(fence: CourseElement, p: PlanPoint): CourseElement {
  return { ...fence, corners: [...(fence.corners ?? []), roundPoint(p)] };
}

/** A fence without its last corner. */
export function dropLastCorner(fence: CourseElement): CourseElement {
  return { ...fence, corners: (fence.corners ?? []).slice(0, -1) };
}

/**
 * Where a GPS fix puts something on the plan, standing at it (ADR-0037).
 * With the plan tied to the map by other palms or elements, it goes where
 * the fix says: on a big site a GPS fix beats a drop by eye. Without, it
 * keeps the place it has and its fix ties the plan to the map; with
 * nothing placed at all it starts the plan at the origin. Null when it
 * isn't placed and the plan can't place it yet.
 */
export function placeByGps(
  self: string,
  fix: { readonly lat: number; readonly lon: number },
  palms: readonly Palm[],
  elements: readonly CourseElement[],
  current: PlanPoint | null,
): { at: PlanPoint | null; moved: boolean } {
  const geo = planGeo(
    palms.filter((p) => p.id !== self),
    elements.filter((e) => e.id !== self),
  );
  if (geo) return { at: roundPoint(toPlan(geo, fix)), moved: true };
  if (current) return { at: current, moved: false };
  const empty = !palms.some((p) => p.at) && !elements.some((e) => e.at);
  return { at: empty ? { x: 0, y: 0 } : null, moved: false };
}

// -------------------------------------------------------- rotation --

/**
 * The plan turned on screen (ADR-0037): `deg` clockwise, so the site can
 * be seen the way one faces it, not only north up. Takes a plan point (x
 * east, y north) to screen axes (x right, y down) and back.
 */
export function toScreenAxes(p: PlanPoint, deg: number): PlanPoint {
  const a = deg * RAD;
  const sx = p.x;
  const sy = -p.y;
  return {
    x: sx * Math.cos(a) - sy * Math.sin(a),
    y: sx * Math.sin(a) + sy * Math.cos(a),
  };
}

export function fromScreenAxes(p: PlanPoint, deg: number): PlanPoint {
  const a = -deg * RAD;
  const sx = p.x * Math.cos(a) - p.y * Math.sin(a);
  const sy = p.x * Math.sin(a) + p.y * Math.cos(a);
  return { x: sx, y: -sy };
}

/** A turn brought into (-180, 180]. */
export function normTurn(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  return d > 180 ? d - 360 : d;
}
