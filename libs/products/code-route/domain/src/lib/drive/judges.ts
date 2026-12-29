import {
  type CarEvent,
  type CarState,
  type Controls,
  crankNeeded,
  HOT,
  IDLE_CUT_AFTER,
  KMH,
  rpmAt,
} from './car';
import { fact, type Fact, type Outcome } from './decisions';
import {
  amberVerdict,
  type AmberVerdict,
  brakingDistance,
  CRAWL_KMH,
  GAP_KMH,
  gapVerdict,
  reactionDistance,
  reserve,
  revBand,
  SAFE_GAP,
  spareRoom,
  timeGap,
  TOO_TIGHT,
} from './judgement';
import type { Traffic, Watched } from './traffic';
import { hasFault } from './vehicles';
import {
  type Gate,
  LINE_BEFORE,
  type LightPhase,
  type World,
  zoneAt,
} from './world';

/** One moment of a drive, as the judges see it. */
export interface Moment extends Watched {
  readonly world: World;
  readonly before: CarState;
  readonly controls: Controls;
  readonly events: readonly CarEvent[];
  readonly traffic: Traffic;
  readonly dt: number;
  /** What the car touched in this moment. */
  readonly contact: 'scraped' | 'hit' | null;
}

export type Report = (outcome: Outcome, ...facts: Fact[]) => void;
/** Watches one kind of decision through the whole drive. */
export type Judge = (now: Moment, report: Report) => void;

/** Says something at most once in so many seconds. */
class Pause {
  private left = 0;
  constructor(private readonly seconds: number) {}
  step(dt: number): void {
    this.left = Math.max(0, this.left - dt);
  }
  take(): boolean {
    if (this.left > 0) return false;
    this.left = this.seconds;
    return true;
  }
}

const STILL = 0.12;
/** Steeper down than this, high revs hold the car: that is wanted. */
const DOWNHILL = -0.03;
const isStill = (car: CarState): boolean => Math.abs(car.speed) < STILL;

function gasJudge(): Judge {
  let still = 1;
  let rolled = 0;
  let toldRolling = false;
  let away = false;
  let greenFor = 0;
  let dragging = 0;
  const dragged = new Pause(10);
  let toldAsleep = false;
  return (now, report) => {
    const { car, dt, events, world, controls } = now;
    if (events.includes('stalled')) {
      if (car.speed * KMH < 14 && controls.brake < 0.2) report('stalled-away');
      else report('stalled-stopping');
      still = 1;
    }
    if (isStill(car)) {
      still += dt;
      if (still > 0.6) {
        away = true;
        rolled = 0;
        toldRolling = false;
      }
    } else {
      still = 0;
    }
    if (away && car.gear > 0 && car.speed < 0) rolled -= car.speed * dt;
    if (rolled > 0.35 && !toldRolling) {
      toldRolling = true;
      report('rolled-back', fact(rolled, 'm'));
    }
    if (away && car.speed * KMH > 9 && car.gear > 0) {
      away = false;
      if (!toldRolling) report('pulled-away');
    }
    // A second is what a hill start takes; longer is forgotten.
    dragged.step(dt);
    dragging =
      controls.handbrake && controls.gas > 0.1 && car.speed > 0.8
        ? dragging + dt
        : 0;
    if (dragging > 1.5 && dragged.take()) report('handbrake-on');
    // Waiting at a light that has turned green, with nothing in the way.
    const green = now.traffic.lights.some(
      ({ light, phase }) =>
        phase === 'green' && light.s > now.front && light.s - now.front < 12,
    );
    greenFor = green && isStill(car) && car.running ? greenFor + dt : 0;
    if (greenFor === 0) toldAsleep = false;
    if (greenFor > 4 && !toldAsleep && world.lights.length) {
      toldAsleep = true;
      report('green-asleep', fact(greenFor, 's'));
    }
  };
}

function gearsJudge(): Judge {
  let gear = 0;
  let rpm = 0;
  const ground = new Pause(2);
  const labour = new Pause(7);
  const revs = new Pause(7);
  const slip = new Pause(7);
  let slipping = 0;
  let labouring = 0;
  let climb = 0;
  let sinceClimb = 0;
  let revving = 0;
  return (now, report) => {
    const { vehicle, car, events, dt, controls, world, place } = now;
    if (vehicle.gearbox === 'automatic') return;
    for (const pause of [ground, labour, revs, slip]) pause.step(dt);
    const slope = world.road.slope(place.s);
    const band = revBand(vehicle, slope);
    // Just over the top, the gear is still the one the climb asked for.
    sinceClimb = slope >= climb ? 0 : sinceClimb + dt;
    if (sinceClimb === 0 || sinceClimb > 4) climb = slope;
    if (events.includes('ground-gears') && ground.take())
      report('ground-gears');
    if (events.includes('shifted') && car.gear > 0) {
      if (gear > 0 && gear !== car.gear && car.speed > 1) {
        const after = rpmAt(vehicle, car.gear, car.speed);
        if (car.gear > gear) {
          if (after < band.labours) {
            report('shift-early', fact(rpm, 'rpm'), fact(band.low, 'rpm'));
          } else if (
            rpm > band.high * 1.12 &&
            slope > DOWNHILL &&
            reserve(vehicle, car.gear, car.speed * 0.92, climb) > 0.2
          ) {
            report('shift-late', fact(rpm, 'rpm'), fact(band.high, 'rpm'));
          } else report('shift-up', fact(rpm, 'rpm'));
        } else if (after > vehicle.redline * 0.74) {
          report('shift-down-fast', fact(after, 'rpm'));
        } else report('shift-down', fact(after, 'rpm'));
      }
      gear = car.gear;
    }
    const engaged =
      car.gear > 0 &&
      car.shifting === 0 &&
      car.sinceShift > 0.8 &&
      controls.clutch < 0.15 &&
      car.running;
    // The wheels' side of the clutch: a slipping one races the engine, and
    // the next gear is no cure for that.
    const wheels = rpmAt(vehicle, car.gear, car.speed);
    if (engaged) rpm = wheels;
    slipping =
      engaged && car.speed > 4 && car.rpm > wheels * 1.12 ? slipping + dt : 0;
    if (slipping > 0.8 && slip.take()) {
      report('clutch-slipped', fact(car.rpm, 'rpm'), fact(wheels, 'rpm'));
    }
    const next = car.gear > 0 && car.gear < vehicle.ratios.length;
    if (isStill(car)) gear = car.gear > 0 ? car.gear : 0;
    const heavy =
      engaged &&
      car.gear > 1 &&
      car.rpm < band.labours * 0.95 &&
      controls.gas > 0.35;
    labouring = heavy ? labouring + dt : 0;
    if (labouring > 1 && labour.take()) {
      report('labouring', fact(car.rpm, 'rpm'), fact(band.labours, 'rpm'));
    }
    const screaming =
      engaged &&
      next &&
      wheels > band.high * 1.25 &&
      controls.gas > 0.05 &&
      slope > DOWNHILL &&
      reserve(vehicle, car.gear + 1, car.speed, climb) > 0.2;
    revving = screaming ? revving + dt : 0;
    if (revving > 1.6 && revs.take()) {
      report('over-revving', fact(car.rpm, 'rpm'), fact(band.high, 'rpm'));
    }
  };
}

interface LightWatch {
  phase: LightPhase;
  verdict: AmberVerdict | null;
  distance: number;
  needed: number;
  hardest: number;
  done: boolean;
}

function lightsJudge(): Judge {
  let watches: LightWatch[] | null = null;
  return (now, report) => {
    const { traffic, front, car, before } = now;
    watches ??= traffic.lights.map(({ phase }) => ({
      phase,
      verdict: null,
      distance: 0,
      needed: 0,
      hardest: 0,
      done: false,
    }));
    watches.forEach((watch, i) => {
      const { light, phase } = traffic.lights[i];
      const left = light.s - front;
      if (
        phase === 'amber' &&
        watch.phase === 'green' &&
        left > 0 &&
        left < 150
      ) {
        watch.verdict = amberVerdict(car.speed, left);
        watch.distance = left;
        watch.needed =
          reactionDistance(car.speed) + brakingDistance(car.speed, 4);
      }
      watch.phase = phase;
      if (watch.verdict) {
        watch.hardest = Math.max(watch.hardest, -car.acceleration);
      }
      if (watch.done) return;
      if (phase !== 'green' && isStill(car) && left > -0.6 && left < 9) {
        watch.done = true;
        if (watch.verdict === 'go' && watch.hardest > 6) {
          report(
            'amber-harsh',
            fact(watch.distance, 'm'),
            fact(watch.needed, 'm'),
          );
        } else report('light-stopped', fact(Math.max(0, left), 'm'));
        return;
      }
      const passed = left <= 0 && left + before.speed * now.dt * 2 > 0;
      if (!passed || car.speed <= 0) return;
      watch.done = true;
      if (phase === 'red') report('light-ran', fact(car.speed * KMH, 'kmh'));
      else if (phase === 'amber') {
        report(
          watch.verdict === 'stop' ? 'amber-ran' : 'amber-passed',
          fact(watch.distance, 'm'),
          fact(watch.needed, 'm'),
        );
      }
    });
  };
}

function junctionsJudge(): Judge {
  const states = new Map<
    number,
    { stopped: boolean; line: boolean; done: boolean }
  >();
  return (now, report) => {
    const { traffic, front, rear, car } = now;
    traffic.junctions.forEach((state, i) => {
      const { junction } = state;
      const line = junction.s - LINE_BEFORE;
      const watch = states.get(i) ?? {
        stopped: false,
        line: false,
        done: false,
      };
      states.set(i, watch);
      if (watch.done) return;
      if (isStill(car) && front > line - 5 && front < line + 0.8) {
        watch.stopped = true;
      }
      if (!watch.line && front > line + 0.8 && front < line + 6) {
        watch.line = true;
        if (junction.control === 'stop') {
          if (watch.stopped) report('stop-done');
          else report('stop-rolled', fact(car.speed * KMH, 'kmh'));
        }
      }
      if (state.forced) {
        watch.done = true;
        report('cut-in');
      } else if (rear > junction.s + 4) {
        watch.done = true;
        if (state.met) report('gave-way');
      }
    });
  };
}

function gapsJudge(): Judge {
  const passing = new Map<
    Gate,
    { fastest: number; touched: boolean; d: number }
  >();
  const done = new Set<Gate>();
  const kerb = new Pause(4);
  return (now, report) => {
    const { world, front, rear, place, car, vehicle, contact, dt } = now;
    kerb.step(dt);
    if (contact) report(contact, fact(Math.abs(now.before.speed) * KMH, 'kmh'));
    const edge = Math.abs(place.d) + vehicle.width / 2;
    if (
      world.scenery !== 'yard' &&
      edge > world.road.halfWidth + 0.1 &&
      kerb.take()
    ) {
      report('kerb');
    }
    for (const gate of world.gates) {
      if (done.has(gate)) continue;
      if (front > gate.from && rear < gate.to) {
        const pass = passing.get(gate) ?? {
          fastest: 0,
          touched: false,
          d: place.d,
        };
        pass.fastest = Math.max(pass.fastest, Math.abs(car.speed) * KMH);
        pass.touched ||= contact !== null;
        pass.d = place.d;
        passing.set(gate, pass);
      } else if (rear >= gate.to && passing.has(gate)) {
        done.add(gate);
        const pass = passing.get(gate);
        if (!pass) continue;
        const rooms = gate.openings.map((o) =>
          spareRoom(vehicle, o.left - o.right),
        );
        const mine = gate.openings.findIndex(
          (o) => pass.d > o.right && pass.d < o.left,
        );
        const room = rooms[Math.max(0, mine)];
        const best = Math.max(...rooms);
        const speed = fact(pass.fastest, 'kmh');
        const spare = fact(Math.max(0, room), 'm');
        const verdict = gapVerdict(
          vehicle,
          room + vehicle.width + 2 * vehicle.mirror,
        );
        const most = verdict === 'drive' ? GAP_KMH : CRAWL_KMH;
        if (room < TOO_TIGHT && best > room + 0.2) {
          report('gap-wrong', spare, fact(best, 'm'));
        } else if (pass.fastest > most + 4) {
          report('gap-fast', speed, spare, fact(most, 'kmh'));
        } else if (!pass.touched) report('gap-judged', spare, speed);
      }
    }
  };
}

/** Seconds left to brake firmly and still stop two metres short. */
const brakeWithin = (speed: number, metres: number): number =>
  Math.max(1.2, (metres - 2 - brakingDistance(speed, 4)) / Math.max(1, speed));

function hazardsJudge(): Judge {
  const watches = new Map<
    number,
    { foot: number | null; done: boolean; speed: number; time: number }
  >();
  return (now, report) => {
    now.traffic.hazards.forEach((state, i) => {
      if (!state.started) return;
      const watch = watches.get(i) ?? {
        foot: null,
        done: false,
        speed: now.car.speed,
        time: brakeWithin(now.car.speed, state.hazard.s - now.front),
      };
      watches.set(i, watch);
      if (watch.done) return;
      if (watch.foot === null && now.controls.brake > 0.15)
        watch.foot = state.since;
      const passed = now.front > state.hazard.s + 0.5;
      if (!passed && !state.over && !isStill(now.car)) return;
      watch.done = true;
      if (watch.speed < 1.5 || state.touched) return;
      // Steering round an open door is as good an answer as braking.
      const door = state.hazard.kind === 'door';
      if (watch.foot === null) {
        if (!door) report('hazard-ignored');
      } else if (watch.foot <= watch.time) {
        report('hazard-seen', fact(watch.foot, 's'));
      } else if (!door) report('hazard-late', fact(watch.foot, 's'));
    });
  };
}

function distanceJudge(): Judge {
  let seconds = 0;
  let closest = Infinity;
  const told = new Pause(8);
  return (now, report) => {
    const { traffic, car, front, dt } = now;
    told.step(dt);
    if (!traffic.lead) return;
    const metres = traffic.lead.rear - front;
    if (metres < -2 || metres > 90 || car.speed * KMH < 20) {
      seconds = 0;
      closest = Infinity;
      return;
    }
    const gap = timeGap(metres, car.speed);
    closest = Math.min(closest, gap);
    seconds += dt;
    if (gap < SAFE_GAP * 0.8) {
      if (told.take())
        report('too-close', fact(gap, 's'), fact(car.speed * SAFE_GAP, 'm'));
      seconds = 0;
      closest = Infinity;
    } else if (seconds > 9) {
      report('distance-kept', fact(closest, 's'));
      seconds = 0;
      closest = Infinity;
    }
  };
}

function speedJudge(): Judge {
  let zone: number | null = null;
  let over = 0;
  let broken = false;
  let fastest = 0;
  return (now, report) => {
    const here = zoneAt(now.world, now.place.s);
    const speed = now.car.speed * KMH;
    if (zone !== here.from) {
      if (zone !== null && !broken && fastest > 12) report('limit-kept');
      zone = here.from;
      over = 0;
      // A new limit counts from a little after its sign.
      over = -2.5;
      broken = false;
      fastest = 0;
    }
    fastest = Math.max(fastest, speed);
    if (speed > here.kmh + 5) over += now.dt;
    else if (over > 0) over = 0;
    if (over > 1.2 && !broken) {
      broken = true;
      report('limit-broken', fact(speed, 'kmh'), fact(here.kmh, 'kmh'));
    }
  };
}

function brakesJudge(): Judge {
  const locked = new Pause(4);
  let hot = false;
  let worst = 0;
  let fall = 0;
  let told = false;
  return (now, report) => {
    const { car, vehicle, events, world, place, dt } = now;
    locked.step(dt);
    if (events.includes('wheels-locked') && locked.take()) {
      report('wheels-locked', fact(car.speed * KMH, 'kmh'));
    }
    const limit = hasFault(vehicle, 'fading-brakes') ? 160 : 330;
    worst = Math.max(worst, car.brakeHeat);
    if (car.brakeHeat > limit && !hot) {
      hot = true;
      report('brakes-hot', fact(car.brakeHeat, 'celsius'));
    }
    // A long way down, held on the engine: the brakes stay cool.
    if (world.road.slope(place.s) < -0.045) {
      fall += Math.max(0, car.speed) * dt;
    } else if (fall > 250 && !told) {
      told = true;
      if (!hot && worst < limit * 0.8 && vehicle.fuel !== 'electric') {
        report('engine-braking', fact(worst, 'celsius'));
      }
    }
  };
}

function oldCarJudge(): Judge {
  let cranked = 0;
  let need = 0;
  let idled = 0;
  let hot = false;
  return (now, report) => {
    const { vehicle, car, before, events, dt } = now;
    if (car.cranking > 0) {
      cranked = car.cranking;
      need = crankNeeded(vehicle, before);
    }
    for (const event of events) {
      if (event === 'started' && vehicle.old)
        report('started', fact(cranked, 's'));
      if (event === 'start-given-up') {
        report('start-short', fact(cranked, 's'), fact(need, 's'));
      }
      if (event === 'battery-flat') report('battery-flat');
      if (event === 'lurched') report('lurched');
      if (event === 'idle-cut') report('idle-died', fact(IDLE_CUT_AFTER, 's'));
      if (event === 'popped-out') report('gear-popped');
      if (event === 'overheated') report('overheated');
    }
    if (hasFault(vehicle, 'idle-cut')) {
      if (isStill(car) && car.running) idled += dt;
      else if (!car.running) idled = 0;
      else if (car.speed * KMH > 8) {
        if (idled > IDLE_CUT_AFTER) report('idle-saved', fact(idled, 's'));
        idled = 0;
      }
    }
    if (car.coolant > HOT) hot = true;
    else if (hot && car.coolant < HOT - 8) {
      hot = false;
      if (car.running) report('cooled');
    }
  };
}

export const allJudges = (): readonly Judge[] => [
  gasJudge(),
  gearsJudge(),
  lightsJudge(),
  junctionsJudge(),
  gapsJudge(),
  hazardsJudge(),
  distanceJudge(),
  speedJudge(),
  brakesJudge(),
  oldCarJudge(),
];
