import { bodyBox, touching } from './boxes';
import type { CarState } from './car';
import type { Road, RoadPlace } from './road';
import type { Vehicle } from './vehicles';
import {
  type ActorFrame,
  type ActorKind,
  type CrossTraffic,
  type Hazard,
  type Junction,
  type LeadCar,
  type LightPhase,
  type Oncoming,
  SIZES,
  type TrafficLight,
  type World,
} from './world';
import { AMBER_SECONDS } from './judgement';

/** What the traffic sees of the driver. */
export interface Watched {
  readonly vehicle: Vehicle;
  readonly car: CarState;
  readonly place: RoadPlace;
  /** Where the front and rear bumpers are along the road. */
  readonly front: number;
  readonly rear: number;
}

/** Seconds until the front reaches a point, never judged from standstill. */
const eta = (you: Watched, s: number): number =>
  (s - you.front) / Math.max(4, you.car.speed);

const frame = (
  id: string,
  kind: ActorKind,
  pose: { x: number; y: number; heading: number },
  speed: number,
  braking: boolean,
  paint: number,
): ActorFrame => ({ id, kind, ...pose, ...SIZES[kind], speed, braking, paint });

export class LightState {
  phase: LightPhase;
  /** Seconds in this phase. */
  since = 0;
  /** Each light changes once: the drive goes on after it. */
  private over = false;

  constructor(readonly light: TrafficLight) {
    this.phase = light.amberAt === 'red' ? 'red' : 'green';
  }

  step(you: Watched, dt: number): void {
    const { s, amberAt, red } = this.light;
    this.since += dt;
    if (this.phase === 'green') {
      const near = amberAt !== 'red' && you.front < s && eta(you, s) <= amberAt;
      if (near && !this.over) this.turn('amber');
    } else if (this.phase === 'amber') {
      if (this.since >= AMBER_SECONDS) this.turn('red');
    } else if (this.since >= red) {
      this.over = true;
      this.turn('green');
    } else if (amberAt === 'red' && you.car.speed > 0.3) {
      // A light found red counts from the moment the car waits at it.
      this.since = 0;
    }
  }

  private turn(phase: LightPhase): void {
    this.phase = phase;
    this.since = 0;
  }
}

/** The cars of a side road, one after the other. */
export class JunctionState {
  /** The driver made one of them brake. */
  forced = false;
  /** Cars with the right of way were there to give way to. */
  met = false;
  private running = false;
  private readonly cars: {
    readonly id: string;
    readonly from: CrossTraffic['from'];
    readonly cruise: number;
    /** Metres left to the middle of our road. */
    left: number;
    speed: number;
    readonly paint: number;
  }[];

  constructor(
    readonly junction: Junction,
    index: number,
  ) {
    this.cars = junction.traffic.flatMap((stream, t) => {
      let seconds = 0;
      return stream.delays.map((delay, i) => {
        seconds += delay;
        return {
          id: `side-${index}-${t}-${i}`,
          from: stream.from,
          cruise: stream.speed,
          left: 28 + seconds * stream.speed,
          speed: stream.speed,
          paint: (index * 3 + t * 2 + i) % 6,
        };
      });
    });
  }

  /** Whether cars from this side go before us. */
  private first(from: CrossTraffic['from']): boolean {
    const { control } = this.junction;
    if (control === 'priority-road') return false;
    return control === 'right-hand' ? from === 'right' : true;
  }

  step(you: Watched, dt: number): void {
    const { s } = this.junction;
    if (!this.running) {
      if (you.front > s - 60 && eta(you, s) < 7) this.running = true;
      else return;
    }
    const inside = you.front > s - 3.4 && you.rear < s + 3.4;
    const gone = you.rear >= s + 3.4;
    for (const car of this.cars) {
      const goesFirst = this.first(car.from);
      const wait = 6.5;
      let aim = car.cruise;
      if (!goesFirst && !gone && car.left > wait) {
        // Their line: they stop at it, gently.
        const room = car.left - wait;
        aim = Math.min(aim, Math.sqrt(2 * 2.5 * Math.max(0, room - 0.3)));
      }
      if (goesFirst && car.left > 0 && car.left < 40) this.met = true;
      if (inside && car.left > 3) {
        const room = car.left - 5.5;
        const stop = Math.sqrt(2 * 6.5 * Math.max(0, room));
        if (stop < car.speed) {
          aim = Math.min(aim, stop);
          if (goesFirst && car.speed - stop > 0.4) this.forced = true;
        }
      }
      const rate = aim < car.speed ? 7.5 : 2;
      car.speed += Math.max(-rate * dt, Math.min(rate * dt, aim - car.speed));
      car.left -= car.speed * dt;
    }
  }

  /** Seconds before the next car that goes before us is in our way. */
  nextIn(): number {
    const times = this.cars
      .filter((car) => this.first(car.from) && car.left > -4)
      .map((car) => (car.left - 3) / Math.max(0.5, car.speed));
    return times.length ? Math.max(0, Math.min(...times)) : Infinity;
  }

  frames(road: Road): ActorFrame[] {
    if (!this.running) return [];
    return this.cars.flatMap((car) => {
      if (car.left < -60 || car.left > 70) return [];
      const side = car.from === 'left' ? 1 : -1;
      // Driving on the right: from the left they pass before the middle.
      const at = road.at(this.junction.s - side * 1.75, side * car.left);
      const heading = at.heading - (side * Math.PI) / 2;
      return [
        frame(
          car.id,
          'car',
          { x: at.x, y: at.y, heading },
          car.speed,
          car.speed < car.cruise - 1,
          car.paint,
        ),
      ];
    });
  }
}

export class HazardState {
  started = false;
  touched = false;
  /** From 0 to 1 across the road. */
  private way = 0;
  private open = 0;
  /** Seconds since it started. */
  since = 0;

  constructor(
    readonly hazard: Hazard,
    private readonly index: number,
  ) {}

  get over(): boolean {
    return this.hazard.kind === 'door' ? this.since > 7 : this.way >= 1;
  }

  /** Taken out of the way after being touched. */
  clear(): void {
    this.touched = true;
    this.way = 1;
    this.since = 99;
  }

  step(you: Watched, dt: number): void {
    const { s, fromD, toD, speed, kind } = this.hazard;
    if (!this.started) {
      if (you.front < s && eta(you, s) <= this.hazard.eta) this.started = true;
      else return;
    }
    this.since += dt;
    if (kind === 'door') this.open = Math.min(1, this.open + dt * 2.2);
    else {
      this.way = Math.min(1, this.way + (dt * speed) / Math.abs(toD - fromD));
    }
  }

  frames(road: Road): ActorFrame[] {
    const { s, fromD, toD, kind, speed } = this.hazard;
    if (this.over && this.started) return [];
    if (kind === 'door') {
      if (!this.started) return [];
      const middle = road.at(s, (fromD + toD) / 2);
      return [
        {
          ...frame(`hazard-${this.index}`, kind, middle, 0, false, 0),
          heading: middle.heading + (Math.PI / 2) * this.open,
          length: Math.max(0.2, Math.abs(toD - fromD) * this.open),
        },
      ];
    }
    const at = road.at(s, fromD + (toD - fromD) * this.way);
    const across = toD > fromD ? Math.PI / 2 : -Math.PI / 2;
    // A ball is not there before it rolls out: that is the surprise.
    if (!this.started && kind === 'ball') return [];
    return [
      frame(
        `hazard-${this.index}`,
        kind,
        { x: at.x, y: at.y, heading: at.heading + across },
        this.started ? speed : 0,
        false,
        this.index % 6,
      ),
    ];
  }
}

export class LeadState {
  s: number;
  speed: number;
  braking = false;
  private next = 0;
  private aim: number;
  private rate = 1.5;
  private holding = 0;

  constructor(readonly lead: LeadCar) {
    this.s = lead.s;
    this.speed = lead.speed;
    this.aim = lead.speed;
  }

  get rear(): number {
    return this.s - SIZES[this.lead.kind].length / 2;
  }

  step(dt: number): void {
    const change = this.lead.changes[this.next];
    this.holding = Math.max(0, this.holding - dt);
    if (
      change &&
      this.holding === 0 &&
      (this.s >= change.s || this.speed < 0.05)
    ) {
      this.next++;
      this.aim = change.speed;
      this.rate = change.rate;
      this.holding = change.hold ?? 0;
    }
    this.braking = this.speed > this.aim + 0.05;
    const step = this.rate * dt;
    this.speed += Math.max(-step, Math.min(step, this.aim - this.speed));
    this.s += this.speed * dt;
  }

  frames(road: Road, lane: number): ActorFrame[] {
    const at = road.at(this.s, lane);
    return [
      frame(
        'lead',
        this.lead.kind,
        at,
        this.speed,
        this.braking || this.speed < 0.1,
        3,
      ),
    ];
  }
}

export class OncomingState {
  private s: number;
  constructor(
    readonly oncoming: Oncoming,
    private readonly index: number,
  ) {
    this.s = oncoming.s;
  }

  step(dt: number): void {
    this.s -= this.oncoming.speed * dt;
  }

  frames(road: Road, lane: number): ActorFrame[] {
    if (this.s < -30 || this.s > road.length + 200) return [];
    const at = road.at(this.s, lane);
    return [
      frame(
        `oncoming-${this.index}`,
        this.oncoming.kind,
        { x: at.x, y: at.y, heading: at.heading + Math.PI },
        this.oncoming.speed,
        false,
        (this.index * 5 + 1) % 6,
      ),
    ];
  }
}

/** Everything in a world that moves or changes by itself. */
export class Traffic {
  readonly lights: readonly LightState[];
  readonly junctions: readonly JunctionState[];
  readonly hazards: readonly HazardState[];
  readonly lead: LeadState | null;
  private readonly oncoming: readonly OncomingState[];

  constructor(private readonly world: World) {
    this.lights = world.lights.map((light) => new LightState(light));
    this.junctions = world.junctions.map((j, i) => new JunctionState(j, i));
    this.hazards = world.hazards.map((h, i) => new HazardState(h, i));
    this.lead = world.lead ? new LeadState(world.lead) : null;
    this.oncoming = world.oncoming.map((o, i) => new OncomingState(o, i));
  }

  step(you: Watched, dt: number): void {
    for (const light of this.lights) light.step(you, dt);
    for (const junction of this.junctions) junction.step(you, dt);
    for (const hazard of this.hazards) hazard.step(you, dt);
    this.lead?.step(dt);
    for (const oncoming of this.oncoming) oncoming.step(dt);
  }

  frames(): ActorFrame[] {
    const { road, lane } = this.world;
    return [
      ...this.junctions.flatMap((j) => j.frames(road)),
      ...this.hazards.flatMap((h) => h.frames(road)),
      ...(this.lead?.frames(road, lane) ?? []),
      ...this.oncoming.flatMap((o) => o.frames(road, -lane)),
    ];
  }

  /** The first moving thing the car touches. */
  touched(you: Watched): ActorFrame | null {
    const body = bodyBox(you.vehicle, you.car);
    return this.frames().find((actor) => touching(body, actor)) ?? null;
  }
}
