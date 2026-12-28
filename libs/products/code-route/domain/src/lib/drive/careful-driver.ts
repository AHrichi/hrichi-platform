import {
  BOILING,
  brakingPower,
  type Controls,
  easyClutch,
  fullTorque,
  GRAVITY,
  gearing,
  HANDS_OFF,
  HOT,
  KMH,
  rpmAt,
} from './car';
import type { Drive } from './drive';
import {
  amberVerdict,
  bestGear,
  CRAWL_KMH,
  CROSS_SPARE,
  gapVerdict,
  gearVerdict,
  ms,
  revBand,
  secondsToCross,
} from './judgement';
import { hasFault } from './vehicles';
import { LINE_BEFORE, SIDE_HALF_WIDTH, zoneAt } from './world';

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/**
 * Drives a lesson the way it asks to be driven: it shows how, and it proves
 * in the tests that a careful driver gets every decision right. It cannot
 * park; the two parking lessons are for people.
 */
export class CarefulDriver {
  private gear = 0;
  private sinceGear = 0;
  private waiting = 0;
  private leaving = 0;
  private readonly stopped = new Set<number>();

  constructor(private readonly drive: Drive) {}

  controls(dt: number): Controls {
    const { drive } = this;
    const { car, vehicle, world } = drive;
    this.sinceGear += dt;
    const speed = car.speed;
    if (!car.running) {
      this.gear = 0;
      return { ...HANDS_OFF, clutch: 1, starter: true };
    }

    const { aim, stopIn } = this.plan();
    const mustStop = stopIn < Infinity;
    const allowed = mustStop
      ? Math.sqrt(2 * 2.4 * Math.max(0, stopIn - 0.4))
      : Infinity;
    const wanted = Math.min(aim, allowed);
    const holding = speed < 0.25 && (wanted < 0.6 || stopIn < 1);

    if (holding) {
      this.waiting += dt;
      this.leaving = 0;
      this.gear = vehicle.gearbox === 'automatic' ? 1 : 0;
      // A little gas keeps alive a car that cuts out when it idles.
      const alive = hasFault(vehicle, 'idle-cut') && this.waiting > 6 ? 0.1 : 0;
      return this.hands({
        ...HANDS_OFF,
        gear: this.gear,
        gas: vehicle.gearbox === 'automatic' ? 0 : alive,
        brake: 0.35,
        handbrake: true,
      });
    }
    this.waiting = 0;

    const slope = world.road.slope(drive.place.s);
    const error = wanted - speed;
    const need =
      mustStop && stopIn < 60
        ? (speed * speed) / (2 * Math.max(0.3, stopIn - 0.4))
        : 0;
    let brake = 0;
    let gas = 0;
    if (mustStop && stopIn < 1.6 && speed < 2.2) {
      // The last metre: a steady foot until the car stands.
      brake = clamp((need + 0.9) / brakingPower(vehicle, car), 0.12, 0.6);
    } else if (this.surprised()) {
      brake = clamp(Math.max(need, 3) / brakingPower(vehicle, car), 0, 1);
    } else if (need > 1.6 || error < -0.8) {
      const pull = Math.max(need * 1.05, Math.min(3, -error * 0.9));
      brake = clamp((pull - 0.4) / brakingPower(vehicle, car), 0, 1);
    } else if (error > 0) {
      gas = this.gasFor(clamp(error * 0.8, 0, vehicle.old ? 1.1 : 1.5), slope);
    } else gas = this.gasFor(Math.max(-0.3, error * 0.5), slope);

    this.chooseGear(slope, wanted);
    let handbrake = false;
    if (speed < 0.6 && gas > 0) {
      this.leaving += dt;
      gas = clamp(
        0.24 + slope * 3.2 + (hasFault(vehicle, 'slow-pickup') ? 0.2 : 0),
        0,
        0.85,
      );
      handbrake = slope > 0.02 && this.leaving < 0.9;
    }
    return this.hands({
      ...HANDS_OFF,
      gas,
      brake,
      handbrake,
      gear: this.gear,
      steer: this.steer(),
    });
  }

  private hands(controls: Controls): Controls {
    const { vehicle, car } = this.drive;
    return { ...controls, clutch: easyClutch(vehicle, car, controls) };
  }

  /** Something has just come out: brake first, think after. */
  private surprised(): boolean {
    const { front, car, traffic } = this.drive;
    return (
      car.speed > 1 &&
      traffic.hazards.some(
        ({ hazard, started, over }) =>
          started &&
          !over &&
          hazard.kind !== 'door' &&
          hazard.s - front > -0.5 &&
          hazard.s - front < 14 + 3 * car.speed,
      )
    );
  }

  /** The speed to aim for, and the metres to a stop, if there is one. */
  private plan(): { aim: number; stopIn: number } {
    const { drive } = this;
    const { world, vehicle, front, rear, traffic, car, place } = drive;
    const speed = car.speed;
    let aim = Infinity;
    let stopIn = Infinity;
    const slowTo = (metres: number, target: number): void => {
      // Down to `target` by then, at two metres per second squared.
      aim = Math.min(
        aim,
        Math.sqrt(target ** 2 + 2 * 1.8 * Math.max(0, metres)),
      );
    };
    const stopAt = (metres: number): void => {
      if (metres > -1.5) stopIn = Math.min(stopIn, metres);
    };

    aim = Math.min(aim, ms(zoneAt(world, place.s).kmh - 3));
    for (const zone of world.zones) {
      if (zone.from > place.s) slowTo(zone.from - place.s, ms(zone.kmh - 3));
    }
    for (let ahead = 0; ahead < 80; ahead += 8) {
      const turn = Math.abs(
        world.road.at(place.s + ahead + 8).heading -
          world.road.at(place.s + ahead).heading,
      );
      if (turn > 0.01) slowTo(ahead, Math.sqrt((2.6 * 8) / turn));
    }

    traffic.lights.forEach(({ light, phase }, i) => {
      const left = light.s - front;
      if (left < -1 || left > 130) return;
      if (phase === 'red') stopAt(left - 1);
      if (phase === 'amber') {
        const decided = this.stopped.has(1000 + i);
        if (decided || amberVerdict(speed, left) === 'stop') {
          this.stopped.add(1000 + i);
          stopAt(left - 1);
        }
      }
    });

    traffic.junctions.forEach((state, i) => {
      const { junction } = state;
      const line = junction.s - LINE_BEFORE - front;
      if (line < -1.5 || line > 90 || junction.control === 'priority-road')
        return;
      if (junction.control === 'stop' && !this.stopped.has(i)) {
        stopAt(line - 0.8);
        if (speed < 0.1 && line < 4.5) this.stopped.add(i);
        return;
      }
      slowTo(line, ms(18));
      const away = Math.max(0, line) / Math.max(2, speed);
      const need =
        away + secondsToCross(vehicle, 2 * SIDE_HALF_WIDTH) + CROSS_SPARE;
      if (line < 25 && state.nextIn() < need) stopAt(line - 0.8);
    });

    for (const gate of world.gates) {
      if (rear > gate.to || gate.from - front > 60) continue;
      const widest = Math.max(...gate.openings.map((o) => o.left - o.right));
      const verdict = gapVerdict(vehicle, widest);
      slowTo(
        gate.from - front - 3,
        ms(verdict === 'crawl' ? CRAWL_KMH - 5 : 24),
      );
    }
    for (const hazard of traffic.hazards) {
      const left = hazard.hazard.s - front;
      if (!hazard.started || hazard.over || left < -0.5) continue;
      // Round an open door slowly; everything else is worth a stop.
      if (hazard.hazard.kind === 'door') slowTo(left - 3, ms(12));
      else stopAt(left - 2);
    }
    if (traffic.lead) {
      const metres = traffic.lead.rear - front;
      if (metres > 0 && metres < 120) {
        const keep = 5 + 2.3 * speed;
        aim = Math.min(
          aim,
          Math.max(0, traffic.lead.speed + 0.35 * (metres - keep)),
        );
        if (traffic.lead.speed < 1) stopAt(metres - 4);
      }
    }
    return { aim, stopIn };
  }

  private gasFor(acceleration: number, slope: number): number {
    const { vehicle, car } = this.drive;
    const ratio = gearing(vehicle, Math.max(1, car.gear), car.autoGear);
    const force =
      vehicle.mass * (acceleration + GRAVITY * (0.013 + slope)) +
      0.6 * vehicle.dragArea * car.speed ** 2;
    const torque = (force * vehicle.wheelRadius) / (ratio * 0.93);
    const share =
      (torque / Math.max(1, fullTorque(vehicle, car.rpm)) + 0.1) * 0.85;
    // The pedal gives more than its share at low revs. A slipping clutch
    // carries only so much, and a worn gear wants a foot on the gas.
    const most = hasFault(vehicle, 'slipping-clutch') ? 0.32 : 1;
    const least = hasFault(vehicle, 'pops-out') && car.gear >= 3 ? 0.03 : 0;
    return clamp(clamp(share, 0, 1) ** 1.5, least, most);
  }

  private chooseGear(slope: number, wanted: number): void {
    const { vehicle, car } = this.drive;
    if (vehicle.gearbox === 'automatic') {
      this.gear = 1;
      return;
    }
    if (this.gear < 1) {
      this.gear = 1;
      this.sinceGear = 0;
      return;
    }
    if (car.gear !== this.gear || this.sinceGear < 1.2) return;
    // Down a long hill, the gear that would climb it.
    if (slope < -0.045) {
      const low = Math.min(this.gear, bestGear(vehicle, car.speed, 0.06));
      if (
        low < this.gear &&
        rpmAt(vehicle, low, car.speed) < vehicle.redline * 0.7
      ) {
        this.shift(low);
      } else if (
        rpmAt(vehicle, this.gear, car.speed) >
        vehicle.redline * 0.86
      ) {
        this.shift(this.gear + 1);
      }
      return;
    }
    const verdict = gearVerdict(vehicle, this.gear, car.speed, slope);
    const band = revBand(vehicle, slope);
    const lower = rpmAt(vehicle, Math.max(1, this.gear - 1), car.speed);
    if (verdict === 'down' && lower < vehicle.redline * 0.68) {
      this.shift(this.gear - 1);
    } else if (
      this.gear < vehicle.ratios.length &&
      wanted > car.speed - 0.5 &&
      car.rpm > (band.low + band.high) / 2 &&
      bestGear(vehicle, car.speed, slope) > this.gear
    ) {
      this.shift(this.gear + 1);
    }
  }

  private shift(gear: number): void {
    this.gear = clamp(gear, 1, this.drive.vehicle.ratios.length);
    this.sinceGear = 0;
  }

  /** Aims at a point ahead on the line it wants to follow. */
  private steer(): number {
    const { world, place, car, vehicle, front, rear, traffic } = this.drive;
    let d = world.lane;
    for (const gate of world.gates) {
      if (rear > gate.to || gate.from - front > 26) continue;
      const best = gate.openings.reduce((a, b) =>
        a.left - a.right >= b.left - b.right ? a : b,
      );
      d = (best.left + best.right) / 2;
      break;
    }
    // Half a metre beside what stands at the kerb, and a door's width more.
    const half = vehicle.width / 2 + vehicle.mirror;
    if (!world.gates.some((g) => rear < g.to && g.from - front < 26)) {
      for (const thing of world.obstacles) {
        const near = Math.abs(thing.s - place.s) < thing.length / 2 + 12;
        if (near && thing.d < world.lane && !thing.turn) {
          d = Math.max(d, thing.d + thing.width / 2 + half + 0.5);
        }
      }
      for (const { hazard, started, over } of traffic.hazards) {
        if (hazard.kind !== 'door' || !started || over) continue;
        if (hazard.s > rear && hazard.s - front < 25) {
          d = Math.max(d, hazard.toD + half + 0.3);
        }
      }
    }
    const look = clamp(2.5 + 0.55 * car.speed, 3.2, 22);
    const target = world.road.at(place.s + look, d);
    const dx = target.x - car.x;
    const dy = target.y - car.y;
    const bearing = Math.atan2(dy, dx) - car.heading;
    const angle = Math.atan(
      (2 * vehicle.wheelbase * Math.sin(bearing)) / Math.hypot(dx, dy),
    );
    const tight = Math.atan(
      (6 * vehicle.wheelbase) / Math.max(1, car.speed ** 2),
    );
    const pull = hasFault(vehicle, 'pulls') ? 0.012 : 0;
    return clamp((-angle - pull) / Math.min(vehicle.lock, tight), -1, 1);
  }
}

/** Whether the coolant needs a rest before the engine stops by itself. */
export const runningHot = (coolant: number): boolean =>
  coolant > HOT && coolant < BOILING;
export const toKmh = (speed: number): number => speed * KMH;
