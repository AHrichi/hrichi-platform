import { bodyBox, type Box, inside, mirrorBox, touching } from './boxes';
import {
  type CarState,
  type Controls,
  easyClutch,
  HANDS_OFF,
  KMH,
  parkedCar,
  stepCar,
} from './car';
import { decide, type Decision, fact } from './decisions';
import { allJudges, type Judge } from './judges';
import type { RoadPlace } from './road';
import { Traffic } from './traffic';
import type { Vehicle } from './vehicles';
import {
  type ActorFrame,
  gripOf,
  type LightPhase,
  type Obstacle,
  type World,
  zoneAt,
} from './world';

export interface DriveOptions {
  /** The clutch pedal looks after itself. */
  readonly easyClutch: boolean;
}

export type DriveEnd = 'finished' | 'left';

/** One picture of the drive: all a scene or a map needs to draw it. */
export interface DriveFrame {
  readonly car: CarState;
  readonly place: RoadPlace;
  readonly controls: Controls;
  readonly actors: readonly ActorFrame[];
  readonly lights: readonly LightPhase[];
  readonly slope: number;
  readonly limit: number;
  /** Seconds between us and the car ahead, when there is one. */
  readonly seconds: number;
  readonly done: boolean;
}

export const obstacleBox = (world: World, thing: Obstacle): Box => {
  const at = world.road.at(thing.s, thing.d);
  return {
    x: at.x,
    y: at.y,
    heading: at.heading + (thing.turn ?? 0),
    length: thing.length,
    width: thing.width,
  };
};

/** The pavement's far side: houses in town, a ditch elsewhere. */
const VERGE = 2.4;
/** Touching slower than this is a scrape. */
const SCRAPE_SPEED = 3 / KMH;

/**
 * A drive, from the parked car to the finish. It has no clock of its own:
 * whoever shows it steps it with the seconds that have passed.
 */
export class Drive {
  car: CarState;
  place: RoadPlace;
  controls: Controls = HANDS_OFF;
  time = 0;
  done = false;
  readonly traffic: Traffic;
  readonly decisions: Decision[] = [];

  private readonly judges: readonly Judge[] = allJudges();
  private readonly boxes: readonly Box[];
  private readonly scraped = new Set<number>();
  private quiet = 0;
  private parkedFor = 0;
  private carry = 0;

  constructor(
    readonly world: World,
    readonly vehicle: Vehicle,
    private readonly options: DriveOptions = { easyClutch: false },
  ) {
    const { s, d, speed, running } = world.start;
    const at = world.road.at(s, d);
    const parked = parkedCar(vehicle, at, running);
    this.car = speed > 0 ? { ...parked, speed } : parked;
    this.place = { s, d };
    this.traffic = new Traffic(world);
    this.boxes = world.obstacles.map((thing) => obstacleBox(world, thing));
  }

  get front(): number {
    return this.place.s + this.vehicle.length - this.vehicle.rearOverhang;
  }
  get rear(): number {
    return this.place.s - this.vehicle.rearOverhang;
  }

  /** Lets `seconds` pass, in steps no longer than a sixtieth. */
  step(wanted: Controls, seconds: number): void {
    // A tab left in the background does not drive on by itself.
    this.carry += Math.min(seconds, 0.25);
    const dt = 1 / 60;
    while (this.carry >= dt && !this.done) {
      this.carry -= dt;
      this.tick(wanted, dt);
    }
  }

  private tick(wanted: Controls, dt: number): void {
    const { vehicle, world } = this;
    const before = this.car;
    const controls = this.options.easyClutch
      ? { ...wanted, clutch: easyClutch(vehicle, before, wanted) }
      : wanted;
    this.controls = controls;
    const ground = {
      slope:
        world.road.slope(this.place.s) *
        Math.cos(before.heading - world.road.at(this.place.s).heading),
      grip: gripOf(world),
    };
    const { state, events } = stepCar(vehicle, before, controls, ground, dt);
    this.car = state;
    this.place = world.road.place(state.x, state.y, this.place.s);
    this.time += dt;
    this.quiet = Math.max(0, this.quiet - dt);

    const contact = this.touch(before);
    const you = {
      vehicle,
      car: this.car,
      place: this.place,
      front: this.front,
      rear: this.rear,
    };
    this.traffic.step(you, dt);
    for (const judge of this.judges) {
      judge(
        {
          ...you,
          world,
          before,
          controls,
          events,
          traffic: this.traffic,
          dt,
          contact,
        },
        (outcome, ...facts) => {
          this.decisions.push(decide(outcome, this.time, facts));
        },
      );
    }
    this.finishLine(dt);
  }

  /** Stops the car against what it touches, and says how it touched it. */
  private touch(before: CarState): 'scraped' | 'hit' | null {
    const { vehicle, world } = this;
    const body = bodyBox(vehicle, this.car);
    const offRoad =
      world.scenery !== 'yard' &&
      Math.abs(this.place.d) > world.road.halfWidth + VERGE - vehicle.width / 2;
    const solid = this.boxes.findIndex((box) => touching(body, box));
    if (solid >= 0 || offRoad) {
      const speed = Math.abs(this.car.speed);
      // Back where it still fitted; from there it can drive off again.
      this.car = {
        ...before,
        speed: 0,
        acceleration: 0,
        time: this.car.time,
        rpm: this.car.rpm,
        gear: this.car.gear,
      };
      this.place = world.road.place(before.x, before.y, this.place.s);
      if (this.quiet > 0) return null;
      this.quiet = 2;
      return speed < SCRAPE_SPEED ? 'scraped' : 'hit';
    }
    const mirrors = mirrorBox(vehicle, this.car);
    const brushed = this.boxes.findIndex(
      (box, i) =>
        // Mirrors pass over cones and bollards.
        world.obstacles[i].height > 0.95 &&
        !this.scraped.has(i) &&
        touching(mirrors, box),
    );
    if (brushed >= 0) {
      this.scraped.add(brushed);
      return 'scraped';
    }
    return this.touchTraffic();
  }

  private touchTraffic(): 'hit' | null {
    if (this.quiet > 0) return null;
    const you = {
      vehicle: this.vehicle,
      car: this.car,
      place: this.place,
      front: this.front,
      rear: this.rear,
    };
    const actor = this.traffic.touched(you);
    if (!actor) return null;
    this.quiet = 3;
    const speed = this.car.speed;
    const [kind, index] = actor.id.split('-');
    if (kind === 'hazard') {
      this.traffic.hazards[Number(index)].clear();
      this.decisions.push(
        decide('hazard-hit', this.time, [fact(Math.abs(speed) * KMH, 'kmh')]),
      );
      this.car = { ...this.car, speed: 0 };
      return null;
    }
    this.car = { ...this.car, speed: 0 };
    return 'hit';
  }

  private finishLine(dt: number): void {
    const { bay, finish, road } = this.world;
    if (!bay) {
      if (this.rear > finish) this.done = true;
      return;
    }
    const body = bodyBox(this.vehicle, this.car);
    const middle = road.at(bay.s, bay.d);
    const box = {
      x: middle.x,
      y: middle.y,
      heading: middle.heading + bay.turn,
      length: bay.length,
      width: bay.width,
    };
    const near = Math.hypot(body.x - box.x, body.y - box.y) < 1.4;
    const still = Math.abs(this.car.speed) < 0.05 && this.controls.handbrake;
    this.parkedFor = near && still ? this.parkedFor + dt : 0;
    if (this.parkedFor < 0.6) return;
    this.done = true;
    const lean = Math.abs(
      ((this.car.heading - box.heading + Math.PI * 4.5) % Math.PI) -
        Math.PI / 2,
    );
    const degrees = (lean * 180) / Math.PI;
    const straightIn = inside(body, box) && degrees < 7;
    this.decisions.push(
      decide(straightIn ? 'parked' : 'parked-crooked', this.time, [
        fact(degrees, 'degrees'),
      ]),
    );
  }

  /** Back in the lane, stopped, for whoever got stuck. */
  recover(): void {
    const s = Math.max(1, this.place.s - 3);
    const { road, lane } = this.world;
    const at = road.at(s, lane);
    this.car = {
      ...this.car,
      ...at,
      speed: 0,
      acceleration: 0,
      wheelAngle: 0,
    };
    this.place = { s, d: lane };
  }

  frame(): DriveFrame {
    const lead = this.traffic.lead;
    const metres = lead ? lead.rear - this.front : Infinity;
    return {
      car: this.car,
      place: this.place,
      controls: this.controls,
      actors: this.traffic.frames(),
      lights: this.traffic.lights.map((light) => light.phase),
      slope: this.world.road.slope(this.place.s),
      limit: zoneAt(this.world, this.place.s).kmh,
      seconds:
        metres > 0 && this.car.speed > 3 ? metres / this.car.speed : Infinity,
      done: this.done,
    };
  }
}

export interface DriveResult {
  readonly right: number;
  readonly total: number;
  /** From 0 to 1; null when nothing was there to decide. */
  readonly accuracy: number | null;
  readonly seconds: number;
}

export function driveResult(drive: Drive): DriveResult {
  const total = drive.decisions.length;
  const right = drive.decisions.filter((decision) => decision.right).length;
  return {
    right,
    total,
    accuracy: total ? right / total : null,
    seconds: drive.time,
  };
}
