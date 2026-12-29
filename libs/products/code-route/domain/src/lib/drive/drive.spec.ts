import { describe, expect, it } from 'vitest';
import { seededRandom } from '../random';
import { type Controls, HANDS_OFF } from './car';
import { Drive } from './drive';
import { lessonOf } from './lessons';
import { type Fault, vehicleOf, withFaults } from './vehicles';

const FRAME = 1 / 60;
const start = (
  lesson: string,
  car: string,
  faults?: readonly Fault[],
): Drive => {
  const base = vehicleOf(car);
  const vehicle = faults ? withFaults(base, faults) : base;
  const world = lessonOf(lesson)?.build(vehicle, seededRandom(2));
  if (!world) throw new Error(`No lesson ${lesson}`);
  return new Drive(world, vehicle);
};
const hold = (
  drive: Drive,
  controls: Partial<Controls>,
  seconds: number,
): string[] => {
  const from = drive.decisions.length;
  for (let t = 0; t < seconds && !drive.done; t += FRAME) {
    drive.step({ ...HANDS_OFF, handbrake: false, ...controls }, FRAME + 1e-9);
  }
  return drive.decisions.slice(from).map((d) => d.outcome);
};

describe('a drive', () => {
  it('calls letting go of the key too soon a short start', () => {
    const drive = start('first-start', 'old-city');
    expect(hold(drive, { starter: true, clutch: 1 }, 0.5)).toEqual([]);
    expect(hold(drive, { clutch: 1 }, 0.5)).toContain('start-short');
    expect(hold(drive, { starter: true, clutch: 1 }, 9)).toContain('started');
  });

  it('stalls when the clutch is dropped, and says so', () => {
    const drive = start('gears', 'hatch');
    hold(drive, { clutch: 1, gear: 1 }, 1);
    expect(hold(drive, { gear: 1 }, 2)).toContain('stalled-away');
  });

  it('cuts out at idle with that fault, unless the gas is held a little', () => {
    const left = start('gears', 'hatch', ['idle-cut']);
    expect(hold(left, { handbrake: true }, 20)).toContain('idle-died');
    const held = start('gears', 'hatch', ['idle-cut']);
    expect(hold(held, { handbrake: true, gas: 0.1 }, 20)).not.toContain(
      'idle-died',
    );
    expect(held.car.running).toBe(true);
  });

  it('counts running a red light and breaking the limit as wrong', () => {
    const drive = start('hill-start', 'suv');
    const seen = hold(drive, { gear: 1, gas: 0.8 }, 14);
    expect(seen).toContain('light-ran');
    expect(seen).toContain('limit-broken');
  });

  it('notices a handbrake left on', () => {
    const drive = start('gears', 'suv');
    expect(hold(drive, { gear: 1, gas: 0.5, handbrake: true }, 12)).toContain(
      'handbrake-on',
    );
  });

  it('stops at what it hits and can drive on after it', () => {
    const drive = start('narrow', 'suv');
    // Straight on: the later rows have their openings to the side.
    const seen = hold(drive, { gear: 1, gas: 0.3 }, 30);
    expect(seen).toContain('hit');
    drive.recover();
    expect(drive.car.speed).toBe(0);
    expect(drive.place.d).toBe(drive.world.lane);
  });

  it('comes out the same for the same hands', () => {
    const run = (): unknown => {
      const drive = start('free', 'electric');
      hold(drive, { gear: 1, gas: 0.3 }, 15);
      return [drive.car, drive.decisions];
    };
    expect(run()).toEqual(run());
  });
});
