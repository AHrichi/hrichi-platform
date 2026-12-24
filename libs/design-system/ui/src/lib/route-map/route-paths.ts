/**
 * How the lines of a route map run. Plain geometry, tested without a
 * browser: the map measures its stations and draws what this returns.
 * Everything is in pixels from the map's start edge, so a right-to-left
 * page only has to mirror the drawing.
 */

/** Where a station is drawn. */
export interface StationBox {
  readonly id: string;
  /** Its line, from 0. */
  readonly line: number;
  /** Its place on the line; 0 is the line's own head. */
  readonly row: number;
  /** The middle of its mark, and half the mark's width. */
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** Where its words end. */
  readonly end: number;
  readonly top: number;
  readonly bottom: number;
}

/** A line from a station to one that builds on it. */
export interface StationLink {
  readonly from: string;
  readonly to: string;
}

export interface LinkPath extends StationLink {
  readonly d: string;
  /** The arrowhead where it arrives. */
  readonly tip: string;
  /** Between neighbours: it runs on the route, which already joins them. */
  readonly along: boolean;
}

/** A piece of the route between two neighbours. */
export interface RailPath {
  readonly from: string;
  readonly to: string;
  /** The line it belongs to: the one it leads to. */
  readonly line: number;
  readonly d: string;
}

/** One column a line, or every line under the other in one list. */
export type RouteLayout = 'columns' | 'list';

type Point = readonly [x: number, y: number];

/** Between two lines side by side, px. */
const TRACK = 6;
const CORNER = 9;
/** Between a station and a line that leaves or reaches it. */
const CLEAR = 6;
/** Lines leave a little under the middle, so they don't lie on arrivals. */
const LEAVE = 8;
/** The route's own track before the next line. */
const RAIL_TRACK = 13;

const n = (value: number) => String(Math.round(value * 10) / 10);

/** A path through `points`, turning in round corners. */
export function roundedPath(points: readonly Point[], radius = CORNER): string {
  const kept: Point[] = [];
  for (const point of points) {
    const last = kept[kept.length - 1];
    if (last && last[0] === point[0] && last[1] === point[1]) continue;
    const before = kept[kept.length - 2];
    // A point on a straight run says nothing.
    if (
      before &&
      ((before[0] === last[0] && last[0] === point[0]) ||
        (before[1] === last[1] && last[1] === point[1]))
    ) {
      kept.pop();
    }
    kept.push(point);
  }
  if (kept.length < 2) return '';
  let d = `M${n(kept[0][0])} ${n(kept[0][1])}`;
  for (let i = 1; i < kept.length - 1; i++) {
    const [px, py] = kept[i - 1];
    const [x, y] = kept[i];
    const [qx, qy] = kept[i + 1];
    const into = Math.hypot(x - px, y - py);
    const out = Math.hypot(qx - x, qy - y);
    const r = Math.min(radius, into / 2, out / 2);
    d +=
      `L${n(x - ((x - px) / into) * r)} ${n(y - ((y - py) / into) * r)}` +
      `Q${n(x)} ${n(y)} ` +
      `${n(x + ((qx - x) / out) * r)} ${n(y + ((qy - y) / out) * r)}`;
  }
  const [x, y] = kept[kept.length - 1];
  return `${d}L${n(x)} ${n(y)}`;
}

/** An arrowhead with its point at `x`, `y`, facing the end or the start. */
function arrow(x: number, y: number, towardEnd: boolean): string {
  const back = towardEnd ? x - TRACK : x + TRACK;
  return `M${n(back)} ${n(y - 4)}L${n(x)} ${n(y)}L${n(back)} ${n(y + 4)}Z`;
}

/** From a station straight down the route to the next. */
function alongRoute(a: StationBox, b: StationBox): LinkPath {
  const end = b.y - b.r - 2;
  return {
    from: a.id,
    to: b.id,
    d: `M${n(a.x)} ${n(a.y + a.r + 2)}L${n(b.x)} ${n(end - 3)}`,
    tip:
      `M${n(b.x - 4.5)} ${n(end - TRACK)}L${n(b.x)} ${n(end)}` +
      `L${n(b.x + 4.5)} ${n(end - TRACK)}Z`,
    along: true,
  };
}

const inOrder = (a: StationBox, b: StationBox) =>
  a.line - b.line || a.row - b.row;

/** The route itself: down every line, then on to the head of the next. */
export function railPaths(
  boxes: readonly StationBox[],
  layout: RouteLayout,
): RailPath[] {
  const sorted = [...boxes].sort(inOrder);
  return sorted.slice(1).map((to, i) => {
    const from = sorted[i];
    const down = layout === 'list' || from.line === to.line;
    const track = to.x - to.r - RAIL_TRACK;
    return {
      from: from.id,
      to: to.id,
      line: to.line,
      d: roundedPath(
        down
          ? [
              [from.x, from.y],
              [to.x, to.y],
            ]
          : [
              [from.end + CLEAR, from.y],
              [track, from.y],
              [track, to.y],
              [to.x, to.y],
            ],
        CORNER * 1.5,
      ),
    };
  });
}

/**
 * Lines side by side: which stations have a track in a gutter or a street,
 * in a fixed order, so all the lines that leave one station share a trunk.
 */
class Tracks {
  private readonly users = new Map<number, StationBox[]>();

  use(key: number, station: StationBox): void {
    const list = this.users.get(key) ?? [];
    if (!list.includes(station)) list.push(station);
    this.users.set(key, list);
  }

  /** The station's place among those that share `key`, and their number. */
  place(key: number, station: StationBox): { at: number; of: number } {
    const list = this.users.get(key) ?? [];
    // Stations beside the gutter come first: their lines are the shortest.
    const sorted = [...list].sort(
      (a, b) =>
        Math.abs(a.line - key) - Math.abs(b.line - key) || inOrder(a, b),
    );
    return { at: sorted.indexOf(station), of: sorted.length };
  }
}

/** The links between stations in columns, along the gutters and streets. */
function columnLinks(
  boxes: readonly StationBox[],
  links: readonly (readonly [StationBox, StationBox])[],
): LinkPath[] {
  const gutters = new Tracks();
  const streets = new Tracks();
  // Gutter 0 is after line 0; street 0 is under the row of heads.
  const routes = links.map(([a, b]) => {
    const ahead = b.line > a.line;
    const back = b.line < a.line;
    const leave = back ? a.line - 1 : a.line;
    const arrive = ahead ? b.line - 1 : b.line;
    const street = leave === arrive ? null : b.row < a.row ? a.row - 1 : a.row;
    gutters.use(leave, a);
    gutters.use(arrive, a);
    if (street !== null) streets.use(street, a);
    return { a, b, ahead, back, leave, arrive, street };
  });

  const track = (gutter: number, station: StationBox): number => {
    const start =
      Math.max(...boxes.filter((s) => s.line === gutter).map((s) => s.end)) +
      CLEAR;
    const next = boxes.filter((s) => s.line === gutter + 1);
    const { at, of } = gutters.place(gutter, station);
    // Room for the route's own track, where there is a next line.
    const room = next.length
      ? Math.min(...next.map((s) => s.x - s.r)) - RAIL_TRACK - CLEAR - start
      : Infinity;
    return start + CLEAR + at * Math.min(TRACK, Math.max(1, room / of));
  };
  const level = (street: number, station: StationBox): number => {
    const above = boxes.filter((s) => s.row === street);
    const below = boxes.filter((s) => s.row === street + 1);
    const from = Math.max(...above.map((s) => s.bottom));
    const to = below.length
      ? Math.min(...below.map((s) => s.top))
      : from + 4 * TRACK;
    const { at, of } = streets.place(street, station);
    const gap = Math.min(TRACK, (to - from) / (of + 1));
    return (from + to) / 2 + (at - (of - 1) / 2) * gap;
  };

  return routes.map(({ a, b, ahead, back, leave, arrive, street }) => {
    const y = a.y + LEAVE;
    const out = track(leave, a);
    const into = track(arrive, a);
    const start: Point = back ? [a.x - a.r, y] : [a.end + CLEAR, y];
    const tipX = ahead ? b.x - b.r - 2 : b.end + CLEAR;
    const turn: Point[] =
      street === null
        ? []
        : [
            [out, level(street, a)],
            [into, level(street, a)],
          ];
    return {
      from: a.id,
      to: b.id,
      d: roundedPath([
        start,
        [out, y],
        ...turn,
        [into, b.y],
        [ahead ? tipX - 3 : tipX + 3, b.y],
      ]),
      tip: arrow(tipX, b.y, ahead),
      along: false,
    };
  });
}

/** The links between stations in one list, as arcs before the route. */
function listLinks(
  boxes: readonly StationBox[],
  links: readonly (readonly [StationBox, StationBox])[],
): LinkPath[] {
  const reach = new Map<StationBox, number>();
  for (const [a, b] of links) {
    reach.set(a, Math.max(reach.get(a) ?? 0, Math.abs(b.y - a.y)));
  }
  if (!links.length) return [];
  // The shortest arcs run nearest to the route.
  const order = [...reach].sort((p, q) => p[1] - q[1]).map(([s]) => s);
  const edge = Math.min(...boxes.map((s) => s.x - s.r));
  const step = Math.min(TRACK, (edge - 2 * TRACK) / Math.max(1, order.length));
  return links.map(([a, b]) => {
    const x = edge - 2 * TRACK - order.indexOf(a) * step;
    const tipX = b.x - b.r - 2;
    return {
      from: a.id,
      to: b.id,
      d: roundedPath([
        [a.x - a.r, a.y + LEAVE],
        [x, a.y + LEAVE],
        [x, b.y],
        [tipX - 3, b.y],
      ]),
      tip: arrow(tipX, b.y, true),
      along: false,
    };
  });
}

/** The links whose two stations are on the map. */
export function linkPaths(
  boxes: readonly StationBox[],
  links: readonly StationLink[],
  layout: RouteLayout,
): LinkPath[] {
  const at = new Map(boxes.map((box) => [box.id, box]));
  const known = links.flatMap((link) => {
    const a = at.get(link.from);
    const b = at.get(link.to);
    return a && b && a !== b ? [[a, b] as const] : [];
  });
  const besides = known.filter(
    ([a, b]) => a.line === b.line && b.row === a.row + 1,
  );
  const others = known.filter((pair) => !besides.includes(pair));
  return [
    ...besides.map(([a, b]) => alongRoute(a, b)),
    ...(layout === 'columns' ? columnLinks : listLinks)(boxes, others),
  ];
}
