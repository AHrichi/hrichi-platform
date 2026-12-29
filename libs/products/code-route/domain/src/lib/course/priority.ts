/**
 * Who goes first at a crossroads, worked out from the rules of chapter 5
 * instead of written down per drawing. Traffic drives on the right. The
 * page shows the crossroads as seen from above, north at the top.
 */
export type Side = 'north' | 'east' | 'south' | 'west';
export type Movement = 'straight' | 'right' | 'left';

/** What faces a driver, from the strongest right of way to the weakest. */
export type Control =
  | 'emergency'
  | 'green'
  | 'red'
  | 'none'
  | 'right-hand'
  | 'priority-road'
  | 'yield'
  | 'stop'
  | 'track'
  | 'roundabout'
  | 'in-roundabout';

export interface CrossingCar {
  readonly id: string;
  /** The side the car comes from. */
  readonly from: Side;
  readonly movement: Movement;
  readonly control: Control;
}

const SIDES: readonly Side[] = ['north', 'east', 'south', 'west'];
/** The arm a driver coming from `side` has on their right. */
const onTheRightOf = (side: Side): Side => SIDES[(SIDES.indexOf(side) + 3) % 4];
const opposite = (side: Side): Side => SIDES[(SIDES.indexOf(side) + 2) % 4];

type Quarter = 'ne' | 'nw' | 'se' | 'sw';

/** The quarters of the crossroads each movement drives over, in order. */
const PATHS: Readonly<
  Record<Side, Readonly<Record<Movement, readonly Quarter[]>>>
> = {
  south: { straight: ['se', 'ne'], right: ['se'], left: ['se', 'ne', 'nw'] },
  north: { straight: ['nw', 'sw'], right: ['nw'], left: ['nw', 'sw', 'se'] },
  east: { straight: ['ne', 'nw'], right: ['ne'], left: ['ne', 'nw', 'sw'] },
  west: { straight: ['sw', 'se'], right: ['sw'], left: ['sw', 'se', 'ne'] },
};

/** Two cars turning left from facing sides pass in front of each other. */
export function pathsCross(a: CrossingCar, b: CrossingCar): boolean {
  if (a.from === b.from) return false;
  if (a.control === 'in-roundabout' || b.control === 'in-roundabout') {
    return true;
  }
  const facing = opposite(a.from) === b.from;
  if (facing && a.movement === 'left' && b.movement === 'left') return false;
  const other = new Set(PATHS[b.from][b.movement]);
  return PATHS[a.from][a.movement].some((quarter) => other.has(quarter));
}

const RANK: Readonly<Record<Control, number>> = {
  emergency: 4,
  'in-roundabout': 3,
  green: 2,
  'priority-road': 2,
  none: 1,
  'right-hand': 1,
  yield: 0,
  stop: 0,
  track: 0,
  roundabout: 0,
  red: -1,
};

export type YieldReason =
  | 'emergency'
  | 'red-light'
  | 'in-the-roundabout'
  | 'sign'
  | 'track'
  | 'left-turn'
  | 'from-the-right';

/** Why `a` waits for `b`, or null when it does not have to. */
export function waitsFor(a: CrossingCar, b: CrossingCar): YieldReason | null {
  if (!pathsCross(a, b)) return null;
  const gap = RANK[b.control] - RANK[a.control];
  if (gap > 0) {
    if (b.control === 'emergency') return 'emergency';
    if (a.control === 'red') return 'red-light';
    if (b.control === 'in-roundabout') return 'in-the-roundabout';
    return a.control === 'track' ? 'track' : 'sign';
  }
  if (gap < 0) return null;
  if (opposite(a.from) === b.from) {
    return a.movement === 'left' && b.movement !== 'left' ? 'left-turn' : null;
  }
  return onTheRightOf(a.from) === b.from ? 'from-the-right' : null;
}

export interface CrossingStep {
  readonly car: string;
  /** The cars it had waited for, and why. */
  readonly waited: readonly {
    readonly car: string;
    readonly why: YieldReason;
  }[];
}

/**
 * The order the cars leave in, or null when each waits for another and
 * someone has to wave the others through.
 *
 * A driver turning left who only waits for the cars facing them does it in
 * the middle of the crossroads: the arm they came from is then clear, so
 * the driver who had them on the right may go.
 */
export function crossingOrder(
  cars: readonly CrossingCar[],
): readonly CrossingStep[] | null {
  const left = [...cars];
  const steps: CrossingStep[] = [];
  const reasons = new Map(
    cars.map((car) => [
      car.id,
      cars.flatMap((other) => {
        const why = other === car ? null : waitsFor(car, other);
        return why ? [{ car: other.id, why }] : [];
      }),
    ]),
  );
  while (left.length) {
    const waitsInTheMiddle = (car: CrossingCar): boolean => {
      const whys = left.flatMap((other) =>
        other === car ? [] : (waitsFor(car, other) ?? []),
      );
      return whys.length > 0 && whys.every((why) => why === 'left-turn');
    };
    const next = left.find((car) =>
      left.every((other) => {
        if (other === car) return true;
        const why = waitsFor(car, other);
        return !why || (why === 'from-the-right' && waitsInTheMiddle(other));
      }),
    );
    if (!next) return null;
    left.splice(left.indexOf(next), 1);
    steps.push({ car: next.id, waited: reasons.get(next.id) ?? [] });
  }
  return steps;
}
