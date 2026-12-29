import { between, pick, type Random, shuffled } from '../random';
import {
  type Control,
  crossingOrder,
  type CrossingStep,
  type Movement,
  type Side,
} from './priority';
import type { CarColour, ScenarioCar } from './scenarios';

export interface CrossroadsRound {
  readonly cars: readonly ScenarioCar[];
  readonly order: readonly CrossingStep[];
}

const SIDES: readonly Side[] = ['north', 'east', 'south', 'west'];
const MOVES: readonly Movement[] = ['straight', 'straight', 'left', 'right'];
const COLOURS: readonly CarColour[] = [
  'blue',
  'red',
  'green',
  'white',
  'orange',
];

/**
 * A crossroads nobody has seen before, with an order that is the only one
 * the rules allow: no two cars that could swap places, no four-way wait.
 */
export function crossroadsRound(random: Random): CrossroadsRound {
  for (;;) {
    const count = Math.floor(between(random, 2, 4));
    const sides = shuffled(random, SIDES).slice(0, count);
    const colours = shuffled(random, COLOURS);
    const signed = random() < 0.45;
    // A sign binds one road: both its arms carry it.
    const minor: readonly Side[] =
      random() < 0.5 ? ['north', 'south'] : ['east', 'west'];
    const control: Control = pick(random, ['yield', 'stop'] as const);
    const cars = sides.map((from, i): ScenarioCar => {
      const bound = signed && minor.includes(from);
      return {
        id: String(i + 1),
        colour: colours[i],
        from,
        movement: pick(random, MOVES),
        control: bound ? control : signed ? 'priority-road' : 'none',
        ...(bound ? { sign: control === 'stop' ? 'ab4' : 'ab3a' } : {}),
        ...(signed && !bound ? { sign: 'ab6' } : {}),
      };
    });
    const order = crossingOrder(cars);
    if (order && onlyOrder(cars, order)) return { cars, order };
  }
}

/** Each car waits for the one just before it, so none can be swapped. */
function onlyOrder(
  cars: readonly ScenarioCar[],
  order: readonly CrossingStep[],
): boolean {
  return order.every((step, i) => {
    const before = order[i - 1];
    if (!before) return true;
    const pair = cars.filter(
      (car) => car.id === step.car || car.id === before.car,
    );
    return (
      crossingOrder(pair)?.[0].car === before.car &&
      step.waited.some((w) => w.car === before.car)
    );
  });
}
