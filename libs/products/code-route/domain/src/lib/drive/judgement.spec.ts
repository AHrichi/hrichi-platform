import { describe, expect, it } from 'vitest';
import {
  keepMarks,
  type Mark,
  MARKS_KEPT,
  skillScore,
  weakestSkill,
} from './decisions';
import {
  amberVerdict,
  gapVerdict,
  ms,
  overtakingRoad,
  secondsToCross,
} from './judgement';
import { buildRoad, bend, straight } from './road';
import { fullWidth, vehicleOf } from './vehicles';

describe('judging', () => {
  it('measures a space with the mirrors', () => {
    const car = vehicleOf('hatch');
    expect(gapVerdict(car, fullWidth(car) + 0.1)).toBe('stop');
    expect(gapVerdict(car, fullWidth(car) + 0.45)).toBe('crawl');
    expect(gapVerdict(car, fullWidth(car) + 1)).toBe('drive');
    // The same space is too narrow for a lorry.
    expect(gapVerdict(vehicleOf('lorry'), fullWidth(car) + 0.45)).toBe('stop');
  });

  it('stops for amber when there is room, and goes when there is not', () => {
    expect(amberVerdict(ms(50), 60)).toBe('stop');
    expect(amberVerdict(ms(50), 12)).toBe('go');
  });

  it('gives a slow car more time and road', () => {
    const [quick, slow] = [vehicleOf('electric'), vehicleOf('old-van')];
    expect(secondsToCross(slow, 7)).toBeGreaterThan(secondsToCross(quick, 7));
    const road = (id: string): number =>
      overtakingRoad(vehicleOf(id), ms(60), ms(55), 8).metres;
    expect(road('old-van')).toBeGreaterThan(road('electric') * 1.2);
  });
});

describe('the road', () => {
  it('finds a place again after a bend', () => {
    const road = buildRoad(
      [straight(60), bend(40, 90), bend(50, -60), straight(80)],
      4,
      [],
    );
    for (const s of [5, 70, 110, 160, 200]) {
      for (const d of [-3, 0, 2.5]) {
        const { x, y } = road.at(s, d);
        const place = road.place(x, y, s - 1);
        expect(place.s).toBeCloseTo(s, 1);
        expect(place.d).toBeCloseTo(d, 1);
      }
    }
  });
});

describe('accuracy', () => {
  const mark = (skill: Mark['skill'], right: boolean): Mark => ({
    skill,
    right,
  });

  it('is over the last answers only', () => {
    const old = Array.from({ length: 60 }, () => mark('gaps', false));
    const fresh = Array.from({ length: MARKS_KEPT }, () => mark('gaps', true));
    const kept = keepMarks([mark('gas', true), ...old], fresh);
    expect(skillScore('gaps', kept)).toMatchObject({
      count: MARKS_KEPT,
      accuracy: 1,
    });
    expect(skillScore('gas', kept).count).toBe(1);
    expect(skillScore('speed', kept).accuracy).toBeNull();
  });

  it('names the weakest skill', () => {
    const marks = [
      mark('gas', true),
      mark('gears', false),
      mark('gears', true),
      mark('gears', false),
    ];
    expect(weakestSkill(marks)).toBe('gears');
  });
});
