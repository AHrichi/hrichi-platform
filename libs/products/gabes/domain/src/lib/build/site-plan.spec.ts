import type { CourseElement, Palm } from './models';
import {
  bearingBetween,
  cameraHeading,
  distanceBetween,
  elementPath,
  fromSighting,
  gpsLayout,
  nearest,
  nextCode,
  connectLine,
  dropLastEnd,
  lineEnds,
  spotPlaces,
  nextPalmCode,
  planGeo,
  mapTiles,
  tileZoom,
  toLatLon,
  toPlan,
  pathLength,
  planBounds,
  roundPoint,
  spanFromSightings,
  deleteElement,
  freeSpot,
  nudge,
} from './site-plan';
import { buildEvent, foldBuild } from './events';

const palm = (id: string, extra: Partial<Palm> = {}): Palm => ({
  id,
  code: id,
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
  lat: null,
  lon: null,
  note: '',
  photoIds: [],
  ...extra,
});

const element = (extra: Partial<CourseElement>): CourseElement => ({
  id: 'e',
  code: 'Z-1',
  name: '',
  kind: 'zipline',
  stage: 'planned',
  palmIds: [],
  plan: [],
  note: '',
  photoIds: [],
  ...extra,
});

describe('site plan', () => {
  it('reads where the back camera looks', () => {
    // Upright, facing north, then east, south and west.
    expect(cameraHeading(0, 90, 0)).toBeCloseTo(0, 6);
    expect(cameraHeading(270, 90, 0)).toBeCloseTo(90, 6);
    expect(cameraHeading(180, 90, 0)).toBeCloseTo(180, 6);
    expect(cameraHeading(90, 90, 0)).toBeCloseTo(270, 6);
    // Tilted up or down, it still looks the same way.
    expect(cameraHeading(270, 120, 0)).toBeCloseTo(90, 6);
    expect(cameraHeading(270, 60, 0)).toBeCloseTo(90, 6);
    // Flat on its back the camera looks at the ground: no heading.
    expect(cameraHeading(0, 0, 0)).toBeNull();
  });

  it('places a point from a sighting', () => {
    const p = fromSighting({ x: 10, y: 5 }, 20, 90);
    expect(p.x).toBeCloseTo(30, 9);
    expect(p.y).toBeCloseTo(5, 9);
    expect(bearingBetween({ x: 10, y: 5 }, p)).toBeCloseTo(90, 9);
    expect(distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it('finds the span between two sightings, with its ±', () => {
    const r = spanFromSightings(
      { distanceM: 3, errorM: 0, headingDeg: 0 },
      { distanceM: 4, errorM: 0, headingDeg: 90 },
      0,
    );
    expect(r.spanM).toBeCloseTo(5, 9);
    expect(r.errorM).toBeCloseTo(0, 9);
    const fuzzy = spanFromSightings(
      { distanceM: 3, errorM: 0.1, headingDeg: 0 },
      { distanceM: 4, errorM: 0.1, headingDeg: 90 },
      5,
    );
    expect(fuzzy.errorM).toBeGreaterThan(0.1);
  });

  it('draws an element from its own point through its palms', () => {
    const palms = new Map([
      ['p1', palm('p1', { at: { x: 30, y: 0 } })],
      ['p2', palm('p2')],
    ]);
    const zip = element({ at: { x: 0, y: 0 }, palmIds: ['p1'] });
    const path = elementPath(zip, palms);
    expect(path).toEqual({
      points: [
        { x: 0, y: 0 },
        { x: 30, y: 0 },
      ],
      complete: true,
    });
    expect(pathLength(path.points)).toBe(30);
    // A palm not placed yet leaves the line incomplete.
    expect(
      elementPath(element({ palmIds: ['p1', 'p2'] }), palms).complete,
    ).toBe(false);
    expect(planBounds(path.points)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 30,
      maxY: 0,
    });
    expect(planBounds([])).toBeNull();
  });

  it('snaps to the nearest point within reach', () => {
    const towers = [
      { id: 'a', at: { x: 0, y: 0 } },
      { id: 'b', at: { x: 5, y: 0 } },
    ];
    expect(nearest({ x: 4, y: 0.5 }, towers, 2)?.id).toBe('b');
    expect(nearest({ x: 20, y: 0 }, towers, 2)).toBeNull();
    expect(roundPoint({ x: 1.234, y: -5.678 })).toEqual({ x: 1.2, y: -5.7 });
  });

  it('lays out palms from GPS, tied to the plan', () => {
    const a = palm('a', { lat: 33.88, lon: 10.1 });
    const b = palm('b', { lat: 33.8801, lon: 10.1 });
    // An empty plan: the first fix goes at the origin.
    const first = gpsLayout([a, b]);
    expect(first.get('a')).toEqual({ x: 0, y: 0 });
    expect(first.get('b')?.y).toBeCloseTo(11.1, 1);
    // A palm placed by hand and fixed by GPS ties the others to it.
    const tied = gpsLayout([{ ...a, at: { x: 50, y: 50 } }, b]);
    expect(tied.has('a')).toBe(false);
    expect(tied.get('b')?.x).toBeCloseTo(50, 6);
    expect(tied.get('b')?.y).toBeCloseTo(61.1, 1);
    // A hand-drawn plan with no GPS tie is never shifted.
    expect(gpsLayout([palm('c', { at: { x: 1, y: 1 } }), b]).size).toBe(0);
  });

  it('numbers new elements by kind', () => {
    const els = [
      element({ id: 'a', code: 'Z-01' }),
      element({ id: 'b', code: 'z-07' }),
      element({ id: 'c', code: 'T-02', kind: 'tower' }),
    ];
    expect(nextCode('zipline', els)).toBe('Z-08');
    expect(nextCode('tower', els)).toBe('T-03');
    expect(nextCode('bridge', els)).toBe('B-01');
  });

  it('numbers new palms', () => {
    expect(
      nextPalmCode([palm('a', { code: 'P-03' }), palm('b', { code: 'p7' })]),
    ).toBe('P-08');
    expect(nextPalmCode([])).toBe('P-01');
  });

  it('ties the plan to the map through a palm with a place and a fix', () => {
    expect(planGeo([palm('a', { at: { x: 1, y: 1 } })])).toBeNull();
    const geo = planGeo([
      palm('a', { lat: 33.88, lon: 10.1 }),
      palm('b', { at: { x: 10, y: -5 }, lat: 33.881, lon: 10.101 }),
    ]);
    expect(geo?.palms).toBe(1);
    if (!geo) return;
    const p = toPlan(geo, { lat: 33.88, lon: 10.1 });
    expect(p.x).toBeCloseTo(10 - 92.4, 0);
    expect(p.y).toBeCloseTo(-5 - 111.2, 0);
    const back = toLatLon(geo, p);
    expect(back.lat).toBeCloseTo(33.88, 7);
    expect(back.lon).toBeCloseTo(10.1, 7);
  });

  it('sits the plan on the map by all its tied palms', () => {
    // b's fix is 4 m east of where its place says: the plan splits it.
    const a = palm('a', { at: { x: 0, y: 0 }, lat: 33.88, lon: 10.1 });
    const east = toLatLon(
      { anchor: { lat: 33.88, lon: 10.1 }, at: { x: 0, y: 0 }, palms: 1 },
      { x: 24, y: 0 },
    );
    const b = palm('b', { at: { x: 20, y: 0 }, ...east });
    const geo = planGeo([a, b]);
    expect(geo?.palms).toBe(2);
    if (!geo) return;
    expect(toPlan(geo, { lat: 33.88, lon: 10.1 }).x).toBeCloseTo(-2, 1);
    expect(toPlan(geo, east).x).toBeCloseTo(22, 1);
  });

  it('lists the map tiles under a view, and none when too many', () => {
    const geo = planGeo([
      palm('a', { at: { x: 0, y: 0 }, lat: 33.88, lon: 10.1 }),
    ]);
    if (!geo) throw new Error('no geo');
    expect(tileZoom(0.25, 33.88)).toBe(19);
    expect(tileZoom(1000, 33.88)).toBe(7);
    const tiles = mapTiles(
      geo,
      { minX: -50, minY: -50, maxX: 50, maxY: 50 },
      18,
    );
    expect(tiles.length).toBeGreaterThan(0);
    const covers = tiles.some(
      (t) => t.nw.x <= 0 && t.se.x >= 0 && t.nw.y >= 0 && t.se.y <= 0,
    );
    expect(covers).toBe(true);
    expect(
      mapTiles(geo, { minX: -5000, minY: -5000, maxX: 5000, maxY: 5000 }, 19),
    ).toEqual([]);
  });

  describe('connecting lines', () => {
    const palms = new Map([
      ['p1', palm('p1', { at: { x: 0, y: 0 } })],
      ['p2', palm('p2', { at: { x: 30, y: 0 } })],
      ['p3', palm('p3', { at: { x: 10, y: 0 } })],
      ['p4', palm('p4')],
    ]);
    const tower = element({
      id: 't1',
      code: 'T-01',
      kind: 'tower',
      palmIds: [],
      at: { x: 0, y: 20 },
    });
    const deck = element({
      id: 'd1',
      code: 'PF-01',
      kind: 'platform',
      palmIds: ['p2'],
      at: null,
    });
    const zip = element({
      id: 'z1',
      code: 'Z-01',
      kind: 'zipline',
      palmIds: [],
      at: null,
      fromId: 't1',
    });
    const elements = new Map([tower, deck, zip].map((e) => [e.id, e]));
    const spots = spotPlaces(elements.values(), palms);

    it('starts at the tower and follows it', () => {
      expect(spots.get('d1')).toEqual({ x: 30, y: 0 });
      expect(elementPath(zip, palms, spots).points).toEqual([{ x: 0, y: 20 }]);
      const moved = new Map(spots).set('t1', { x: 5, y: 25 });
      expect(elementPath(zip, palms, moved).points[0]).toEqual({ x: 5, y: 25 });
    });

    it('suggests the nearest ends, not its own start', () => {
      const ends = lineEnds(zip, palms, spots, elements);
      expect(ends.map((e) => e.id)).toEqual(['p1', 'p3', 'p2']);
      expect(ends[0].distanceM).toBeCloseTo(20, 5);
      expect(ends[0].bearingDeg).toBeCloseTo(180, 5);
    });

    it('runs on to a palm, then ends at a tower, and back', () => {
      const a = connectLine(zip, { type: 'palm', id: 'p3' });
      expect(a?.palmIds).toEqual(['p3']);
      expect(connectLine(zip, { type: 'element', id: 't1' })).toBeNull();
      const other = element({
        id: 't2',
        code: 'T-02',
        kind: 'tower',
        palmIds: [],
        at: { x: 50, y: 0 },
      });
      const b = connectLine(a ?? zip, { type: 'element', id: other.id });
      expect(b?.toId).toBe('t2');
      const withEnd = new Map(spots).set('t2', { x: 50, y: 0 });
      const path = elementPath(b ?? zip, palms, withEnd);
      expect(path.points).toHaveLength(3);
      expect(pathLength(path.points)).toBeCloseTo(Math.hypot(10, 20) + 40, 5);
      expect(lineEnds(b ?? zip, palms, withEnd, elements)).toEqual([]);
      expect(dropLastEnd(b ?? zip).toId).toBeNull();
      expect(dropLastEnd(a ?? zip).palmIds).toEqual([]);
    });
  });
});

describe('deleting an element', () => {
  const tower = element({
    id: 't',
    code: 'T-01',
    kind: 'tower',
    at: { x: 5, y: 5 },
  });
  const line = element({
    id: 'z',
    code: 'Z-01',
    kind: 'zipline',
    fromId: 't',
    at: null,
    toId: null,
  });
  const back = element({
    id: 'b',
    code: 'C-01',
    kind: 'cable-span',
    toId: 't',
  });

  it('marks it deleted and lets go of the lines tied to it', () => {
    const saved = deleteElement(
      tower,
      [tower, line, back],
      '2026-12-13T10:00:00Z',
    );
    expect(saved[0]).toMatchObject({
      id: 't',
      deletedAt: '2026-12-13T10:00:00Z',
    });
    expect(saved.find((e) => e.id === 'z')).toMatchObject({
      fromId: null,
      at: { x: 5, y: 5 },
    });
    expect(saved.find((e) => e.id === 'b')).toMatchObject({ toId: null });
    expect(saved).toHaveLength(3);
  });

  it('drops out of the state, and comes back when saved again', () => {
    const ev = (id: string, at: string, data: CourseElement) =>
      buildEvent(id, 'element.saved', at, null, data);
    const gone = foldBuild([
      ev('1', '2026-12-13T09:00:00Z', tower),
      ev('2', '2026-12-13T10:00:00Z', {
        ...tower,
        deletedAt: '2026-12-13T10:00:00Z',
      }),
    ]);
    expect(gone.elements.has('t')).toBe(false);
    const undone = foldBuild([
      ev('1', '2026-12-13T09:00:00Z', tower),
      ev('2', '2026-12-13T10:00:00Z', {
        ...tower,
        deletedAt: '2026-12-13T10:00:00Z',
      }),
      ev('3', '2026-12-13T10:01:00Z', { ...tower, deletedAt: null }),
    ]);
    expect(undone.elements.get('t')?.code).toBe('T-01');
  });
});

describe('a free spot on the plan', () => {
  it('keeps a clear drop where it is', () => {
    expect(freeSpot({ x: 0, y: 0 }, [{ x: 10, y: 0 }], 3)).toEqual({
      x: 0,
      y: 0,
    });
  });

  it('moves a drop off something already there, just clear of it', () => {
    const p = freeSpot(
      { x: 0, y: 0 },
      [
        { x: 0, y: 0 },
        { x: 1.5, y: 0 },
      ],
      3,
    );
    expect(distanceBetween(p, { x: 0, y: 0 })).toBeGreaterThanOrEqual(3);
    expect(distanceBetween(p, { x: 1.5, y: 0 })).toBeGreaterThanOrEqual(3);
    expect(distanceBetween(p, { x: 0, y: 0 })).toBeLessThanOrEqual(4.6);
  });

  it('nudges by metres', () => {
    expect(nudge({ x: 1, y: 1 }, 0.5, -0.5)).toEqual({ x: 1.5, y: 0.5 });
  });
});
