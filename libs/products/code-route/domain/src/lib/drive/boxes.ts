import type { Pose } from './road';
import type { Vehicle } from './vehicles';

/** A rectangle seen from above, turned to its heading. */
export interface Box extends Pose {
  readonly length: number;
  readonly width: number;
}

/** The car's body, from the place of its rear axle. */
export function bodyBox(vehicle: Vehicle, car: Pose): Box {
  const ahead = vehicle.length / 2 - vehicle.rearOverhang;
  return {
    x: car.x + Math.cos(car.heading) * ahead,
    y: car.y + Math.sin(car.heading) * ahead,
    heading: car.heading,
    length: vehicle.length,
    width: vehicle.width,
  };
}

/** Both mirrors as one thin plank across the car, a little past half way. */
export function mirrorBox(vehicle: Vehicle, car: Pose): Box {
  const ahead = vehicle.wheelbase * 0.72;
  return {
    x: car.x + Math.cos(car.heading) * ahead,
    y: car.y + Math.sin(car.heading) * ahead,
    heading: car.heading,
    length: 0.18,
    width: vehicle.width + 2 * vehicle.mirror,
  };
}

const corners = ({ x, y, heading, length, width }: Box) => {
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([along, across]) => {
    const a = (along * length) / 2;
    const b = (across * width) / 2;
    return { x: x + a * cos - b * sin, y: y + a * sin + b * cos };
  });
};

/**
 * How far apart two boxes are, or below zero how deep they overlap: the
 * largest gap over the four directions their sides face.
 */
export function gapBetween(a: Box, b: Box): number {
  const ca = corners(a);
  const cb = corners(b);
  let gap = -Infinity;
  for (const angle of [
    a.heading,
    a.heading + Math.PI / 2,
    b.heading,
    b.heading + Math.PI / 2,
  ]) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const span = (points: { x: number; y: number }[]) => {
      const at = points.map((p) => p.x * cos + p.y * sin);
      return [Math.min(...at), Math.max(...at)];
    };
    const [a0, a1] = span(ca);
    const [b0, b1] = span(cb);
    gap = Math.max(gap, b0 - a1, a0 - b1);
  }
  return gap;
}

export const touching = (a: Box, b: Box): boolean => {
  const reach = (a.length + a.width + b.length + b.width) / 2;
  if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) return false;
  return gapBetween(a, b) < 0;
};

/** Whether every corner of `inner` is inside `outer`. */
export function inside(inner: Box, outer: Box): boolean {
  const cos = Math.cos(outer.heading);
  const sin = Math.sin(outer.heading);
  return corners(inner).every((point) => {
    const dx = point.x - outer.x;
    const dy = point.y - outer.y;
    return (
      Math.abs(dx * cos + dy * sin) <= outer.length / 2 &&
      Math.abs(-dx * sin + dy * cos) <= outer.width / 2
    );
  });
}
