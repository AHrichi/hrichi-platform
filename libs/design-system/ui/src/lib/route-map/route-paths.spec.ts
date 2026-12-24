import {
  linkPaths,
  railPaths,
  roundedPath,
  type StationBox,
} from './route-paths';

/** A station 40 wide, 100 of words, in a grid 200 by 80. */
const at = (id: string, line: number, row: number): StationBox => ({
  id,
  line,
  row,
  x: 20 + line * 200,
  y: 30 + row * 80,
  r: 20,
  end: 140 + line * 200,
  top: 2 + row * 80,
  bottom: 58 + row * 80,
});

/** Every x and y a path names, in order. */
const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const corners = (d: string) => (d.match(/Q/g) ?? []).length;

const BOXES = [
  at('head-1', 0, 0),
  at('a', 0, 1),
  at('b', 0, 2),
  at('c', 0, 3),
  at('head-2', 1, 0),
  at('d', 1, 1),
  at('e', 1, 2),
  at('head-3', 2, 0),
  at('f', 2, 1),
  at('g', 2, 2),
];

describe('a path with round corners', () => {
  it('is straight between two points and drops the ones on the way', () => {
    expect(
      roundedPath([
        [0, 0],
        [0, 10],
        [0, 10],
        [0, 40],
      ]),
    ).toBe('M0 0L0 40');
  });

  it('turns before the corner and never past the middle of a short run', () => {
    expect(
      roundedPath([
        [0, 0],
        [30, 0],
        [30, 8],
      ]),
    ).toBe('M0 0L26 0Q30 0 30 4L30 8');
  });

  it('draws nothing without a second point', () => {
    expect(roundedPath([[5, 5]])).toBe('');
  });
});

describe('the route', () => {
  it('runs down each line, then on to the head of the next', () => {
    const rails = railPaths(BOXES, 'columns');
    expect(rails.map((r) => `${r.from}>${r.to}`)).toEqual([
      'head-1>a',
      'a>b',
      'b>c',
      'c>head-2',
      'head-2>d',
      'd>e',
      'e>head-3',
      'head-3>f',
      'f>g',
    ]);
    expect(rails[1].d).toBe('M20 110L20 190');
    // From the last station's words, up the gutter, to the next head.
    expect(rails[3].line).toBe(1);
    expect(corners(rails[3].d)).toBe(2);
    expect(numbers(rails[3].d).slice(-2)).toEqual([220, 30]);
  });

  it('is one straight run in a list', () => {
    const list = [at('head-1', 0, 0), at('a', 0, 1)];
    const rails = railPaths(
      [...list, { ...at('head-2', 0, 2), line: 1, row: 0 }],
      'list',
    );
    expect(rails.every((r) => corners(r.d) === 0)).toBe(true);
  });
});

describe('the links in columns', () => {
  const draw = (...pairs: [string, string][]) =>
    linkPaths(
      BOXES,
      pairs.map(([from, to]) => ({ from, to })),
      'columns',
    );

  it('go from the words of one station to the mark of the next', () => {
    const [link] = draw(['a', 'e']);
    const points = numbers(link.d);
    expect(points[0]).toBeGreaterThan(140);
    expect(points[0]).toBeLessThan(200);
    // They stop under the arrowhead, which touches the mark.
    expect(points.slice(-2)).toEqual([195, 190]);
    expect(numbers(link.tip)).toContain(198);
  });

  it('keep to the gutters and the streets between the rows', () => {
    const [link] = draw(['a', 'g']);
    const points = numbers(link.d);
    // Under row 1 and over row 2, clear of every station on line 2.
    const street = points.filter((_, i) => i % 2 === 1);
    expect(street.some((y) => y > 138 && y < 162)).toBe(true);
    for (let i = 0; i < points.length; i += 2) {
      const [x, y] = [points[i], points[i + 1]];
      const inside = BOXES.some(
        (s) => x > s.x - s.r && x < s.end && y > s.top && y < s.bottom,
      );
      expect(inside, `${x}, ${y}`).toBe(false);
    }
  });

  it('go over the row when the other station is higher', () => {
    const [link] = draw(['b', 'f']);
    const heights = numbers(link.d).filter((_, i) => i % 2 === 1);
    expect(Math.max(...heights)).toBe(198);
    expect(heights.some((y) => y > 138 && y < 162)).toBe(true);
  });

  it('share a trunk when they leave the same station', () => {
    const [toD, toE, other] = draw(['b', 'd'], ['b', 'e'], ['a', 'd']);
    const trunk = (d: string) => numbers(d)[4];
    expect(trunk(toD.d)).toBe(trunk(toE.d));
    expect(trunk(other.d)).not.toBe(trunk(toD.d));
  });

  it('can go back to an earlier line, and stay on one', () => {
    const [back, same] = draw(['f', 'c'], ['a', 'c']);
    // They arrive at the words, facing the start.
    expect(numbers(back.tip)[2]).toBe(146);
    expect(numbers(back.tip)[0]).toBeGreaterThan(146);
    expect(numbers(same.tip)[2]).toBe(146);
  });

  it('run on the route between neighbours', () => {
    const [link] = draw(['b', 'c']);
    expect(link.along).toBe(true);
    expect(link.d).toBe('M20 212L20 245');
    expect(numbers(link.tip).slice(2, 4)).toEqual([20, 248]);
    expect(draw(['a', 'c'])[0].along).toBe(false);
  });

  it('leave out a station that is not on the map', () => {
    expect(draw(['a', 'x'], ['x', 'a'], ['a', 'a'])).toEqual([]);
  });

  it('fit however many share a gutter', () => {
    const many = Array.from({ length: 12 }, (_, i) => at(`s${i}`, 0, i + 1));
    const target = at('t', 1, 1);
    const paths = linkPaths(
      [...many, target],
      many.map((s) => ({ from: s.id, to: 't' })),
      'columns',
    );
    for (const p of paths) {
      const xs = numbers(p.d).filter((_, i) => i % 2 === 0);
      expect(Math.max(...xs)).toBeLessThanOrEqual(target.x - target.r);
    }
  });
});

describe('the links in a list', () => {
  const list = ['a', 'b', 'c', 'd'].map((id, i) => ({
    ...at(id, 0, i),
    x: 60,
  }));

  it('are arcs before the route, the shortest nearest to it', () => {
    const paths = linkPaths(
      list,
      [
        { from: 'a', to: 'd' },
        { from: 'b', to: 'd' },
        { from: 'c', to: 'd' },
      ],
      'list',
    );
    const reach = paths.map((p) =>
      Math.min(...numbers(p.d).filter((_, i) => i % 2 === 0)),
    );
    // From c to its neighbour, the route itself.
    expect(reach[0]).toBe(60);
    expect(reach[1]).toBeLessThan(reach[2]);
    expect(reach[2]).toBeLessThan(40);
    expect(reach[1]).toBeGreaterThan(0);
  });
});
