import { describe, expect, it } from 'vitest';
import { seededRandom } from '../random';
import { CarefulDriver } from './careful-driver';
import { Drive, driveResult } from './drive';
import {
  carForLesson,
  gateRooms,
  LESSONS,
  lessonFor,
  lessonOf,
} from './lessons';
import { SKILLS } from './decisions';
import { VEHICLES, vehicleOf } from './vehicles';

const FRAME = 1 / 60;
const driveIt = (
  lesson: (typeof LESSONS)[number],
  car: string,
  seed: number,
): Drive => {
  const vehicle = vehicleOf(car);
  const drive = new Drive(lesson.build(vehicle, seededRandom(seed)), vehicle);
  const driver = new CarefulDriver(drive);
  for (let t = 0; t < 600 && !drive.done; t += FRAME) {
    drive.step(driver.controls(FRAME), FRAME + 1e-9);
  }
  return drive;
};

describe('the lessons', () => {
  const driven = LESSONS.filter(({ id }) => !id.endsWith('parking'));

  // One new, one automatic, one large and one worn car stand for the rest.
  for (const car of ['hatch', 'suv', 'lorry', 'old-pickup']) {
    it(
      `can be driven without a mistake in the ${car}`,
      { timeout: 30_000 },
      () => {
        for (const lesson of driven) {
          const drive = driveIt(lesson, car, 1);
          const wrong = drive.decisions
            .filter((d) => !d.right)
            .map((d) => d.outcome);
          expect(drive.done, `${lesson.id} ends`).toBe(true);
          expect(wrong, lesson.id).toEqual([]);
          expect(driveResult(drive).total, lesson.id).toBeGreaterThan(0);
        }
      },
    );
  }

  it('leaves one opening in every row that the car fits through', () => {
    for (const vehicle of VEHICLES) {
      for (const lesson of LESSONS) {
        for (const gate of lesson.build(vehicle, seededRandom(4)).gates) {
          expect(
            gateRooms(vehicle, gate)[0],
            `${lesson.id} ${vehicle.id}`,
          ).toBeGreaterThan(0.2);
        }
      }
    }
  });

  it('has a lesson for every skill', () => {
    for (const skill of SKILLS)
      expect(lessonFor(skill).skills).toContain(skill);
  });
});

describe('the car a lesson is driven in', () => {
  const car = (lesson: string, chosen: string): string => {
    const found = lessonOf(lesson);
    if (!found) throw new Error(`no lesson ${lesson}`);
    return carForLesson(found, vehicleOf(chosen)).id;
  };

  it('is the chosen one, big or small', () => {
    expect(car('narrow', 'lorry')).toBe('lorry');
    expect(car('hazards', 'suv')).toBe('suv');
  });

  it('is one with something to learn', () => {
    expect(car('gears', 'suv')).toBe('hatch');
    expect(vehicleOf(car('old-car', 'hatch')).faults).not.toEqual([]);
    expect(car('old-car', 'old-van')).toBe('old-van');
  });
});
