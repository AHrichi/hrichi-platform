// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  badgeSvg,
  clampDiameter,
  COURSE_SCENES,
  defaultBadgeSet,
  duplicateNumbers,
  layoutOf,
  newBadge,
  nextNumber,
  normalizeBadgeSet,
  type StationBadge,
  type StationBadgeSet,
} from './station-badge';
import { sceneDrawing, STATION_SCENES } from './station-scenes';

const set = () =>
  defaultBadgeSet('course', 'Course', '2026-12-22T08:00:00Z', (i) => `b${i}`);

/** The rings in the people panel: green (allowed) and red (one too many). */
function rings(svg: string) {
  return {
    ok: (svg.match(/fill="#ffffff" stroke="#37a845"/g) ?? []).length,
    no: (svg.match(/fill="#ffffff" stroke="#e1262e"/g) ?? []).length,
  };
}

describe('station badges', () => {
  it('starts as the park’s printed set: ten numbered crossings and the wall', () => {
    const s = set();
    expect(s.badges).toHaveLength(11);
    expect(s.badges.map((b) => b.number)).toEqual([
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      null,
    ]);
    expect(s.badges.map((b) => b.scene)).toEqual([
      ...COURSE_SCENES,
      'climbing-wall',
    ]);
    // Two on a bridge at once, one in the barrel, on the bike, the slide
    // and the zip line.
    expect(s.badges.map((b) => b.maxPeople)).toEqual([
      2, 2, 2, 1, 2, 2, 2, 1, 1, 1, 1,
    ]);
    expect(layoutOf(s.badges[10] as StationBadge)).toBe('feature');
  });

  it('shows each number allowed, then the next one crossed out', () => {
    const one = badgeSvg(newBadge('a', 4, 'barrel'));
    expect(rings(one)).toEqual({ ok: 1, no: 1 });
    const two = badgeSvg({ ...newBadge('b', 1, 'plank-bridge'), maxPeople: 2 });
    expect(rings(two)).toEqual({ ok: 2, no: 1 });
    const three = badgeSvg({ ...newBadge('c', 1, 'net'), maxPeople: 3 });
    expect(rings(three)).toEqual({ ok: 3, no: 1 });
  });

  it('draws the number, the carabiner disc and the picture on a numbered badge', () => {
    const svg = badgeSvg(newBadge('a', 10, 'zipline'));
    expect(svg).toMatch(/<text[^>]*>10<\/text>/);
    expect(svg).toContain('fill="#fff200"'); // the carabiner disc
    expect(svg).toContain('clip-path="url(#b-a-pic)"');
  });

  it('leaves the number and the carabiners off a badge without a number', () => {
    const svg = badgeSvg(newBadge('w', null, 'climbing-wall'));
    expect(svg).not.toContain('<text');
    expect(svg).not.toContain('fill="#fff200"');
  });

  it('can leave the carabiner disc off a numbered badge', () => {
    const svg = badgeSvg({ ...newBadge('a', 2, 'net'), clipRule: false });
    expect(svg).not.toContain('fill="#fff200"');
  });

  it('puts the owner’s picture in place of the drawing', () => {
    const drawn = badgeSvg(newBadge('a', 1, 'net'));
    const own = badgeSvg(newBadge('a', 1, 'net'), {
      imageHref: 'data:image/png;base64,AAAA',
    });
    expect(drawn).not.toContain('<image');
    expect(own).toContain('<image href="data:image/png;base64,AAAA"');
  });

  it('prints at its size, and says what it shows', () => {
    const svg = badgeSvg(newBadge('a', 1, 'net'), {
      diameterMm: 400,
      label: 'Station 1 <net>',
    });
    expect(svg).toContain('width="400mm" height="400mm"');
    expect(svg).toContain('aria-label="Station 1 &lt;net>"');
  });

  it('has a drawing for every crossing, each one well-formed SVG', () => {
    for (const scene of STATION_SCENES) {
      const drawing = sceneDrawing(scene);
      expect(drawing.length, scene).toBeGreaterThan(200);
      // A browser won't draw an image whose markup is broken: every tag
      // opened is closed, and no tag is cut in two.
      const doc = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${drawing}</svg>`,
        'image/svg+xml',
      );
      expect(doc.querySelector('parsererror'), scene).toBeNull();
    }
    const whole = new DOMParser().parseFromString(
      badgeSvg(newBadge('a', 1, 'net'), { label: 'Station 1' }),
      'image/svg+xml',
    );
    expect(whole.querySelector('parsererror')).toBeNull();
  });

  it('numbers a new station after the highest, and finds two of a number', () => {
    const s = set();
    expect(nextNumber(s)).toBe(11);
    const twice: StationBadgeSet = {
      ...s,
      badges: [...s.badges, newBadge('x', 3, 'net')],
    };
    expect(duplicateNumbers(twice)).toEqual([3]);
    expect(duplicateNumbers(s)).toEqual([]);
  });

  it('reads back a damaged set safely', () => {
    const bad = {
      ...set(),
      diameterMm: 5,
      badges: [
        { id: 'a', number: 2.6, scene: 'net', maxPeople: 9, clipRule: true },
        {
          id: 'b',
          number: 3,
          scene: 'trampoline',
          maxPeople: 1,
          clipRule: true,
        },
      ],
      pictures: { net: 'img-1', trampoline: 'img-2', zipline: '' },
    } as unknown as StationBadgeSet;
    const s = normalizeBadgeSet(bad);
    expect(s.diameterMm).toBe(150);
    expect(s.badges).toEqual([
      { id: 'a', number: 3, scene: 'net', maxPeople: 3, clipRule: true },
    ]);
    expect(s.pictures).toEqual({ net: 'img-1' });
    expect(clampDiameter(Number.NaN)).toBe(400);
  });
});
