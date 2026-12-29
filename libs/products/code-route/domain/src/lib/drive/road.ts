/**
 * A road as its middle line. Things on it are placed by `s`, the metres
 * driven along it, and `d`, the metres to the left of the middle (so our
 * own lane, on the right, is negative).
 */
export type RoadPiece =
  | { readonly kind: 'straight'; readonly length: number }
  | {
      readonly kind: 'bend';
      readonly radius: number;
      /** To the left when positive. */
      readonly degrees: number;
    };

export interface Slope {
  readonly from: number;
  readonly to: number;
  /** 0.08 climbs eight metres in a hundred. */
  readonly slope: number;
}

export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
}

export interface RoadPlace {
  readonly s: number;
  readonly d: number;
}

export interface Road {
  readonly length: number;
  /** From the middle to each kerb. */
  readonly halfWidth: number;
  /** The point at `s`, `d` metres to the left, facing along the road. */
  at(s: number, d?: number): Pose;
  /** Where a point is on the road, looking around `near`. */
  place(x: number, y: number, near: number): RoadPlace;
  slope(s: number): number;
  height(s: number): number;
}

export const straight = (length: number): RoadPiece => ({
  kind: 'straight',
  length,
});
export const bend = (radius: number, degrees: number): RoadPiece => ({
  kind: 'bend',
  radius,
  degrees,
});

/** Over how many metres a slope comes and goes. */
const EASE = 14;

export function buildRoad(
  pieces: readonly RoadPiece[],
  halfWidth: number,
  slopes: readonly Slope[] = [],
): Road {
  // A sample every metre: poses between two are close to straight.
  const samples: Pose[] = [{ x: 0, y: 0, heading: 0 }];
  let carry = 0;
  let pose: Pose = samples[0];
  const advance = (from: Pose, metres: number, curve: number): Pose => {
    const heading = from.heading + metres * curve;
    const middle = from.heading + (metres * curve) / 2;
    return {
      x: from.x + Math.cos(middle) * metres,
      y: from.y + Math.sin(middle) * metres,
      heading,
    };
  };
  for (const piece of pieces) {
    const turn = piece.kind === 'bend' ? (piece.degrees * Math.PI) / 180 : 0;
    const length =
      piece.kind === 'bend' ? Math.abs(turn) * piece.radius : piece.length;
    const curve = piece.kind === 'bend' ? turn / length : 0;
    let done = 0;
    while (length - done >= 1 - carry) {
      const metres = 1 - carry;
      pose = advance(pose, metres, curve);
      done += metres;
      carry = 0;
      samples.push(pose);
    }
    pose = advance(pose, length - done, curve);
    carry += length - done;
  }
  const length = samples.length - 1;

  const slope = (s: number): number =>
    slopes.reduce((sum, part) => {
      const into = Math.min(s - part.from, part.to - s) / EASE + 0.5;
      const share = Math.min(1, Math.max(0, into));
      return sum + part.slope * share * share * (3 - 2 * share);
    }, 0);
  const heights = [0];
  for (let i = 0; i < length; i++) heights.push(heights[i] + slope(i + 0.5));

  const clampS = (s: number): number => Math.min(length, Math.max(0, s));
  const middle = (s: number): Pose => {
    const at = clampS(s);
    const i = Math.min(length - 1, Math.floor(at));
    const a = samples[i];
    const b = samples[i + 1];
    const t = at - i;
    const past = s - at;
    const heading = a.heading + (b.heading - a.heading) * t;
    return {
      x: a.x + (b.x - a.x) * t + Math.cos(heading) * past,
      y: a.y + (b.y - a.y) * t + Math.sin(heading) * past,
      heading,
    };
  };

  return {
    length,
    halfWidth,
    at(s, d = 0) {
      const point = middle(s);
      return {
        x: point.x - Math.sin(point.heading) * d,
        y: point.y + Math.cos(point.heading) * d,
        heading: point.heading,
      };
    },
    place(x, y, near) {
      let s = near;
      // The middle line is smooth: walking to the foot of the
      // perpendicular settles in a few steps.
      for (let i = 0; i < 6; i++) {
        const point = middle(s);
        const ahead =
          (x - point.x) * Math.cos(point.heading) +
          (y - point.y) * Math.sin(point.heading);
        s += ahead;
        if (Math.abs(ahead) < 0.005) break;
      }
      const point = middle(s);
      const d =
        -(x - point.x) * Math.sin(point.heading) +
        (y - point.y) * Math.cos(point.heading);
      return { s, d };
    },
    slope,
    height(s) {
      const at = clampS(s);
      const i = Math.min(length - 1, Math.floor(at));
      return heights[i] + (heights[i + 1] - heights[i]) * (at - i);
    },
  };
}
