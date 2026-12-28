import { describe, expect, it } from 'vitest';
import { seededRandom } from '../random';
import { amberVerdict, gapVerdict, gearVerdict } from './judgement';
import {
  answerDrill,
  DRILL_KINDS,
  drillSuits,
  DrillPlay,
  makeDrill,
} from './drills';
import { VEHICLES, vehicleOf } from './vehicles';

const each = (check: (drill: ReturnType<typeof makeDrill>) => void): void => {
  for (const vehicle of VEHICLES) {
    for (const kind of DRILL_KINDS) {
      if (!drillSuits(kind, vehicle)) continue;
      for (let seed = 1; seed <= 25; seed++)
        check(makeDrill(kind, vehicle, seededRandom(seed)));
    }
  }
};

describe('quick decisions', () => {
  it('have one right answer that can be given in time, in every car', () => {
    each((drill) => {
      const label = `${drill.kind} ${drill.vehicle.id}`;
      expect(drill.choices, label).toContain(drill.best);
      const moment = drill.choices.length === 1;
      const t = moment ? (drill.opens + drill.closes) / 2 : 1;
      if (moment) {
        expect(drill.closes - drill.opens, label).toBeGreaterThan(0.45);
        expect(drill.opens, label).toBeGreaterThan(0.3);
        expect(drill.limit, label).toBeGreaterThan(drill.closes);
      }
      expect(answerDrill(drill, drill.best, t).right, label).toBe(true);
      expect(answerDrill(drill, null, drill.limit).right, label).toBe(false);
      for (const { value } of drill.facts)
        expect(Number.isFinite(value), label).toBe(true);
    });
  });

  it('agree with the rules the drives are judged by', () => {
    each((drill) => {
      const { kind, vehicle, best, facts, speed, gear, world } = drill;
      if (kind === 'gap')
        expect(gapVerdict(vehicle, facts[1].value)).toBe(best);
      if (kind === 'amber')
        expect(amberVerdict(speed, facts[0].value)).toBe(best);
      if (kind === 'gear' && best !== 'down') {
        expect(gearVerdict(vehicle, gear, speed, world.road.slope(20))).toBe(
          best,
        );
      }
    });
  });

  it('really ask a gear question where there is a gear lever', () => {
    for (const vehicle of VEHICLES.filter((v) => drillSuits('gear', v))) {
      for (let seed = 1; seed <= 40; seed++) {
        expect(
          makeDrill('gear', vehicle, seededRandom(seed)).choices,
          vehicle.id,
        ).toEqual(['up', 'hold', 'down']);
      }
    }
  });

  it('bring each answer up about as often as the others', () => {
    const vehicle = vehicleOf('hatch');
    for (const kind of [
      'gap',
      'amber',
      'follow',
      'overtake',
      'cross',
    ] as const) {
      const count = new Map<string, number>();
      for (let seed = 1; seed <= 300; seed++) {
        const { best } = makeDrill(kind, vehicle, seededRandom(seed));
        count.set(best, (count.get(best) ?? 0) + 1);
      }
      const { choices } = makeDrill(kind, vehicle, seededRandom(1));
      for (const choice of choices) {
        expect(count.get(choice) ?? 0, `${kind} ${choice}`).toBeGreaterThan(
          210 / choices.length,
        );
      }
    }
  });

  it('put the car at a STOP where the driver can see it coming', () => {
    for (const vehicle of VEHICLES) {
      for (let seed = 1; seed <= 60; seed++) {
        const { look, movers } = makeDrill(
          'cross',
          vehicle,
          seededRandom(seed),
        );
        expect(look).toBe(movers[0].d > 0 ? 'left' : 'right');
        expect(Math.abs(movers[0].d)).toBeLessThanOrEqual(82.01);
      }
    }
  });

  it('show the moment that is asked about', () => {
    const drill = makeDrill('react', vehicleOf('suv'), seededRandom(3));
    const play = new DrillPlay(drill);
    const hidden = play.frame().actors.length;
    for (let t = 0; t < drill.opens + 0.1; t += 0.05) play.step(0.05);
    expect(play.frame().actors.length).toBe(hidden + 1);
    expect(play.frame().place.s).toBeGreaterThan(drill.world.start.s);
  });
});
