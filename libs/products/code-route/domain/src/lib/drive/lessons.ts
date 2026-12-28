import { between, pick, type Random, shuffled } from '../random';
import { ms, spareRoom } from './judgement';
import { bend, buildRoad, type RoadPiece, type Slope, straight } from './road';
import { fullWidth, type Vehicle, vehicleOf } from './vehicles';
import {
  type Bay,
  type CrossTraffic,
  type Gate,
  type Hazard,
  type Junction,
  type JunctionControl,
  type LeadCar,
  LINE_BEFORE,
  type Obstacle,
  type ObstacleKind,
  type Oncoming,
  type RoadSign,
  type Scenery,
  type SpeedZone,
  type TrafficLight,
  type World,
} from './world';
import type { Skill } from './decisions';

export const LESSON_IDS = [
  'first-start',
  'gears',
  'hill-start',
  'lights',
  'narrow',
  'priority',
  'hazards',
  'following',
  'bay-parking',
  'kerb-parking',
  'downhill',
  'old-car',
  'free',
] as const;
export type LessonId = (typeof LESSON_IDS)[number];

export interface Lesson {
  readonly id: LessonId;
  readonly skills: readonly Skill[];
  /** About how long it takes. */
  readonly minutes: number;
  /** The car the lesson is best learnt in. */
  readonly vehicle: Vehicle['id'];
  readonly build: (vehicle: Vehicle, random: Random) => World;
}

/** Lays a road and puts things on it, from the start to the end. */
class Maker {
  s = 0;
  private readonly pieces: RoadPiece[] = [];
  private readonly slopes: Slope[] = [];
  readonly zones: SpeedZone[] = [];
  readonly obstacles: Obstacle[] = [];
  readonly gates: Gate[] = [];
  readonly lights: TrafficLight[] = [];
  readonly junctions: Junction[] = [];
  readonly crossings: number[] = [];
  readonly hazards: Hazard[] = [];
  readonly oncoming: Oncoming[] = [];
  readonly signs: RoadSign[] = [];
  lead?: LeadCar;
  bay?: Bay;

  constructor(
    private readonly look: {
      readonly scenery: Scenery;
      readonly halfWidth: number;
      readonly lane: number;
      readonly twoWay: boolean;
      readonly wet?: boolean;
    },
  ) {}

  go(metres: number): this {
    this.pieces.push(straight(metres));
    this.s += metres;
    return this;
  }

  turn(radius: number, degrees: number): this {
    this.pieces.push(bend(radius, degrees));
    this.s += (radius * Math.abs(degrees) * Math.PI) / 180;
    return this;
  }

  /** The next metres go up, or down when negative. */
  slope(metres: number, slope: number): this {
    this.slopes.push({ from: this.s, to: this.s + metres, slope });
    return this;
  }

  private sign(code: RoadSign['code'], before = 0): void {
    this.signs.push({
      code,
      s: this.s - before,
      d: -(this.look.halfWidth + 1.1),
    });
  }
  warn(code: RoadSign['code'], before = 0): this {
    this.sign(code, before);
    return this;
  }

  limit(kmh: number): this {
    this.zones.push({ from: this.s, kmh });
    this.sign(`limit-${kmh}`);
    return this;
  }

  light(amberAt: number | 'red', red = 7): this {
    this.lights.push({ s: this.s, amberAt, red });
    return this;
  }

  junction(
    control: JunctionControl,
    traffic: readonly CrossTraffic[] = [],
  ): this {
    const s = this.s + LINE_BEFORE;
    this.junctions.push({ s, control, traffic });
    const signs = {
      stop: 'ab4',
      yield: 'ab3a',
      'right-hand': 'ab1',
      'priority-road': 'ab2',
    } as const;
    this.sign(
      signs[control],
      control === 'stop' || control === 'yield' ? 0 : 35,
    );
    return this.go(LINE_BEFORE * 2);
  }

  hazard(kind: Hazard['kind'], eta: number): this {
    const { halfWidth } = this.look;
    const edge = halfWidth + 1.4;
    const moves = {
      child: { fromD: -edge, toD: edge, speed: 2.6 },
      ball: { fromD: -edge, toD: edge, speed: 4.2 },
      walker: { fromD: -edge, toD: edge, speed: 1.5 },
      dog: { fromD: edge, toD: -edge, speed: 4 },
      door: { fromD: -halfWidth + 1.75, toD: -halfWidth + 2.75, speed: 0 },
    } as const;
    if (kind === 'walker') this.crossings.push(this.s);
    this.hazards.push({ kind, s: this.s, eta, ...moves[kind] });
    if (kind === 'door') this.parked(this.s - 0.8);
    return this;
  }

  /** A car parked along the right-hand kerb. */
  parked(s = this.s, kind: 'car' | 'van' = 'car'): this {
    const size = PARKED[kind];
    this.obstacles.push({
      kind,
      s,
      d: -this.look.halfWidth + size.width / 2 + 0.12,
      ...size,
      paint: this.obstacles.length % 6,
    });
    return this;
  }

  /**
   * A row across the road with one or two openings, given by the room they
   * leave this car and by where their middles are.
   */
  gate(
    vehicle: Vehicle,
    openings: readonly { readonly spare: number; readonly at: number }[],
    random: Random,
  ): this {
    const { halfWidth } = this.look;
    const depth = 4.4;
    const holes = openings
      .map(({ spare, at }) => {
        const width = fullWidth(vehicle) + spare;
        return { right: at - width / 2, left: at + width / 2 };
      })
      .sort((a, b) => a.right - b.right);
    let from = -halfWidth - 0.4;
    for (const hole of [...holes, { right: halfWidth + 0.4, left: 0 }]) {
      this.fill(from, hole.right, depth, random);
      from = hole.left;
    }
    this.gates.push({
      from: this.s - depth / 2,
      to: this.s + depth / 2,
      openings: holes,
    });
    return this;
  }

  /** Something solid from one `d` to another: a parked car if it fits. */
  private fill(
    right: number,
    left: number,
    depth: number,
    random: Random,
  ): void {
    const width = left - right;
    if (width < 0.05) return;
    const shape = (
      kind: ObstacleKind,
      d: number,
      w: number,
      height: number,
    ): void => {
      this.obstacles.push({
        kind,
        s: this.s,
        d,
        length: depth,
        width: w,
        height,
        paint: Math.floor(random() * 6),
      });
    };
    const car = PARKED.car.width;
    if (width > car + 0.3) {
      // The vehicle stands at the opening, a barrier behind it.
      const atLeft = right < -this.look.halfWidth;
      shape('car', atLeft ? left - car / 2 : right + car / 2, car, 1.46);
      const rest = width - car;
      shape('wall', atLeft ? right + rest / 2 : left - rest / 2, rest, 1);
    } else shape(width > 0.9 ? 'skip' : 'wall', (right + left) / 2, width, 1.3);
  }

  build(start: Partial<World['start']> = {}, finish = this.s - 12): World {
    const { scenery, halfWidth, lane, twoWay, wet = false } = this.look;
    const { zones, obstacles, gates, lights, junctions, crossings } = this;
    const { hazards, oncoming, signs, lead, bay } = this;
    return {
      road: buildRoad(this.pieces, halfWidth, this.slopes),
      scenery,
      wet,
      lane,
      twoWay,
      start: { s: 8, d: lane, speed: 0, running: true, ...start },
      finish,
      zones: zones.length ? zones : [{ from: 0, kmh: 50 }],
      obstacles,
      gates,
      lights,
      junctions,
      crossings,
      hazards,
      oncoming,
      signs,
      ...(lead ? { lead } : {}),
      ...(bay ? { bay } : {}),
    };
  }
}

const PARKED = {
  car: { length: 4.2, width: 1.78, height: 1.46 },
  van: { length: 5.4, width: 2, height: 2.3 },
} as const;

const TOWN = {
  scenery: 'town',
  halfWidth: 3.6,
  lane: -1.8,
  twoWay: true,
} as const;
const STREET = {
  scenery: 'town',
  halfWidth: 5,
  lane: -1.55,
  twoWay: true,
} as const;
const COUNTRY = {
  scenery: 'country',
  halfWidth: 3.7,
  lane: -1.85,
  twoWay: true,
} as const;
const HILLS = {
  scenery: 'hills',
  halfWidth: 3.7,
  lane: -1.85,
  twoWay: true,
} as const;

const stream = (
  random: Random,
  from: CrossTraffic['from'],
  gaps: readonly number[],
  kmh = 42,
): CrossTraffic => ({
  from,
  speed: ms(kmh),
  delays: gaps.map((gap) => gap * between(random, 0.9, 1.1)),
});

/** Room in a gap this car should take at a crawl, and one it can drive. */
const tight = (random: Random): number => between(random, 0.34, 0.58);
const roomy = (random: Random): number => between(random, 0.95, 1.5);
const closed = (random: Random): number => between(random, -0.35, 0.02);

/** Two openings side by side, the good one on either side. */
function twoWays(
  vehicle: Vehicle,
  random: Random,
  good: number,
  bad: number,
): readonly { spare: number; at: number }[] {
  const side = random() < 0.5 ? 1 : -1;
  const at = fullWidth(vehicle) / 2 + 0.65;
  return [
    { spare: good, at: side * at },
    { spare: bad, at: -side * at },
  ];
}

const yardWidth = (vehicle: Vehicle): number =>
  Math.max(5.2, fullWidth(vehicle) + 2.9);

export const LESSONS: readonly Lesson[] = [
  {
    id: 'first-start',
    skills: ['gas', 'oldCars'],
    minutes: 2,
    vehicle: 'city',
    build: () =>
      new Maker({ scenery: 'yard', halfWidth: 4, lane: 0, twoWay: false })
        .limit(30)
        .go(60)
        .junction('stop')
        .go(50)
        .junction('stop')
        .go(60)
        .build({ running: false }),
  },
  {
    id: 'gears',
    skills: ['gears', 'speed'],
    minutes: 3,
    vehicle: 'hatch',
    build: () =>
      new Maker(COUNTRY)
        .limit(50)
        .go(260)
        .limit(90)
        .go(160)
        .turn(420, 28)
        .go(320)
        .turn(380, -30)
        .go(260)
        .limit(50)
        .go(230)
        .limit(30)
        .go(120)
        .build(),
  },
  {
    id: 'hill-start',
    skills: ['gas', 'gears'],
    minutes: 3,
    vehicle: 'hatch',
    build: (_vehicle, random) =>
      new Maker({ ...TOWN, scenery: 'hills' })
        .limit(50)
        .go(70)
        .slope(330, between(random, 0.075, 0.1))
        .go(60)
        .light('red', 5)
        .go(95)
        .junction('stop')
        .go(75)
        .light('red', 6)
        .go(120)
        .build(),
  },
  {
    id: 'lights',
    skills: ['braking', 'gas'],
    minutes: 4,
    vehicle: 'saloon',
    build: (_vehicle, random) => {
      const maker = new Maker(TOWN).limit(50).go(170);
      const ambers = shuffled(random, [
        between(random, 1.2, 1.8),
        between(random, 3.4, 4),
        between(random, 4.4, 5.4),
        'red' as const,
        between(random, 1.6, 2.2),
      ]);
      ambers.forEach((amber, i) => {
        maker.warn('a17', 45).light(amber, amber === 'red' ? 4 : 6);
        maker.go(i % 2 ? 190 : 150);
      });
      return maker.build();
    },
  },
  {
    id: 'narrow',
    skills: ['gaps'],
    minutes: 3,
    vehicle: 'hatch',
    build: (vehicle, random) => {
      const maker = new Maker({
        scenery: 'yard',
        halfWidth: yardWidth(vehicle),
        lane: 0,
        twoWay: false,
      })
        .limit(30)
        .go(50);
      const rows = [
        [{ spare: roomy(random), at: between(random, -0.6, 0.6) }],
        [{ spare: tight(random), at: between(random, -1, 1) }],
        twoWays(vehicle, random, roomy(random), closed(random)),
        twoWays(vehicle, random, tight(random), closed(random)),
        [{ spare: tight(random), at: between(random, -1.2, 1.2) }],
      ];
      for (const row of rows) {
        maker.gate(vehicle, row, random).go(28 + 3 * vehicle.length);
      }
      return maker.build({}, maker.s - 14);
    },
  },
  {
    id: 'priority',
    skills: ['priority', 'gas'],
    minutes: 4,
    vehicle: 'hatch',
    build: (_vehicle, random) =>
      new Maker(TOWN)
        .limit(50)
        .go(110)
        .junction('stop', [
          stream(random, 'left', [0.5, 3, 4]),
          stream(random, 'right', [1.5, 5]),
        ])
        .go(110)
        .junction('right-hand', [
          stream(random, 'right', [0.6, 3]),
          stream(random, 'left', [1]),
        ])
        .go(110)
        .junction('priority-road', [
          stream(random, 'right', [0.5]),
          stream(random, 'left', [0.8]),
        ])
        .go(110)
        .junction('yield', [
          stream(random, 'left', [0.4, 2.6, 3]),
          stream(random, 'right', [2.5]),
        ])
        .go(90)
        .build(),
  },
  {
    id: 'hazards',
    skills: ['braking', 'speed'],
    minutes: 3,
    vehicle: 'suv',
    build: (_vehicle, random) => {
      const maker = new Maker(STREET).limit(30).warn('a13a', -20).go(70);
      const kinds = shuffled(random, [
        'ball',
        'door',
        'walker',
        'dog',
        'child',
      ] as const);
      for (const kind of kinds) {
        maker.parked(maker.s - 26).parked(maker.s - 14, 'van');
        maker.hazard(kind, kind === 'walker' ? 4.2 : between(random, 2.3, 3.1));
        // The child after the ball: the reason to brake for a ball.
        if (kind === 'ball') {
          maker.go(1).hazard('child', 2);
        }
        maker.go(between(random, 70, 95));
      }
      return maker.build();
    },
  },
  {
    id: 'following',
    skills: ['distance', 'braking'],
    minutes: 3,
    vehicle: 'saloon',
    build: (_vehicle, random) => {
      const maker = new Maker(COUNTRY)
        .limit(70)
        .go(380)
        .turn(400, -25)
        .go(420)
        .turn(400, 25)
        .go(480);
      maker.lead = {
        s: 34,
        speed: 0.5,
        kind: pick(random, ['car', 'van', 'lorry'] as const),
        changes: [
          { s: 34, speed: ms(62), rate: 1.6 },
          { s: 330, speed: ms(38), rate: 3.5 },
          { s: 430, speed: ms(66), rate: 1.3 },
          { s: 700, speed: 0, rate: 5.5, hold: 5 },
          { s: 700, speed: ms(55), rate: 1.5 },
          { s: 960, speed: ms(30), rate: 5 },
          { s: 1030, speed: ms(65), rate: 1.5 },
        ],
      };
      maker.oncoming.push(
        ...[500, 640, 900, 1250, 1600].map((s) => ({
          s: s + between(random, -40, 40),
          speed: ms(65),
          kind: pick(random, ['car', 'car', 'lorry'] as const),
        })),
      );
      return maker.build();
    },
  },
  {
    id: 'bay-parking',
    skills: ['gaps'],
    minutes: 2,
    vehicle: 'hatch',
    build: (vehicle, random) => {
      const half = vehicle.length + 3.2;
      const maker = new Maker({
        scenery: 'yard',
        halfWidth: half,
        lane: 1.6,
        twoWay: false,
      }).go(46 + vehicle.length);
      const width = fullWidth(vehicle) + between(random, 0.75, 1);
      const length = vehicle.length + 0.7;
      const s = 26 + vehicle.length;
      const d = -half + length / 2 + 0.4;
      maker.bay = { s, d, length, width, turn: -Math.PI / 2 };
      for (const side of [-1, 1]) {
        maker.obstacles.push({
          kind: 'car',
          s: s + side * (width / 2 + PARKED.car.width / 2 + 0.12),
          d,
          ...PARKED.car,
          turn: Math.PI / 2,
          paint: side + 2,
        });
      }
      return maker.build({ d: 1.6 }, Infinity);
    },
  },
  {
    id: 'kerb-parking',
    skills: ['gaps'],
    minutes: 3,
    vehicle: 'city',
    build: (vehicle, random) => {
      const half = Math.max(4.6, fullWidth(vehicle) * 2);
      const maker = new Maker({
        scenery: 'yard',
        halfWidth: half,
        lane: 0.4,
        twoWay: false,
      }).go(60 + 2 * vehicle.length);
      const length = vehicle.length + between(random, 1.6, 2.1);
      const width = vehicle.width + 0.75;
      const s = 28 + vehicle.length;
      const d = -half + width / 2 + 0.05;
      maker.bay = { s, d, length, width, turn: 0 };
      for (const side of [-1, 1]) {
        maker.obstacles.push({
          kind: 'car',
          s: s + side * (length / 2 + PARKED.car.length / 2),
          d: -half + PARKED.car.width / 2 + 0.2,
          ...PARKED.car,
          paint: side + 3,
        });
      }
      return maker.build({ d: 0.4 }, Infinity);
    },
  },
  {
    id: 'downhill',
    skills: ['gears', 'braking', 'speed'],
    minutes: 4,
    vehicle: 'van',
    build: () =>
      new Maker(HILLS)
        .limit(70)
        .go(80)
        .warn('a16')
        .slope(900, -0.085)
        .go(140)
        .turn(170, 45)
        .go(160)
        .limit(50)
        .turn(120, -70)
        .go(180)
        .turn(150, 40)
        .go(120)
        .junction('stop')
        .go(70)
        .build(),
  },
  {
    id: 'old-car',
    skills: ['oldCars', 'gas', 'braking'],
    minutes: 5,
    vehicle: 'old-city',
    build: (_vehicle, random) =>
      new Maker(TOWN)
        .limit(50)
        .go(130)
        .warn('a17', 45)
        // Long enough for a car that cuts out at idle to do so.
        .light('red', 22)
        .go(130)
        .junction('stop', [stream(random, 'left', [0.5, 3, 5])])
        .slope(150, 0.07)
        .go(70)
        .light('red', 6)
        .go(150)
        .warn('a17', 45)
        .light(between(random, 3.6, 4.6), 18)
        .go(130)
        .build({ running: false }),
  },
  {
    id: 'free',
    skills: ['gas', 'gears', 'braking', 'gaps', 'priority', 'speed', 'oldCars'],
    minutes: 6,
    vehicle: 'louage',
    build: (vehicle, random) => freeDrive(vehicle, random),
  },
];

/** A road nobody has driven yet: the seed decides what comes and when. */
function freeDrive(vehicle: Vehicle, random: Random): World {
  const wet = random() < 0.3;
  const maker = new Maker({ ...STREET, wet }).limit(50).go(90);
  const amber = (): number =>
    pick(random, [
      between(random, 1.2, 2),
      between(random, 3.4, 4.2),
      between(random, 4.4, 5.6),
    ]);
  const modules: (() => void)[] = [
    () => maker.warn('a17', 45).light(amber(), 6),
    () => maker.warn('a17', 45).light('red', 5),
    () => maker.warn('a17', 45).light(amber(), 6),
    () =>
      maker.junction('stop', [
        stream(random, 'left', [0.5, between(random, 2.5, 5)]),
        stream(random, 'right', [between(random, 1, 3)]),
      ]),
    () => maker.junction('right-hand', [stream(random, 'right', [0.5, 3])]),
    () => maker.junction('yield', [stream(random, 'left', [0.4, 3.2])]),
    () => {
      maker
        .limit(30)
        .go(70)
        .parked(maker.s - 14, 'van')
        .hazard('ball', 2.6);
      maker.go(1).hazard('child', 2).go(60).limit(50);
    },
    () => {
      maker.parked(maker.s - 12).hazard('door', between(random, 2.3, 3));
    },
    () => maker.hazard('walker', 4.4),
    () => {
      // A narrowing with nobody coming: only the room matters.
      maker.gate(
        vehicle,
        [{ spare: random() < 0.5 ? tight(random) : roomy(random), at: -0.6 }],
        random,
      );
    },
    () => {
      maker.slope(150, 0.08).go(60).light('red', 5).go(60);
    },
    () => {
      maker.turn(between(random, 60, 110), pick(random, [-50, 50, 35, -35]));
    },
  ];
  for (const add of shuffled(random, modules).slice(0, 8)) {
    add();
    maker.go(between(random, 110, 170));
  }
  return maker.build({ running: false });
}

export const lessonOf = (id: string): Lesson | undefined =>
  LESSONS.find((lesson) => lesson.id === id);

/** The lesson that trains a skill best, for "what next". */
export const lessonFor = (skill: Skill): Lesson =>
  LESSONS.find((lesson) => lesson.skills[0] === skill) ??
  LESSONS.find((lesson) => lesson.skills.includes(skill)) ??
  LESSONS[0];

/**
 * The car a lesson is driven in: the chosen one, unless there is nothing to
 * learn in it. An automatic changes its own gears, and an errand in an old
 * car takes a car with something wrong.
 */
export function carForLesson(lesson: Lesson, chosen: Vehicle): Vehicle {
  const pointless =
    (lesson.id === 'gears' && chosen.gearbox === 'automatic') ||
    (lesson.id === 'old-car' && chosen.faults.length === 0);
  return pointless ? vehicleOf(lesson.vehicle) : chosen;
}

/** How a gate's openings suit a car, widest first. */
export const gateRooms = (vehicle: Vehicle, gate: Gate): readonly number[] =>
  gate.openings
    .map((opening) => spareRoom(vehicle, opening.left - opening.right))
    .sort((a, b) => b - a);
