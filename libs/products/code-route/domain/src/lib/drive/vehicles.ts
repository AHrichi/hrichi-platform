/** What can be wrong with an old car. Any car can be given any of them. */
export const FAULTS = [
  'slow-start',
  'weak-battery',
  'hot-restart',
  'idle-cut',
  'overheats',
  'slow-pickup',
  'slipping-clutch',
  'stiff-second',
  'pops-out',
  'weak-brakes',
  'fading-brakes',
  'weak-handbrake',
  'pulls',
  'heavy-steering',
] as const;
export type Fault = (typeof FAULTS)[number];

export type VehicleId =
  | 'city'
  | 'hatch'
  | 'saloon'
  | 'suv'
  | 'electric'
  | 'louage'
  | 'pickup'
  | 'van'
  | 'lorry'
  | 'old-city'
  | 'old-saloon'
  | 'old-pickup'
  | 'old-van';

export type BodyShape =
  'hatch' | 'saloon' | 'suv' | 'van' | 'minibus' | 'pickup' | 'lorry';

export type Fuel = 'petrol' | 'diesel' | 'electric';
export type Gearbox = 'manual' | 'automatic';

/** Lengths in metres, masses in kilograms, torque in newton-metres. */
export interface Vehicle {
  readonly id: VehicleId;
  readonly shape: BodyShape;
  readonly old: boolean;
  readonly length: number;
  /** The body, mirrors folded away. */
  readonly width: number;
  /** How far each mirror stands out from the body. */
  readonly mirror: number;
  readonly height: number;
  readonly wheelbase: number;
  /** From the rear axle to the rear bumper. */
  readonly rearOverhang: number;
  readonly eyeHeight: number;
  readonly mass: number;
  /** Drag coefficient times frontal area, in square metres. */
  readonly dragArea: number;
  readonly fuel: Fuel;
  readonly gearbox: Gearbox;
  /** First to last, then the final drive multiplies them all. */
  readonly ratios: readonly number[];
  readonly reverse: number;
  readonly finalDrive: number;
  readonly wheelRadius: number;
  readonly peakTorque: number;
  /** Kilowatts: what limits an electric motor above its base speed. */
  readonly power: number;
  readonly idle: number;
  readonly redline: number;
  /** kg·m², the flywheel's. */
  readonly inertia: number;
  /** The hardest braking the pedal can ask for, in m/s². */
  readonly brakes: number;
  readonly abs: boolean;
  /** The front wheels' largest angle, in radians. */
  readonly lock: number;
  readonly faults: readonly Fault[];
}

const FIVE = [3.6, 1.95, 1.3, 0.97, 0.78] as const;
const SIX = [3.8, 2.05, 1.32, 0.95, 0.74, 0.61] as const;

export const VEHICLES: readonly Vehicle[] = [
  {
    id: 'city',
    shape: 'hatch',
    old: false,
    length: 3.6,
    width: 1.62,
    mirror: 0.14,
    height: 1.5,
    wheelbase: 2.4,
    rearOverhang: 0.55,
    eyeHeight: 1.2,
    mass: 980,
    dragArea: 0.68,
    fuel: 'petrol',
    gearbox: 'manual',
    ratios: FIVE,
    reverse: 3.5,
    finalDrive: 4.1,
    wheelRadius: 0.285,
    peakTorque: 95,
    power: 51,
    idle: 800,
    redline: 6200,
    inertia: 0.11,
    brakes: 9,
    abs: true,
    lock: 0.65,
    faults: [],
  },
  {
    id: 'hatch',
    shape: 'hatch',
    old: false,
    length: 4.05,
    width: 1.75,
    mirror: 0.15,
    height: 1.46,
    wheelbase: 2.55,
    rearOverhang: 0.65,
    eyeHeight: 1.18,
    mass: 1150,
    dragArea: 0.65,
    fuel: 'petrol',
    gearbox: 'manual',
    ratios: FIVE,
    reverse: 3.5,
    finalDrive: 3.95,
    wheelRadius: 0.3,
    peakTorque: 160,
    power: 74,
    idle: 780,
    redline: 6300,
    inertia: 0.14,
    brakes: 9.2,
    abs: true,
    lock: 0.62,
    faults: [],
  },
  {
    id: 'saloon',
    shape: 'saloon',
    old: false,
    length: 4.55,
    width: 1.81,
    mirror: 0.14,
    height: 1.45,
    wheelbase: 2.7,
    rearOverhang: 0.98,
    eyeHeight: 1.16,
    mass: 1380,
    dragArea: 0.62,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: SIX,
    reverse: 3.6,
    finalDrive: 3.5,
    wheelRadius: 0.31,
    peakTorque: 260,
    power: 85,
    idle: 800,
    redline: 4600,
    inertia: 0.2,
    brakes: 9.3,
    abs: true,
    lock: 0.62,
    faults: [],
  },
  {
    id: 'suv',
    shape: 'suv',
    old: false,
    length: 4.5,
    width: 1.87,
    mirror: 0.16,
    height: 1.68,
    wheelbase: 2.67,
    rearOverhang: 0.9,
    eyeHeight: 1.42,
    mass: 1620,
    dragArea: 0.85,
    fuel: 'petrol',
    gearbox: 'automatic',
    ratios: [4.1, 2.35, 1.55, 1.15, 0.86, 0.68],
    reverse: 3.6,
    finalDrive: 3.7,
    wheelRadius: 0.34,
    peakTorque: 240,
    power: 110,
    idle: 750,
    redline: 6200,
    inertia: 0.2,
    brakes: 9,
    abs: true,
    lock: 0.6,
    faults: [],
  },
  {
    id: 'electric',
    shape: 'hatch',
    old: false,
    length: 4.25,
    width: 1.79,
    mirror: 0.15,
    height: 1.55,
    wheelbase: 2.65,
    rearOverhang: 0.75,
    eyeHeight: 1.26,
    mass: 1620,
    dragArea: 0.67,
    fuel: 'electric',
    gearbox: 'automatic',
    ratios: [1],
    reverse: 1,
    finalDrive: 9.3,
    wheelRadius: 0.32,
    peakTorque: 280,
    power: 110,
    idle: 0,
    redline: 13000,
    inertia: 0.06,
    brakes: 9.2,
    abs: true,
    lock: 0.64,
    faults: [],
  },
  {
    id: 'louage',
    shape: 'minibus',
    old: false,
    length: 5.1,
    width: 1.95,
    mirror: 0.2,
    height: 1.98,
    wheelbase: 3.1,
    rearOverhang: 1.0,
    eyeHeight: 1.62,
    mass: 2250,
    dragArea: 1.15,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: SIX,
    reverse: 3.6,
    finalDrive: 4.0,
    wheelRadius: 0.33,
    peakTorque: 320,
    power: 88,
    idle: 800,
    redline: 4500,
    inertia: 0.25,
    brakes: 8.4,
    abs: true,
    lock: 0.6,
    faults: [],
  },
  {
    id: 'pickup',
    shape: 'pickup',
    old: false,
    length: 5.3,
    width: 1.86,
    mirror: 0.2,
    height: 1.8,
    wheelbase: 3.1,
    rearOverhang: 1.25,
    eyeHeight: 1.55,
    mass: 1980,
    dragArea: 1.1,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: [4.2, 2.3, 1.45, 1.0, 0.8],
    reverse: 4.0,
    finalDrive: 3.7,
    wheelRadius: 0.36,
    peakTorque: 340,
    power: 100,
    idle: 800,
    redline: 4400,
    inertia: 0.28,
    brakes: 8.3,
    abs: true,
    lock: 0.58,
    faults: [],
  },
  {
    id: 'van',
    shape: 'van',
    old: false,
    length: 5.95,
    width: 2.05,
    mirror: 0.24,
    height: 2.5,
    wheelbase: 3.7,
    rearOverhang: 1.25,
    eyeHeight: 1.85,
    mass: 2600,
    dragArea: 1.6,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: SIX,
    reverse: 3.8,
    finalDrive: 4.2,
    wheelRadius: 0.35,
    peakTorque: 340,
    power: 96,
    idle: 800,
    redline: 4300,
    inertia: 0.3,
    brakes: 7.8,
    abs: true,
    lock: 0.62,
    faults: [],
  },
  {
    id: 'lorry',
    shape: 'lorry',
    old: false,
    length: 7.2,
    width: 2.35,
    mirror: 0.26,
    height: 3.2,
    wheelbase: 3.95,
    rearOverhang: 2.0,
    eyeHeight: 2.2,
    mass: 7200,
    dragArea: 4.2,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: [6.3, 3.6, 2.25, 1.45, 1.0, 0.8],
    reverse: 6.0,
    finalDrive: 4.1,
    wheelRadius: 0.4,
    peakTorque: 620,
    power: 135,
    idle: 700,
    redline: 2900,
    inertia: 0.9,
    brakes: 6.8,
    abs: true,
    lock: 0.75,
    faults: [],
  },
  {
    id: 'old-city',
    shape: 'hatch',
    old: true,
    length: 3.45,
    width: 1.52,
    mirror: 0.13,
    height: 1.42,
    wheelbase: 2.3,
    rearOverhang: 0.52,
    eyeHeight: 1.13,
    mass: 760,
    dragArea: 0.75,
    fuel: 'petrol',
    gearbox: 'manual',
    ratios: [3.7, 2.05, 1.32, 0.97],
    reverse: 3.6,
    finalDrive: 4.07,
    wheelRadius: 0.27,
    peakTorque: 68,
    power: 33,
    idle: 850,
    redline: 5600,
    inertia: 0.1,
    brakes: 7,
    abs: false,
    lock: 0.62,
    faults: ['slow-start', 'idle-cut', 'hot-restart'],
  },
  {
    id: 'old-saloon',
    shape: 'saloon',
    old: true,
    length: 4.42,
    width: 1.69,
    mirror: 0.13,
    height: 1.42,
    wheelbase: 2.65,
    rearOverhang: 0.95,
    eyeHeight: 1.14,
    mass: 1220,
    dragArea: 0.82,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: [3.6, 2.05, 1.36, 1.0, 0.82],
    reverse: 3.5,
    finalDrive: 3.9,
    wheelRadius: 0.3,
    peakTorque: 120,
    power: 47,
    idle: 780,
    redline: 4600,
    inertia: 0.24,
    brakes: 7.2,
    abs: false,
    lock: 0.62,
    faults: ['slow-start', 'weak-battery', 'overheats', 'heavy-steering'],
  },
  {
    id: 'old-pickup',
    shape: 'pickup',
    old: true,
    length: 4.7,
    width: 1.67,
    mirror: 0.16,
    height: 1.62,
    wheelbase: 2.85,
    rearOverhang: 1.05,
    eyeHeight: 1.38,
    mass: 1450,
    dragArea: 1.05,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: [4.0, 2.2, 1.42, 1.0, 0.85],
    reverse: 3.9,
    finalDrive: 4.1,
    wheelRadius: 0.32,
    peakTorque: 145,
    power: 51,
    idle: 760,
    redline: 4400,
    inertia: 0.26,
    brakes: 6.8,
    abs: false,
    lock: 0.6,
    faults: ['slipping-clutch', 'weak-handbrake', 'pops-out', 'pulls'],
  },
  {
    id: 'old-van',
    shape: 'van',
    old: true,
    length: 4.9,
    width: 1.97,
    mirror: 0.2,
    height: 2.2,
    wheelbase: 2.95,
    rearOverhang: 1.05,
    eyeHeight: 1.75,
    mass: 2050,
    dragArea: 1.5,
    fuel: 'diesel',
    gearbox: 'manual',
    ratios: [3.9, 2.15, 1.38, 1.0],
    reverse: 3.8,
    finalDrive: 4.4,
    wheelRadius: 0.32,
    peakTorque: 165,
    power: 52,
    idle: 760,
    redline: 4300,
    inertia: 0.28,
    brakes: 6.6,
    abs: false,
    lock: 0.62,
    faults: ['weak-brakes', 'fading-brakes', 'stiff-second', 'slow-pickup'],
  },
];

export const vehicleOf = (id: string | null | undefined): Vehicle =>
  VEHICLES.find((vehicle) => vehicle.id === id) ?? VEHICLES[1];

/** The same car with other faults: the garage's switches. */
export const withFaults = (
  vehicle: Vehicle,
  faults: readonly Fault[],
): Vehicle => ({
  ...vehicle,
  faults: FAULTS.filter((f) => faults.includes(f)),
});

/** What has to fit through a gap: the body and both mirrors. */
export const fullWidth = (vehicle: Vehicle): number =>
  vehicle.width + 2 * vehicle.mirror;

export const hasFault = (vehicle: Vehicle, fault: Fault): boolean =>
  vehicle.faults.includes(fault);
