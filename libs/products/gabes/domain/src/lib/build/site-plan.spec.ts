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
  pathLength,
  planBounds,
  roundPoint,
  spanFromSightings,
} from './site-plan';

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
});
