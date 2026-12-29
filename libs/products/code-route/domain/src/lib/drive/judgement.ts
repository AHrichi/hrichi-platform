import {
  brakingPower,
  type CarState,
  dragTorque,
  fullTorque,
  GRAVITY,
  KMH,
  rpmAt,
} from './car';
import { fullWidth, type Vehicle } from './vehicles';

/**
 * The right answers, from the cars' own figures: the drives and the quick
 * decisions are marked against these, never against a written-down list.
 */

/** Seconds between seeing and braking, as the course teaches. */
export const REACTION = 1;
/** The gap to keep behind another car. The exam's minimum is one second. */
export const SAFE_GAP = 2;
/** Braking nobody in the car minds, in m/s². */
export const GENTLE = 3;

export const reactionDistance = (speed: number, reaction = REACTION): number =>
  speed * reaction;
export const brakingDistance = (speed: number, braking: number): number =>
  (speed * speed) / (2 * braking);

/** The hardest stop this car can make on this road, in m/s². */
export const hardBraking = (
  vehicle: Vehicle,
  grip: number,
  state?: CarState,
): number =>
  Math.min(
    grip * GRAVITY,
    state ? brakingPower(vehicle, state) : brakingPower(vehicle, COLD),
  );
const COLD = { brakeHeat: 40 } as CarState;

export const stoppingDistance = (
  vehicle: Vehicle,
  speed: number,
  grip: number,
  reaction = REACTION,
): number =>
  reactionDistance(speed, reaction) +
  brakingDistance(speed, hardBraking(vehicle, grip));

// --- Gaps.

export type GapVerdict = 'drive' | 'crawl' | 'stop';
/** Below this, both sides together, a car does not go through. */
export const TOO_TIGHT = 0.2;
export const TIGHT = 0.7;
/** The speed for a tight gap, and for a roomy one, in km/h. */
export const CRAWL_KMH = 15;
export const GAP_KMH = 30;

/** What is left of a gap once the car and its mirrors are in it. */
export const spareRoom = (vehicle: Vehicle, gap: number): number =>
  gap - fullWidth(vehicle);

export function gapVerdict(vehicle: Vehicle, gap: number): GapVerdict {
  const spare = spareRoom(vehicle, gap);
  if (spare < TOO_TIGHT) return 'stop';
  return spare < TIGHT ? 'crawl' : 'drive';
}

// --- Traffic lights.

export const AMBER_SECONDS = 3;

export type AmberVerdict = 'stop' | 'go' | 'either';

/** Stop on amber, unless only an emergency stop would do it. */
export function amberVerdict(speed: number, distance: number): AmberVerdict {
  const needed = reactionDistance(speed) + brakingDistance(speed, 4);
  if (distance >= needed) return 'stop';
  return distance <= speed * AMBER_SECONDS * 0.9 ? 'go' : 'either';
}

// --- Gears.

export interface RevBand {
  /** Change up between these two. */
  readonly low: number;
  readonly high: number;
  /** Below this the engine labours. */
  readonly labours: number;
}

export function revBand(vehicle: Vehicle, slope = 0): RevBand {
  const [low, high] = vehicle.fuel === 'diesel' ? [0.32, 0.58] : [0.29, 0.53];
  const climbing = slope > 0.03 ? 1.3 : 1;
  return {
    low: vehicle.redline * low,
    high: vehicle.redline * high * climbing,
    labours: vehicle.idle * 1.35,
  };
}

/** What the wheels can still gain in a gear, in m/s², foot down. */
export function reserve(
  vehicle: Vehicle,
  gear: number,
  speed: number,
  slope: number,
): number {
  const rpm = rpmAt(vehicle, gear, speed);
  if (rpm > vehicle.redline) return -Infinity;
  const ratio = vehicle.ratios[gear - 1] * vehicle.finalDrive;
  const torque = fullTorque(vehicle, rpm) - dragTorque(vehicle, rpm);
  const push = (torque * ratio * 0.93) / vehicle.wheelRadius;
  const air = 0.6 * vehicle.dragArea * speed * speed;
  const weight = vehicle.mass * GRAVITY;
  return (push - air - weight * (0.013 + slope)) / vehicle.mass;
}

export type GearVerdict = 'up' | 'hold' | 'down';

/**
 * The gear a careful driver would be in at this speed: the highest that
 * does not labour and can still climb the road.
 */
export function bestGear(vehicle: Vehicle, speed: number, slope = 0): number {
  const { labours } = revBand(vehicle, slope);
  for (let gear = vehicle.ratios.length; gear > 1; gear--) {
    const rpm = rpmAt(vehicle, gear, speed);
    if (rpm >= labours * 1.1 && reserve(vehicle, gear, speed, slope) > 0.35) {
      return gear;
    }
  }
  return 1;
}

export function gearVerdict(
  vehicle: Vehicle,
  gear: number,
  speed: number,
  slope = 0,
): GearVerdict {
  const rpm = rpmAt(vehicle, gear, speed);
  const { high, labours } = revBand(vehicle, slope);
  if (
    gear > 1 &&
    (rpm < labours || reserve(vehicle, gear, speed, slope) < 0.1)
  ) {
    return 'down';
  }
  if (
    gear < vehicle.ratios.length &&
    rpm > high &&
    rpmAt(vehicle, gear + 1, speed) > labours &&
    reserve(vehicle, gear + 1, speed, slope) > 0.2
  ) {
    return 'up';
  }
  return 'hold';
}

// --- Other traffic.

/** The pull a normal driver takes from standstill, in m/s². */
export const pullAway = (vehicle: Vehicle): number =>
  Math.min(1.8, 0.55 * reserve(vehicle, 1, 3, 0));

/**
 * Seconds to get the whole car over a road from its line: look, find the
 * gear and the biting point, then pull away.
 */
export function secondsToCross(vehicle: Vehicle, roadWidth: number): number {
  const metres = roadWidth + vehicle.length + 1.5;
  const start = vehicle.gearbox === 'manual' ? 1.2 : 0.8;
  return start + Math.sqrt((2 * metres) / pullAway(vehicle));
}

/** Going is right with a second and a half to spare. */
export const CROSS_SPARE = 1.5;

/** Seconds from the car's front to the one ahead. */
export const timeGap = (metres: number, speed: number): number =>
  speed > 0.5 ? metres / speed : Infinity;

/** The metres an overtake takes on the other side of the road. */
export function overtakingRoad(
  vehicle: Vehicle,
  speed: number,
  leadSpeed: number,
  leadLength: number,
): { readonly seconds: number; readonly metres: number } {
  // Pull out a second behind, back in a second ahead, gaining speed at
  // two thirds of what the car has in hand.
  const gear = Math.max(1, bestGear(vehicle, speed) - 1);
  const gain = Math.max(0.3, 0.66 * reserve(vehicle, gear, speed, 0));
  const distance = 2 * leadSpeed + leadLength + vehicle.length;
  const closing = Math.max(0, speed - leadSpeed);
  const seconds =
    (-closing + Math.sqrt(closing * closing + 2 * gain * distance)) / gain;
  return {
    seconds,
    metres: speed * seconds + (gain * seconds * seconds) / 2,
  };
}

export const kmh = (speed: number): number => speed * KMH;
export const ms = (speed: number): number => speed / KMH;
