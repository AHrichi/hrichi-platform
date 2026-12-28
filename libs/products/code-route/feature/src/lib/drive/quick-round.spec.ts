import {
  makeDrill,
  type Mark,
  seededRandom,
  vehicleOf,
} from '@ah/products/code-route/domain';
import { QuickRound, ROUND, reachOf, roundOf } from './quick-round';

const hatch = vehicleOf('hatch');

describe('a round of quick decisions', () => {
  it('goes through every kind before one comes back', () => {
    const kinds = roundOf([], hatch, seededRandom(1));
    expect(kinds).toHaveLength(ROUND);
    expect(new Set(kinds).size).toBe(ROUND);
  });

  it('never asks an automatic for its gear', () => {
    const suv = vehicleOf('suv');
    expect(roundOf([], suv, seededRandom(1))).not.toContain('gear');
    expect(roundOf(['gear'], suv, seededRandom(1))).toHaveLength(ROUND);
  });

  it('marks each answer once and ends after the last', () => {
    const marks: Mark[] = [];
    const round = new QuickRound(
      ['gap', 'fault'],
      hatch,
      seededRandom(2),
      (m) => marks.push(m),
    );
    for (let i = 0; i < 10; i++) round.advance(0.05);
    round.choose(round.drill().best);
    round.choose('stop');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ skill: 'gaps', right: true });
    expect(marks[0].ms).toBeGreaterThan(400);
    round.next();
    expect(round.answer()).toBeNull();
    round.choose('fault-1');
    expect(round.right()).toBe(1);
    round.next();
    expect(round.over()).toBe(true);
  });

  it('counts no answer in time as a wrong one, without a time', () => {
    const marks: Mark[] = [];
    const round = new QuickRound(['gap'], hatch, seededRandom(2), (m) =>
      marks.push(m),
    );
    for (let i = 0; i < 1000; i++) round.advance(0.05);
    expect(round.answer()?.right).toBe(false);
    expect(marks).toEqual([{ skill: 'gaps', right: false }]);
  });

  it('has a map that reaches the car a STOP is about', () => {
    const vehicle = vehicleOf('hatch');
    for (let seed = 1; seed <= 20; seed++) {
      const drill = makeDrill('cross', vehicle, seededRandom(seed));
      expect(reachOf(drill) * 0.8).toBeGreaterThan(Math.abs(drill.movers[0].d));
    }
  });
});
