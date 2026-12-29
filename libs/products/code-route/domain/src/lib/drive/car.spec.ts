import { describe, expect, it } from 'vitest';
import {
  type CarEvent,
  type CarState,
  type Controls,
  HANDS_OFF,
  KMH,
  parkedCar,
  stepCar,
} from './car';
import { type Fault, vehicleOf, type Vehicle, withFaults } from './vehicles';

const DRIVING: Controls = { ...HANDS_OFF, handbrake: false };
const FLAT = { slope: 0, grip: 0.9 };
const run = (
  vehicle: Vehicle,
  from: CarState,
  controls: (state: CarState, t: number) => Partial<Controls>,
  seconds: number,
  ground = FLAT,
): { state: CarState; events: CarEvent[] } => {
  let state = from;
  const events: CarEvent[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const next = stepCar(
      vehicle,
      state,
      { ...DRIVING, ...controls(state, t) },
      ground,
      1 / 60,
    );
    state = next.state;
    events.push(...next.events);
  }
  return { state, events };
};
const parked = (vehicle: Vehicle, running = true): CarState =>
  parkedCar(vehicle, { x: 0, y: 0, heading: 0 }, running);
const worn = (...faults: Fault[]): Vehicle =>
  withFaults(vehicleOf('hatch'), faults);

describe('a car', () => {
  it('starts at once when it is well, and slowly when it is worn', () => {
    const seconds = (vehicle: Vehicle): number => {
      const { state } = run(
        vehicle,
        parked(vehicle, false),
        (s) => ({ starter: !s.running, clutch: 1 }),
        12,
      );
      expect(state.running).toBe(true);
      let t = 0;
      let s = parked(vehicle, false);
      while (!s.running) {
        s = stepCar(
          vehicle,
          s,
          { ...HANDS_OFF, starter: true, clutch: 1 },
          FLAT,
          1 / 60,
        ).state;
        t += 1 / 60;
      }
      return t;
    };
    expect(seconds(worn('slow-start'))).toBeGreaterThan(seconds(worn()) * 2);
  });

  it('pulls away with a clutch let up slowly over a little gas', () => {
    const car = vehicleOf('hatch');
    const { state, events } = run(
      car,
      parked(car),
      (_s, t) => ({
        gear: 1,
        gas: 0.25,
        clutch: t < 0.8 ? 1 : 1 - Math.min(1, (t - 0.8) / 2),
      }),
      4,
    );
    expect(events).not.toContain('stalled');
    expect(state.speed * KMH).toBeGreaterThan(8);
  });

  it('boils only when its cooling is bad', () => {
    const hot = (vehicle: Vehicle): boolean =>
      run(
        vehicle,
        parked(vehicle),
        () => ({ handbrake: true, gas: 0.1 }),
        420,
      ).events.includes('overheated');
    expect(hot(worn())).toBe(false);
    expect(hot(worn('overheats'))).toBe(true);
  });

  it('rolls down a hill on a weak handbrake, and stands on a good one', () => {
    const hill = { slope: 0.1, grip: 0.9 };
    const speed = (vehicle: Vehicle): number =>
      run(vehicle, parked(vehicle), () => ({ handbrake: true }), 4, hill).state
        .speed;
    expect(speed(worn())).toBeCloseTo(0, 2);
    expect(speed(worn('weak-handbrake'))).toBeLessThan(-0.3);
  });

  it('needs more road to stop with weak brakes, and in the rain', () => {
    const road = (vehicle: Vehicle, grip: number): number => {
      const { state } = run(
        vehicle,
        { ...parked(vehicle), speed: 50 / KMH },
        () => ({ brake: 0.95, clutch: 1 }),
        8,
        { slope: 0, grip },
      );
      expect(state.speed).toBeCloseTo(0, 2);
      return state.x;
    };
    expect(road(worn('weak-brakes'), 0.9)).toBeGreaterThan(
      road(worn(), 0.9) * 1.2,
    );
    expect(road(worn(), 0.4)).toBeGreaterThan(road(worn(), 0.9) * 1.3);
  });
});
