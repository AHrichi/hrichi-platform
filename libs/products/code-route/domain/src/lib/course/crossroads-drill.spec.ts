import { seededRandom } from '../random';
import { crossroadsRound } from './crossroads-drill';
import { waitsFor } from './priority';

describe('crossroads rounds', () => {
  const random = seededRandom(7);
  const rounds = Array.from({ length: 300 }, () => crossroadsRound(random));

  it('have two or three cars, each from its own arm', () => {
    for (const { cars, order } of rounds) {
      expect([2, 3]).toContain(cars.length);
      expect(new Set(cars.map((c) => c.from)).size).toBe(cars.length);
      expect(order.map((s) => s.car).sort()).toEqual(cars.map((c) => c.id));
    }
  });

  it('leave no choice between two neighbours of the order', () => {
    for (const { cars, order } of rounds) {
      const by = (id: string) => cars.filter((c) => c.id === id)[0];
      order.slice(1).forEach((step, i) => {
        expect(waitsFor(by(step.car), by(order[i].car))).not.toBeNull();
      });
    }
  });

  it('use signs in some and the right-hand rule in others', () => {
    const signed = rounds.filter(({ cars }) => cars.some((c) => c.sign));
    expect(signed.length).toBeGreaterThan(60);
    expect(signed.length).toBeLessThan(240);
  });
});
