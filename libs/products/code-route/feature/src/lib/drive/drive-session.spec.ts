import {
  lessonOf,
  seededRandom,
  vehicleOf,
} from '@ah/products/code-route/domain';
import { DriveSession } from './drive-session';

const session = (lesson: string, done = vi.fn()) => {
  const vehicle = vehicleOf('hatch');
  const found = lessonOf(lesson);
  if (!found) throw new Error('no such lesson');
  return {
    done,
    it: new DriveSession(found.build(vehicle, seededRandom(3)), vehicle, true, {
      done,
    }),
  };
};

describe('a drive session', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows how it is done, to the end, and says so once', () => {
    const { it: drive, done } = session('gears');
    drive.start(true);
    for (let i = 0; i < 60 * 400 && drive.state() === 'running'; i++) {
      drive.advance(1 / 60);
    }
    expect(drive.state()).toBe('done');
    expect(done).toHaveBeenCalledTimes(1);
    expect(drive.watched()).toBe(true);
    expect(drive.total()).toBeGreaterThan(3);
    expect(drive.right()).toBe(drive.total());
  });

  it('lets a person take over from the careful driver', () => {
    const { it: drive } = session('gears');
    drive.start(true);
    for (let i = 0; i < 60 * 12; i++) drive.advance(1 / 60);
    const { gear, speed } = drive.drive.car;
    expect(speed).toBeGreaterThan(2);
    drive.takeOver();
    expect(drive.watching()).toBe(false);
    // Still a drive that was partly somebody else's.
    expect(drive.watched()).toBe(true);
    expect(drive.input.gear).toBe(gear);
  });

  it('lets go of everything when it pauses', () => {
    const { it: drive } = session('first-start');
    drive.start();
    drive.input.press('ArrowUp');
    drive.pause();
    expect(drive.state()).toBe('paused');
    drive.resume();
    drive.advance(0.1);
    expect(drive.drive.controls.gas).toBe(0);
  });
});
