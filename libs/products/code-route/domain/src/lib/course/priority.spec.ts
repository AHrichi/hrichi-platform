import {
  type Control,
  crossingOrder,
  type CrossingCar,
  type Movement,
  pathsCross,
  type Side,
  waitsFor,
} from './priority';
import { SCENARIOS } from './scenarios';

const car = (
  id: string,
  from: Side,
  movement: Movement = 'straight',
  control: Control = 'none',
): CrossingCar => ({ id, from, movement, control });
const order = (...cars: CrossingCar[]): string[] | undefined =>
  crossingOrder(cars)?.map((step) => step.car);

describe('the priority rules', () => {
  it.each<[Side, Side]>([
    ['south', 'east'],
    ['east', 'north'],
    ['north', 'west'],
    ['west', 'south'],
  ])('from the %s, gives way to the right: the %s', (me, right) => {
    expect(waitsFor(car('me', me), car('you', right))).toBe('from-the-right');
    expect(waitsFor(car('you', right), car('me', me))).toBeNull();
  });

  it('lets facing cars go together, but a left turn waits', () => {
    expect(waitsFor(car('a', 'south'), car('b', 'north'))).toBeNull();
    expect(waitsFor(car('a', 'south', 'left'), car('b', 'north'))).toBe(
      'left-turn',
    );
    expect(
      pathsCross(car('a', 'south', 'left'), car('b', 'north', 'left')),
    ).toBe(false);
  });

  it('puts signs above the right-hand rule, and lights above signs', () => {
    // The red car is on the blue one's right, but has the stop sign.
    expect(
      order(car('blue', 'west'), car('red', 'south', 'straight', 'stop')),
    ).toEqual(['blue', 'red']);
    expect(
      order(
        car('a', 'south', 'straight', 'green'),
        car('b', 'east', 'straight', 'red'),
      ),
    ).toEqual(['a', 'b']);
  });

  it('puts an ambulance above everything', () => {
    expect(
      order(
        car('car', 'south', 'straight', 'green'),
        car('ambulance', 'west', 'straight', 'emergency'),
      ),
    ).toEqual(['ambulance', 'car']);
  });

  it('gives way to who is already in the roundabout', () => {
    expect(
      waitsFor(
        car('me', 'south', 'right', 'roundabout'),
        car('in', 'west', 'straight', 'in-roundabout'),
      ),
    ).toBe('in-the-roundabout');
  });

  it('has no order when all four arrive at once', () => {
    expect(
      crossingOrder([
        car('n', 'north'),
        car('e', 'east'),
        car('s', 'south'),
        car('w', 'west'),
      ]),
    ).toBeNull();
  });
});

describe('the course’s crossroads', () => {
  it.each([
    ['ch5-ps1', '1 2 3'],
    // The old app had 2 3 1: white in front of the red car on its right.
    ['ch5-ps2', '3 2 1'],
    ['ch5-ps3', '1 2'],
    ['ch5-ps4', '1 2'],
    ['ch5-ps5', '1 2'],
    ['ch5-ps6', '1'],
    ['ch5-ps7', '1 2'],
    ['ch5-ps8', '1 2'],
    // The old app had 1 2: blue in front of the red car on its right.
    ['ch5-ps9', '2 1'],
  ])('%s leaves in the order %s', (id, expected) => {
    const scenario = SCENARIOS.find((s) => s.id === id);
    expect(order(...(scenario?.cars ?? []))?.join(' ')).toBe(expected);
  });
});
