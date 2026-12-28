import { between, pick, type Random } from '../random';
import { type CarState, KMH, parkedCar, rpmAt } from './car';
import type { DriveFrame } from './drive';
import { fact, type Fact, type Skill } from './decisions';
import {
  amberVerdict,
  brakingDistance,
  CROSS_SPARE,
  type GapVerdict,
  ms,
  overtakingRoad,
  reactionDistance,
  reserve,
  revBand,
  SAFE_GAP,
  secondsToCross,
} from './judgement';
import { bend, buildRoad, straight } from './road';
import {
  type Fault,
  FAULTS,
  fullWidth,
  hasFault,
  type Vehicle,
} from './vehicles';
import {
  type ActorFrame,
  type ActorKind,
  type LightPhase,
  LINE_BEFORE,
  SIDE_HALF_WIDTH,
  SIZES,
  type World,
} from './world';

/**
 * Quick decisions: a moment of a drive, an answer against the clock, and
 * the figures behind it. Nothing here is a list of right answers: each is
 * worked out for the car, the speed and the road of that moment.
 */
export const DRILL_KINDS = [
  'gap',
  'amber',
  'gear',
  'shift-point',
  'brake-point',
  'follow',
  'overtake',
  'cross',
  'react',
  'fault',
] as const;
export type DrillKind = (typeof DRILL_KINDS)[number];

export const DRILL_SKILL: Readonly<Record<DrillKind, Skill>> = {
  gap: 'gaps',
  amber: 'braking',
  gear: 'gears',
  'shift-point': 'gears',
  'brake-point': 'braking',
  follow: 'distance',
  overtake: 'distance',
  cross: 'priority',
  react: 'braking',
  fault: 'oldCars',
};

export type Choice =
  | GapVerdict
  | 'go'
  | 'up'
  | 'hold'
  | 'down'
  | 'enough'
  | 'too-close'
  | 'overtake'
  | 'wait'
  /** The one button of the drills that ask for the right moment. */
  | 'now'
  /** Three ways to treat a worn car, the second one right. */
  | 'fault-1'
  | 'fault-2'
  | 'fault-3';

/** Something that keeps its speed while the question is open. */
export interface Mover {
  readonly kind: ActorKind;
  readonly s: number;
  readonly d: number;
  /** Against the road's heading, in radians. */
  readonly turn: number;
  readonly speed: number;
  /** Seconds before it shows and moves. */
  readonly from: number;
  readonly paint: number;
  readonly braking?: boolean;
}

export interface Drill {
  readonly kind: DrillKind;
  readonly vehicle: Vehicle;
  readonly world: World;
  readonly movers: readonly Mover[];
  readonly speed: number;
  /** Metres per second squared, for the drill of the moment to shift. */
  readonly gain: number;
  readonly gear: number;
  readonly choices: readonly Choice[];
  /** The right one. For a moment, `opens` and `closes` are the answer. */
  readonly best: Choice;
  readonly opens: number;
  readonly closes: number;
  /** Seconds to answer. */
  readonly limit: number;
  readonly fault?: Fault;
  /** Where the driver's eyes are, when what matters isn't ahead. */
  readonly look?: 'left' | 'right';
  /** The figures of the question, in the order its explanation uses. */
  readonly facts: readonly Fact[];
}

export type DrillNote =
  | `gap-${GapVerdict}`
  | 'amber-stop'
  | 'amber-go'
  | 'gear-up'
  | 'gear-hold'
  | 'gear-down'
  | 'gear-no-pull'
  | 'gear-downhill'
  | 'follow-enough'
  | 'follow-close'
  | 'overtake-go'
  | 'overtake-wait'
  | 'cross-go'
  | 'cross-wait'
  | 'moment-good'
  | 'moment-early'
  | 'moment-late'
  | 'react-good'
  | 'react-early'
  | 'react-late'
  | 'fault';

export interface DrillAnswer {
  readonly right: boolean;
  readonly note: DrillNote;
  readonly facts: readonly Fact[];
  /** Milliseconds, from when the answer could be known. */
  readonly ms: number;
}

const BARE: Omit<World, 'road'> = {
  scenery: 'town',
  wet: false,
  lane: -1.8,
  twoWay: true,
  start: { s: 0, d: -1.8, speed: 0, running: true },
  finish: Infinity,
  zones: [{ from: 0, kmh: 50 }],
  obstacles: [],
  gates: [],
  lights: [],
  junctions: [],
  crossings: [],
  hazards: [],
  oncoming: [],
  signs: [],
};

const at = (s: number, d: number): World['start'] => ({
  s,
  d,
  speed: 0,
  running: true,
});

type Made = Omit<Drill, 'vehicle' | 'kind'>;
const CHOICE = { gain: 0, opens: 0, closes: 0 } as const;

const frontOf = (vehicle: Vehicle): number =>
  vehicle.length - vehicle.rearOverhang;

function gapDrill(vehicle: Vehicle, random: Random): Made {
  const best = pick(random, ['drive', 'crawl', 'stop'] as const);
  // Never on the edge between two answers.
  const spare = {
    drive: between(random, 0.95, 1.6),
    crawl: between(random, 0.32, 0.56),
    stop: between(random, -0.35, 0.06),
  }[best];
  const width = fullWidth(vehicle) + spare;
  const lane = -1.6;
  const speed = ms(between(random, 18, 28));
  const s = 20;
  const gate = s + frontOf(vehicle) + speed * 2.6 + 9;
  const middle = lane + between(random, -0.25, 0.25);
  const right = middle - width / 2;
  const left = middle + width / 2;
  const kind = pick(random, ['car', 'van'] as const);
  const size = SIZES[kind];
  const other = pick(random, ['car', 'van', 'skip'] as const);
  const across =
    other === 'skip' ? { length: 4, width: 2, height: 1.5 } : SIZES[other];
  return {
    ...CHOICE,
    world: {
      ...BARE,
      road: buildRoad([straight(220)], 5, []),
      lane,
      start: at(s, lane),
      gates: [{ from: gate - 2, to: gate + 2, openings: [{ right, left }] }],
      obstacles: [
        { kind, s: gate, d: right - size.width / 2, ...size, paint: 1 },
        {
          kind: other,
          s: gate,
          d: left + across.width / 2,
          ...across,
          paint: 4,
        },
      ],
    },
    movers: [],
    speed,
    gear: 2,
    choices: ['drive', 'crawl', 'stop'],
    best,
    limit: 4,
    facts: [fact(spare, 'm'), fact(width, 'm'), fact(fullWidth(vehicle), 'm')],
  };
}

function amberDrill(vehicle: Vehicle, random: Random): Made {
  const wet = random() < 0.3;
  const fast = random() < 0.35;
  const speed = ms(fast ? between(random, 62, 78) : between(random, 38, 54));
  const needed = reactionDistance(speed) + brakingDistance(speed, 4);
  const best = pick(random, ['go', 'stop'] as const);
  const distance =
    best === 'stop'
      ? needed * between(random, 1.12, 1.6)
      : Math.min(needed * 0.82, speed * 2.5) * between(random, 0.55, 1);
  const s = 30;
  const line = s + frontOf(vehicle) + distance;
  return {
    ...CHOICE,
    world: {
      ...BARE,
      wet,
      scenery: fast ? 'country' : 'town',
      road: buildRoad([straight(line + 140)], 3.6, []),
      start: at(s, -1.8),
      lights: [{ s: line, amberAt: 0, red: 6 }],
      zones: [{ from: 0, kmh: fast ? 70 : 50 }],
    },
    movers: [],
    speed,
    gear: 3,
    choices: ['go', 'stop'],
    best: amberVerdict(speed, distance) === 'stop' ? 'stop' : best,
    limit: 2.2,
    facts: [fact(distance, 'm'), fact(needed, 'm')],
  };
}

function gearDrill(vehicle: Vehicle, random: Random): Made {
  const wanted = pick(random, ['up', 'hold', 'down', 'downhill'] as const);
  for (let tries = 0; tries < 400; tries++) {
    const gear = Math.floor(between(random, 1, vehicle.ratios.length + 1));
    const speed = ms(between(random, 8, 95));
    const slope =
      wanted === 'downhill'
        ? between(random, -0.1, -0.07)
        : pick(random, [0, 0, 0.07]);
    const rpm = rpmAt(vehicle, gear, speed);
    if (rpm < vehicle.idle || rpm > vehicle.redline * 0.95) continue;
    const band = revBand(vehicle, slope);
    const pull = reserve(vehicle, gear, speed, slope);
    const upper = gear < vehicle.ratios.length;
    const fits =
      wanted === 'up'
        ? slope === 0 &&
          upper &&
          rpm > band.high * 1.08 &&
          rpmAt(vehicle, gear + 1, speed) > band.labours * 1.15 &&
          reserve(vehicle, gear + 1, speed, slope) > 0.3
        : wanted === 'down'
          ? gear > 1 &&
            (rpm < band.labours * 0.92 || pull < -0.05) &&
            rpmAt(vehicle, gear - 1, speed) < vehicle.redline * 0.7
          : wanted === 'downhill'
            ? gear > 2 &&
              speed > ms(35) &&
              rpm < band.high * 0.75 &&
              rpmAt(vehicle, gear - 1, speed) < vehicle.redline * 0.75
            : slope === 0 &&
              rpm > band.labours * 1.2 &&
              rpm < band.high * 0.85 &&
              pull > 0.3;
    if (!fits) continue;
    const best = wanted === 'downhill' ? 'down' : wanted;
    return {
      ...CHOICE,
      world: {
        ...BARE,
        scenery: slope ? 'hills' : 'country',
        road: buildRoad(
          [straight(700)],
          3.7,
          slope ? [{ from: -50, to: 900, slope }] : [],
        ),
        start: at(20, -1.8),
        zones: [{ from: 0, kmh: 90 }],
      },
      movers: [],
      speed,
      gear,
      choices: ['up', 'hold', 'down'],
      best,
      limit: 4,
      facts: [
        fact(rpm, 'rpm'),
        fact(best === 'down' ? band.labours : band.high, 'rpm'),
        fact(slope, 'm'),
        fact(pull, 'm'),
      ],
    };
  }
  // Every car has a gear to hold on the flat: this line is never reached
  // in the tests, and a gap is a fair question in any case.
  return gapDrill(vehicle, random);
}

function shiftPoint(vehicle: Vehicle, random: Random): Made {
  const gear = Math.floor(
    between(random, 1, Math.min(4, vehicle.ratios.length)),
  );
  const band = revBand(vehicle);
  const per = rpmAt(vehicle, gear, 1);
  const speed = (vehicle.idle * 1.45) / per;
  // The next gear must not labour, whatever the band says.
  const lugs = band.labours / rpmAt(vehicle, gear + 1, 1);
  const opens = Math.max((band.low * 1.02) / per, lugs) - speed;
  const closes = (band.high * 1.1) / per - speed;
  // As the car really gains speed, but never so fast that the right moment
  // is over before anyone could take it.
  const gain = Math.min(
    2.4,
    Math.max(0.55, 0.6 * reserve(vehicle, gear, speed, 0)),
    (closes - opens) / 0.7,
  );
  return {
    world: {
      ...BARE,
      scenery: 'country',
      road: buildRoad([straight(900)], 3.7, []),
      start: at(20, -1.8),
      zones: [{ from: 0, kmh: 90 }],
    },
    movers: [],
    speed,
    gain,
    gear,
    choices: ['now'],
    best: 'now',
    opens: opens / gain,
    closes: closes / gain,
    limit: (closes / gain) * 1.5 + 0.5,
    facts: [fact(band.low, 'rpm'), fact(band.high, 'rpm')],
  };
}

/** Braking from here to the line: too soft holds others up, too hard jolts. */
const SOFTEST = 1.5;
const HARDEST = 4.2;

function brakePoint(vehicle: Vehicle, random: Random): Made {
  const speed = ms(between(random, 45, 88));
  const lead = between(random, 1.4, 2.6);
  const first = brakingDistance(speed, SOFTEST);
  const last = brakingDistance(speed, HARDEST);
  const s = 20;
  const line = s + frontOf(vehicle) + first + speed * lead;
  return {
    world: {
      ...BARE,
      scenery: speed > ms(60) ? 'country' : 'town',
      road: buildRoad([straight(line + 160)], 3.6, []),
      start: at(s, -1.8),
      junctions: [{ s: line + LINE_BEFORE, control: 'stop', traffic: [] }],
      signs: [{ code: 'ab4', s: line, d: -4.7 }],
      zones: [{ from: 0, kmh: speed > ms(55) ? 90 : 50 }],
    },
    movers: [],
    speed,
    gain: 0,
    gear: Math.min(4, vehicle.ratios.length),
    choices: ['now'],
    best: 'now',
    opens: lead,
    closes: lead + (first - last) / speed,
    limit: lead + first / speed,
    facts: [fact(last, 'm'), fact(first, 'm')],
  };
}

function followDrill(vehicle: Vehicle, random: Random): Made {
  const wet = random() < 0.35;
  // Rain doubles the way to a stop: a second more.
  const safe = SAFE_GAP + (wet ? 1 : 0);
  const speed = ms(between(random, 48, 108));
  const best = pick(random, ['enough', 'too-close'] as const);
  const seconds =
    best === 'enough'
      ? between(random, safe * 1.2, safe * 1.8)
      : between(random, 0.5, safe * 0.72);
  const kind = pick(random, ['car', 'van', 'lorry'] as const);
  const s = 20;
  const metres = seconds * speed;
  return {
    ...CHOICE,
    world: {
      ...BARE,
      wet,
      scenery: 'country',
      road: buildRoad([straight(120), bend(900, 10), straight(700)], 3.7, []),
      start: at(s, -1.85),
      lane: -1.85,
      zones: [{ from: 0, kmh: speed > ms(85) ? 110 : 90 }],
    },
    movers: [
      {
        kind,
        s: s + frontOf(vehicle) + metres + SIZES[kind].length / 2,
        d: -1.85,
        turn: 0,
        speed,
        from: 0,
        paint: 2,
      },
    ],
    speed,
    gear: vehicle.ratios.length,
    choices: ['enough', 'too-close'],
    best,
    limit: 4,
    facts: [
      fact(seconds, 's'),
      fact(metres, 'm'),
      fact(safe, 's'),
      fact(safe * speed, 'm'),
    ],
  };
}

function overtakeDrill(vehicle: Vehicle, random: Random): Made {
  const leadSpeed = ms(between(random, 45, 62));
  const speed = leadSpeed + ms(between(random, 0, 8));
  const theirs = ms(between(random, 70, 95));
  const kind = pick(random, ['car', 'lorry'] as const);
  const { seconds, metres } = overtakingRoad(
    vehicle,
    speed,
    leadSpeed,
    SIZES[kind].length,
  );
  // Our road, theirs meanwhile, and two seconds between us at the end.
  const needed = metres + theirs * seconds + 2 * (theirs + speed);
  const best = pick(random, ['overtake', 'wait'] as const);
  const free =
    needed *
    (best === 'overtake'
      ? between(random, 1.25, 1.7)
      : between(random, 0.35, 0.78));
  const s = 20;
  const ahead = s + frontOf(vehicle) + speed * 1.2 + 4;
  return {
    ...CHOICE,
    world: {
      ...BARE,
      scenery: 'country',
      road: buildRoad([straight(Math.max(700, free + 300))], 3.7, []),
      start: at(s, -1.85),
      lane: -1.85,
      zones: [{ from: 0, kmh: 90 }],
    },
    movers: [
      {
        kind,
        s: ahead + SIZES[kind].length / 2,
        d: -1.85,
        turn: 0,
        speed: leadSpeed,
        from: 0,
        paint: 5,
      },
      {
        kind: pick(random, ['car', 'van'] as const),
        s: s + frontOf(vehicle) + free,
        d: 1.85,
        turn: Math.PI,
        speed: theirs,
        from: 0,
        paint: 3,
      },
    ],
    speed,
    gear: Math.max(2, Math.min(3, vehicle.ratios.length)),
    choices: ['overtake', 'wait'],
    best,
    limit: 5,
    facts: [fact(needed, 'm'), fact(free, 'm'), fact(seconds, 's')],
  };
}

/** As far down a side road as the picture shows. */
const SIDE_SIGHT = 82;

function crossDrill(vehicle: Vehicle, random: Random): Made {
  const need = secondsToCross(vehicle, 2 * SIDE_HALF_WIDTH) + CROSS_SPARE;
  const best = pick(random, ['go', 'wait'] as const);
  const seconds =
    best === 'go'
      ? need + between(random, 1, 2.6)
      : need - between(random, 1.2, need - 1.2);
  // Far and slow leaves time, far and fast doesn't: never the distance alone.
  const speed = Math.min(
    ms(between(random, 38, 68)),
    (SIDE_SIGHT - 3) / seconds,
  );
  const from = pick(random, ['left', 'right'] as const);
  const side = from === 'left' ? 1 : -1;
  const s = 40;
  const junction = s + frontOf(vehicle) + LINE_BEFORE + 0.5;
  return {
    ...CHOICE,
    world: {
      ...BARE,
      road: buildRoad([straight(160)], 3.6, []),
      start: at(s, -1.8),
      junctions: [{ s: junction, control: 'stop', traffic: [] }],
      signs: [{ code: 'ab4', s: junction - LINE_BEFORE, d: -4.7 }],
    },
    movers: [
      {
        kind: pick(random, ['car', 'van', 'lorry'] as const),
        s: junction - side * 1.75,
        d: side * (seconds * speed + 3),
        turn: (-side * Math.PI) / 2,
        speed,
        from: 0,
        paint: 0,
      },
    ],
    speed: 0,
    gear: 1,
    choices: ['go', 'wait'],
    best,
    look: from,
    limit: 4,
    facts: [fact(seconds, 's'), fact(need, 's')],
  };
}

/** Quick enough: the course's one second, less a little. */
const QUICK = 0.9;

function reactDrill(vehicle: Vehicle, random: Random): Made {
  const speed = ms(between(random, 28, 46));
  const shows = between(random, 1.6, 4.4);
  const kind = pick(random, ['ball', 'dog', 'child'] as const);
  const s = 20;
  const place = s + frontOf(vehicle) + speed * (shows + 1.9);
  const van = SIZES.van;
  return {
    world: {
      ...BARE,
      road: buildRoad([straight(place + 90)], 5, []),
      lane: -1.55,
      start: at(s, -1.55),
      zones: [{ from: 0, kmh: 50 }],
      obstacles: [-26, -13, 0].map((back, i) => ({
        kind: i === 1 ? ('car' as const) : ('van' as const),
        s: place - 3.4 + back,
        d: -4 + 0.12,
        ...(i === 1 ? SIZES.car : van),
        paint: i + 1,
      })),
    },
    movers: [
      {
        kind,
        s: place,
        d: -3.2,
        turn: Math.PI / 2,
        speed: kind === 'child' ? 2.2 : 3.6,
        from: shows,
        paint: 0,
      },
      // Somebody on the pavement who stays there: no reason to brake.
      {
        kind: 'walker',
        s: place + 8,
        d: 6.2,
        turn: Math.PI,
        speed: 1.3,
        from: 0,
        paint: 2,
      },
    ],
    speed,
    gain: 0,
    gear: 2,
    choices: ['now'],
    best: 'now',
    opens: shows + 0.1,
    closes: shows + QUICK,
    limit: shows + 1.8,
    facts: [fact(speed * KMH, 'kmh')],
  };
}

function faultDrill(vehicle: Vehicle, random: Random): Made {
  const own = FAULTS.filter((fault) => hasFault(vehicle, fault));
  const fault = pick(random, own.length && random() < 0.7 ? own : FAULTS);
  return {
    ...CHOICE,
    world: {
      ...BARE,
      road: buildRoad([straight(200)], 3.6, []),
      start: at(30, -1.8),
    },
    movers: [],
    speed: 0,
    gear: 0,
    choices:
      random() < 0.5
        ? pick(random, [
            ['fault-1', 'fault-2', 'fault-3'],
            ['fault-2', 'fault-3', 'fault-1'],
          ] as const)
        : ['fault-3', 'fault-1', 'fault-2'],
    best: 'fault-2',
    limit: 14,
    fault,
    facts: [],
  };
}

const MAKERS: Readonly<
  Record<DrillKind, (vehicle: Vehicle, random: Random) => Made>
> = {
  gap: gapDrill,
  amber: amberDrill,
  gear: gearDrill,
  'shift-point': shiftPoint,
  'brake-point': brakePoint,
  follow: followDrill,
  overtake: overtakeDrill,
  cross: crossDrill,
  react: reactDrill,
  fault: faultDrill,
};

/** Whether a drill makes sense in a car: gears need a gear lever. */
export const drillSuits = (kind: DrillKind, vehicle: Vehicle): boolean =>
  vehicle.gearbox === 'manual' || (kind !== 'gear' && kind !== 'shift-point');

export function makeDrill(
  kind: DrillKind,
  vehicle: Vehicle,
  random: Random,
): Drill {
  const made = MAKERS[kind](vehicle, random);
  return { ...made, vehicle, kind };
}

/** What a choice made after `t` seconds is worth. `null` is no answer. */
export function answerDrill(
  drill: Drill,
  choice: Choice | null,
  t: number,
): DrillAnswer {
  const { kind, best, facts, opens, closes, speed, gain, vehicle, gear } =
    drill;
  const since = (from: number): number =>
    Math.max(0, Math.round((t - from) * 1000));
  if (kind === 'react') {
    if (choice === null || t > closes) {
      return {
        right: false,
        note: 'react-late',
        facts: [
          fact(t - opens + 0.1, 's'),
          fact(speed * (t - opens + 0.1), 'm'),
        ],
        ms: since(opens),
      };
    }
    const early = t < opens;
    return {
      right: !early,
      note: early ? 'react-early' : 'react-good',
      facts: [fact(t - opens + 0.1, 's'), fact(speed * (t - opens + 0.1), 'm')],
      ms: since(opens),
    };
  }
  if (kind === 'shift-point' || kind === 'brake-point') {
    const note =
      choice === null || t > closes
        ? 'moment-late'
        : t < opens
          ? 'moment-early'
          : 'moment-good';
    const here =
      kind === 'shift-point'
        ? fact(rpmAt(vehicle, gear, speed + gain * t), 'rpm')
        : fact(Math.max(0, facts[1].value + (opens - t) * speed), 'm');
    // A moment is judged by its place, not by a reaction time.
    return {
      right: note === 'moment-good',
      note,
      facts: [here, ...facts],
      ms: 0,
    };
  }
  const right = choice === best;
  return { right, note: noteOf(drill), facts, ms: since(0) };
}

function noteOf({ kind, best, facts }: Drill): DrillNote {
  switch (kind) {
    case 'gap':
      return `gap-${best as GapVerdict}`;
    case 'amber':
      return best === 'stop' ? 'amber-stop' : 'amber-go';
    case 'follow':
      return best === 'enough' ? 'follow-enough' : 'follow-close';
    case 'overtake':
      return best === 'overtake' ? 'overtake-go' : 'overtake-wait';
    case 'cross':
      return best === 'go' ? 'cross-go' : 'cross-wait';
    case 'gear': {
      if (best !== 'down') return best === 'up' ? 'gear-up' : 'gear-hold';
      const [rpm, labours, slope] = facts;
      if (slope.value < -0.03) return 'gear-downhill';
      return rpm.value < labours.value ? 'gear-down' : 'gear-no-pull';
    }
    default:
      return 'fault';
  }
}

/** Plays the moment behind the question, for the same scene as a drive. */
export class DrillPlay {
  time = 0;
  private readonly start: CarState;

  constructor(readonly drill: Drill) {
    const { world, vehicle, speed, gear } = drill;
    const pose = world.road.at(world.start.s, world.start.d);
    this.start = {
      ...parkedCar(vehicle, pose, true),
      speed,
      gear,
      autoGear: gear,
    };
  }

  step(seconds: number): void {
    this.time = Math.min(this.drill.limit, this.time + Math.min(0.1, seconds));
  }

  private get way(): number {
    const { speed, gain, world } = this.drill;
    return world.start.s + speed * this.time + (gain * this.time ** 2) / 2;
  }

  frame(): DriveFrame {
    const { drill, time } = this;
    const { world, vehicle, speed, gain, gear, movers } = drill;
    const s = this.way;
    const now = speed + gain * time;
    const d = world.start.d;
    const pose = world.road.at(s, d);
    const automatic = vehicle.gearbox === 'automatic';
    const rpm =
      now > 0.5
        ? Math.max(
            vehicle.idle,
            rpmAt(vehicle, automatic ? vehicle.ratios.length : gear, now),
          )
        : vehicle.idle;
    const actors = movers.flatMap((mover, i): ActorFrame[] => {
      const moved = time - mover.from;
      if (moved < 0) return [];
      const along = Math.cos(mover.turn) * mover.speed * moved;
      const across = Math.sin(mover.turn) * mover.speed * moved;
      const place = world.road.at(mover.s + along, mover.d + across);
      return [
        {
          id: `mover-${i}`,
          kind: mover.kind,
          x: place.x,
          y: place.y,
          heading: place.heading + mover.turn,
          ...SIZES[mover.kind],
          speed: mover.speed,
          braking: mover.braking ?? false,
          paint: mover.paint,
        },
      ];
    });
    const lights: LightPhase[] = world.lights.map(() => 'amber');
    return {
      car: {
        ...this.start,
        ...pose,
        speed: now,
        acceleration: gain,
        rpm,
        time,
      },
      place: { s, d },
      controls: {
        gas: gain > 0 ? 0.5 : 0.2,
        brake: 0,
        clutch: 0,
        steer: 0,
        gear: automatic ? 1 : gear,
        handbrake: false,
        starter: false,
      },
      actors,
      lights,
      slope: world.road.slope(s),
      limit: world.zones[0].kmh,
      seconds: Infinity,
      done: false,
    };
  }
}
