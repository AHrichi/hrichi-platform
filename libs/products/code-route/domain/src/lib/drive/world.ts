import type { SignCode } from '../signs/signs';
import type { Road, RoadPlace } from './road';

export type Scenery = 'yard' | 'town' | 'country' | 'hills';

export type ObstacleKind =
  'car' | 'van' | 'lorry' | 'wall' | 'skip' | 'cone' | 'bollard';

/** Something that stands on or beside the road, at its middle point. */
export interface Obstacle extends RoadPlace {
  readonly kind: ObstacleKind;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  /** Its heading against the road's, in radians. */
  readonly turn?: number;
  /** Which of the scene's paints it wears. */
  readonly paint?: number;
}

/** A place to squeeze through. Each opening is from one `d` to another. */
export interface Gate {
  readonly from: number;
  readonly to: number;
  readonly openings: readonly {
    readonly right: number;
    readonly left: number;
  }[];
}

export type LightPhase = 'green' | 'amber' | 'red';

export interface TrafficLight {
  /** Where its line is. */
  readonly s: number;
  /** Turns amber when the car is this many seconds away, or starts red. */
  readonly amberAt: number | 'red';
  /** Seconds of red, counted from the car's stop when it starts red. */
  readonly red: number;
}

export type JunctionControl = 'stop' | 'yield' | 'right-hand' | 'priority-road';

export interface CrossTraffic {
  readonly from: 'left' | 'right';
  /** Seconds between one car and the next, the first from the trigger. */
  readonly delays: readonly number[];
  readonly speed: number;
}

export interface Junction {
  /** The middle of the side road; our line is before it. */
  readonly s: number;
  readonly control: JunctionControl;
  readonly traffic: readonly CrossTraffic[];
}
/** From the middle of a side road to its kerbs, and to our line. */
export const SIDE_HALF_WIDTH = 3.5;
export const LINE_BEFORE = 5;

export type HazardKind = 'child' | 'ball' | 'walker' | 'dog' | 'door';

export interface Hazard {
  readonly kind: HazardKind;
  readonly s: number;
  /** From one side to the other, or from the car's side to the door's edge. */
  readonly fromD: number;
  readonly toD: number;
  readonly speed: number;
  /** Starts when the car is this many seconds away. */
  readonly eta: number;
}

export interface LeadCar {
  readonly s: number;
  readonly speed: number;
  readonly kind: 'car' | 'van' | 'lorry';
  /** At `s`, goes to `speed` at `rate` m/s², and keeps it. */
  readonly changes: readonly {
    readonly s: number;
    readonly speed: number;
    readonly rate: number;
    /** Seconds before the next one may begin, when it comes to a stop. */
    readonly hold?: number;
  }[];
}

export interface Oncoming {
  readonly s: number;
  readonly speed: number;
  readonly kind: 'car' | 'van' | 'lorry';
}

export interface SpeedZone {
  readonly from: number;
  readonly kmh: number;
}

/** A place to park in, by its middle. */
export interface Bay extends RoadPlace {
  readonly length: number;
  readonly width: number;
  readonly turn: number;
}

export interface RoadSign extends RoadPlace {
  readonly code: SignCode | `limit-${number}`;
}

export interface World {
  readonly road: Road;
  readonly scenery: Scenery;
  readonly wet: boolean;
  /** Where our lane's middle is. */
  readonly lane: number;
  /** A road for both ways has a line in the middle. */
  readonly twoWay: boolean;
  readonly start: {
    readonly s: number;
    readonly d: number;
    readonly speed: number;
    readonly running: boolean;
  };
  /** The drive ends past this point, or parked in the bay. */
  readonly finish: number;
  readonly bay?: Bay;
  readonly zones: readonly SpeedZone[];
  readonly obstacles: readonly Obstacle[];
  readonly gates: readonly Gate[];
  readonly lights: readonly TrafficLight[];
  readonly junctions: readonly Junction[];
  /** Zebra crossings. */
  readonly crossings: readonly number[];
  readonly hazards: readonly Hazard[];
  readonly lead?: LeadCar;
  readonly oncoming: readonly Oncoming[];
  readonly signs: readonly RoadSign[];
}

export const gripOf = (world: { readonly wet: boolean }): number =>
  world.wet ? 0.55 : 0.9;

export const zoneAt = (world: World, s: number): SpeedZone =>
  world.zones.filter((zone) => s >= zone.from).at(-1) ?? { from: 0, kmh: 50 };

// --- What moves, as the picture shows it.

export type ActorKind = HazardKind | 'car' | 'van' | 'lorry';

export interface ActorFrame {
  /** Stable for the whole drive. */
  readonly id: string;
  readonly kind: ActorKind;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  readonly speed: number;
  readonly braking: boolean;
  readonly paint: number;
}

export const SIZES: Readonly<
  Record<ActorKind, { length: number; width: number; height: number }>
> = {
  car: { length: 4.2, width: 1.76, height: 1.46 },
  van: { length: 5.4, width: 1.98, height: 2.3 },
  lorry: { length: 7.8, width: 2.4, height: 3.2 },
  child: { length: 0.4, width: 0.4, height: 1.15 },
  walker: { length: 0.45, width: 0.5, height: 1.72 },
  ball: { length: 0.25, width: 0.25, height: 0.25 },
  dog: { length: 0.8, width: 0.3, height: 0.6 },
  door: { length: 0.9, width: 0.12, height: 1.1 },
};
