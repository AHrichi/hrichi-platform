import {
  Drive,
  lessonOf,
  seededRandom,
  vehicleOf,
} from '@ah/products/code-route/domain';
import { DriverInput } from './driver-input';

const hold = (input: DriverInput, seconds: number, speed = 0) => {
  let controls = input.read(0, speed);
  for (let t = 0; t < seconds; t += 1 / 60)
    controls = input.read(1 / 60, speed);
  return controls;
};

describe('the driver’s input', () => {
  it('moves a pedal instead of switching it', () => {
    const input = new DriverInput(vehicleOf('hatch'));
    input.press('ArrowUp');
    expect(hold(input, 0.2).gas).toBeLessThan(0.4);
    expect(hold(input, 1).gas).toBe(1);
    input.lift('ArrowUp');
    expect(hold(input, 0.4).gas).toBe(0);
  });

  it('turns the wheel less the faster the car goes', () => {
    const input = new DriverInput(vehicleOf('hatch'));
    input.press('ArrowRight');
    expect(hold(input, 2, 0).steer).toBe(1);
    const fast = new DriverInput(vehicleOf('hatch'));
    fast.press('KeyD');
    expect(hold(fast, 2, 25).steer).toBeLessThan(0.1);
  });

  it('only has the gears the car has', () => {
    const input = new DriverInput(vehicleOf('hatch'));
    for (let i = 0; i < 9; i++) input.press('KeyE');
    expect(input.gear).toBe(5);
    const automatic = new DriverInput(vehicleOf('suv'));
    automatic.press('Digit3');
    expect(automatic.gear).toBe(0);
    automatic.press('KeyE');
    automatic.press('KeyE');
    expect(automatic.gear).toBe(1);
    automatic.press('KeyR');
    expect(automatic.gear).toBe(-1);
  });

  it('looks to a side for as long as it is held', () => {
    const input = new DriverInput(vehicleOf('hatch'));
    expect(input.look).toBe(0);
    input.press('KeyF');
    expect(input.look).toBe(1);
    input.lift('KeyF');
    input.glance = -1;
    expect(input.look).toBe(-1);
    input.release();
    expect(input.look).toBe(0);
  });

  // The keys must be enough to drive with: clutch, gas, and let go.
  for (const car of ['city', 'hatch', 'louage', 'lorry', 'old-saloon']) {
    it(`pulls away on the keyboard in the ${car}`, () => {
      const vehicle = vehicleOf(car);
      const world = lessonOf('gears')?.build(vehicle, seededRandom(1));
      if (!world) throw new Error('no lesson');
      const drive = new Drive(world, vehicle);
      const input = new DriverInput(vehicle);
      input.handbrake = false;
      const run = (seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 60) {
          drive.step(input.read(1 / 60, drive.car.speed), 1 / 60 + 1e-9);
        }
      };
      input.press('ShiftLeft');
      run(0.5);
      input.press('KeyE');
      run(0.6);
      input.press('ArrowUp');
      run(0.3);
      input.lift('ShiftLeft');
      run(4);
      expect(drive.decisions.map((d) => d.outcome)).not.toContain(
        'stalled-away',
      );
      expect(drive.car.speed).toBeGreaterThan(2.5);
    });
  }
});
